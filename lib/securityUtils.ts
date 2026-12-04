/**
 * Upload validation helpers.
 */

/**
 * Validate file upload security
 * Checks MIME type, size, and prevents directory traversal
 */
export function validateFileUpload(
  file: File,
  allowedTypes: Set<string> | Map<string, string>,
  maxSize: number,
): { valid: boolean; error?: string } {
  const types = allowedTypes instanceof Map ? new Set(allowedTypes.keys()) : allowedTypes;

  // Check MIME type
  if (!types.has(file.type)) {
    return {
      valid: false,
      error: `File type not allowed. Allowed types: ${Array.from(types).join(", ")}`,
    };
  }

  // Check file size
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size exceeds maximum of ${Math.round(maxSize / 1024 / 1024)}MB`,
    };
  }

  // Prevent path traversal in filename
  if (file.name.includes("..") || file.name.includes("/") || file.name.includes("\\")) {
    return {
      valid: false,
      error: "Invalid filename",
    };
  }

  return { valid: true };
}
