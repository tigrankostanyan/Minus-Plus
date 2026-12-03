const AppError = require("./appError");
const dbCon = require("./db");

// A failed rollback must not replace the error that triggered it.
async function rollbackQuietly(transaction) {
  try {
    await transaction.rollback();
  } catch {
    // Deliberately ignored; the caller rethrows the original failure.
  }
}

const SEQUELIZE_CLIENT_ERROR_NAMES = new Set([
  "SequelizeUniqueConstraintError",
  "SequelizeValidationError",
  "SequelizeForeignKeyConstraintError",
]);

// Runs work in a transaction, preserving AppErrors and Sequelize constraint errors.
async function runInTransaction(work) {
  const transaction = await dbCon.con.transaction();
  try {
    return await work(transaction);
  } catch (error) {
    await rollbackQuietly(transaction);
    if (error instanceof AppError || SEQUELIZE_CLIENT_ERROR_NAMES.has(error?.name)) {
      throw error;
    }
    console.error("[transaction] unexpected error:", error);
    throw new AppError("Internal server error", 500);
  }
}

module.exports = { rollbackQuietly, runInTransaction };
