import { createHmac, timingSafeEqual } from "node:crypto";

export const springAccessCookie = "binhlaig_shop_spring";

function signature(token: string, sessionId: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(JSON.stringify([sessionId, token])).digest("base64url");
}

export function sealSpringAccess(token: string, sessionId: string) {
  return token + "~" + signature(token, sessionId);
}

export function readSpringAccess(value: string, sessionId: string) {
  const [token, seal, extra] = value.split("~");
  if (!token || !seal || extra !== undefined) return null;
  const actual = Buffer.from(seal);
  const expected = Buffer.from(signature(token, sessionId));
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? token : null;
}