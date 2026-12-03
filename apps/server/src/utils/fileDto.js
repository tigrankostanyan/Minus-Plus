"use strict";

function serializeFiles(files) {
  if (!Array.isArray(files)) return [];
  return [...files]
    .sort((a, b) => (Number(a.sort || 0) - Number(b.sort || 0)) || (Number(a.id || 0) - Number(b.id || 0)))
    .map((f) => ({
      id: f.id,
      name: f.name,
      ext: f.ext,
      name_used: f.name_used,
      sort: Number(f.sort || 0),
    }));
}

module.exports = { serializeFiles };
