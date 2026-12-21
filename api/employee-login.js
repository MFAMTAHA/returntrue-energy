const { getPool } = require("./_db");
const { handleLogin } = require("./_emp");

module.exports = async (req, res) => {
  let pool;
  try { pool = getPool(); } catch (err) {
    const { sendDbError } = require("./_db");
    sendDbError(res, err);
    return;
  }
  await handleLogin(pool, req, res);
};
