export const accessCookie = "binhlaig_shop_access";
export const refreshCookie = "binhlaig_shop_refresh";
export const deviceCookie = "binhlaig_shop_device";

export function accessMaxAge(token: string): number {
  const parts = token.split(".");
  if (parts.length !== 3) return 0;

  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!Number.isSafeInteger(claims?.exp)) return 0;
    return Math.max(0, Math.floor(claims.exp - Date.now() / 1000));
  } catch {
    return 0;
  }
}