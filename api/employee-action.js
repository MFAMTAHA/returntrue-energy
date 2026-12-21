const { getPool, sendDbError } = require("./_db");
const { handleAction } = require("./_emp");

module.exports = async (req, res) => {
  let pool;
  try { pool = getPool(); } catch (err) { sendDbError(res, err); return; }
  await handleAction(pool, req, res);
};
