// Fields regular users cannot modify.
const PROTECTED_FIELDS = [
  "id",
  "password",
  "role",
  "login_token",
  "passwordResetToken",
  "passwordResetExpires",
  "passwordChangedAt",
  "deleted",
  "date",
  "sessionVersion",
  "disabledAt",
  "mfaSecret",
  "mfaEnabledAt",
  "mfaRecoveryCodeHashes",
  "mfaVerifiedAt",
];
const USER_ALLOWED_FIELDS = [
  "name",
  "phone",
  "email",
  "address",
  "deliveryDistrict",
];
const ADMIN_ALLOWED_FIELDS = [
  ...USER_ALLOWED_FIELDS,
  "role",
];
function filterFields(body, allowedFields) {
  const filtered = {};
  if (!body || typeof body !== "object") return filtered;
  allowedFields.forEach((field) => {
    if (body[field] !== undefined) {
      filtered[field] = body[field];
    }
  });
  return filtered;
}
function filterUserBody(body, isAdmin = false) {
  if (isAdmin) {
    return filterFields(body, ADMIN_ALLOWED_FIELDS);
  }
  return filterFields(body, USER_ALLOWED_FIELDS);
}
function getProtectedFields(body) {
  if (!body || typeof body !== "object") return [];
  return Object.keys(body).filter((key) => PROTECTED_FIELDS.includes(key));
}
module.exports = {
  filterUserBody,
  filterFields,
  getProtectedFields,
  USER_ALLOWED_FIELDS,
  ADMIN_ALLOWED_FIELDS,
  PROTECTED_FIELDS,
};
