/**
 * Paths that do not start with /api/ or http are prefixed with /api/v1/mobile/auth.
 * Pass /google/ (not /auth/google/) so the path does not become /auth/auth/google/.
 */
export function mobileAuthUrl(base: string, path: string): string {
  if (path.startsWith("http")) return path;
  return path.startsWith("/api/")
    ? `${base}${path}`
    : `${base}/api/v1/mobile/auth${path.startsWith("/") ? path : `/${path}`}`;
}
