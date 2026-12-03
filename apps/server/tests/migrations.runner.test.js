"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

const runner = require("../src/migrations/runner");

function makeMockCon() {
  const applied = new Set();
  const queries = [];
  return {
    applied,
    queries,
    async query(sql, opts = {}) {
      queries.push({ sql, opts });
      if (/CREATE TABLE IF NOT EXISTS/i.test(sql)) return [[]];
      if (/SELECT `name` FROM `SequelizeMeta`/i.test(sql)) {
        return [Array.from(applied).sort().map((name) => ({ name }))];
      }
      if (/INSERT INTO `SequelizeMeta`/i.test(sql)) {
        applied.add(opts.replacements[0]);
        return [{}];
      }
      if (/DELETE FROM `SequelizeMeta`/i.test(sql)) {
        applied.delete(opts.replacements[0]);
        return [{}];
      }
      return [[]];
    },
  };
}

describe("migration runner", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pm-mig-"));
    fs.writeFileSync(
      path.join(tmpDir, "20260101_first.js"),
      "let ran = 0; module.exports = { async up(c){ await c.query('UP1'); }, async down(c){ await c.query('DOWN1'); } };",
    );
    fs.writeFileSync(
      path.join(tmpDir, "20260102_second.js"),
      "module.exports = { async up(c){ await c.query('UP2'); }, async down(c){ await c.query('DOWN2'); } };",
    );
    fs.writeFileSync(path.join(tmpDir, "runner.js"), "// ignored");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("lists only timestamped migration files in sorted order", () => {
    expect(runner.listMigrationFiles(tmpDir)).toEqual([
      "20260101_first.js",
      "20260102_second.js",
    ]);
  });

  test("applies pending migrations and rolls back the last one", async () => {
    const con = makeMockCon();
    expect(await runner.getStatus(con, tmpDir)).toEqual({
      applied: [],
      pending: ["20260101_first.js", "20260102_second.js"],
    });

    const ran = await runner.migrateUp(con, tmpDir);
    expect(ran).toEqual(["20260101_first.js", "20260102_second.js"]);
    expect(con.queries.map((q) => q.sql)).toEqual(expect.arrayContaining(["UP1", "UP2"]));

    // Second up is a no-op
    expect(await runner.migrateUp(con, tmpDir)).toEqual([]);

    // Roll back last migration
    const reverted = await runner.migrateDown(con, tmpDir);
    expect(reverted).toBe("20260102_second.js");
    expect(con.queries.map((q) => q.sql)).toContain("DOWN2");
    expect(await runner.getStatus(con, tmpDir)).toEqual({
      applied: ["20260101_first.js"],
      pending: ["20260102_second.js"],
    });
  });
});
