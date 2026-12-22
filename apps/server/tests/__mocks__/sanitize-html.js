// Mock for sanitize-html — strips all tags for testing purposes.
module.exports = function sanitizeHtml(input) {
  if (typeof input !== "string") return "";
  return input.replace(/<[^>]*>/g, "");
};
