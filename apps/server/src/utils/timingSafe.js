// Timing-safe compare; Argon2id for new hashes, bcrypt for legacy ones.
const { verifyPassword } = require("./password");
// Dummy Argon2id hash matching ARGON2_PARAMS (m=65536,t=3,p=1) for timing-safe comparison when user not found
const DUMMY_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$VLeoJ4QFE5KM6qtL8Xlvpw$B/Te0HCAU3dXy3eNU8HrSumJA/n7bUb+sDB9EJXt9Q0";
async function safePasswordCompare(candidatePassword, userPassword) {
  const hashToCompare = userPassword || DUMMY_HASH;
  return await verifyPassword(candidatePassword, hashToCompare);
}
async function safeAuthenticate(candidatePassword, userPassword, userExists) {
  const isValid = await safePasswordCompare(candidatePassword, userPassword);
  return {
    valid: isValid && userExists,
    userExists: userExists,
  };
}
module.exports = {
  safePasswordCompare,
  safeAuthenticate,
  DUMMY_HASH,
};
