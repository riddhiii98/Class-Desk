/**
 * Ensure redirect targets stay on-origin as safe relative paths.
 */
export function isSafeRelativeRedirect(path: string | null | undefined): string {
  if (!path) return "/dashboard";
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/dashboard";
  }
  return trimmed;
}

/**
 * Strip ASCII control characters and trim plain-text input safely.
 */
export function sanitizePlainText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}
