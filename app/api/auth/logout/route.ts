import { cookies } from "next/headers";
import { assertAuthOrigin, authErrorResponse, authOrigin, authRequest } from "@/lib/auth";
import { clearSession } from "@/lib/session";
import { deviceCookie, openSession, sessionCookie } from "@/lib/shop-session";
import { refreshSession } from "@/lib/spring-sign-in";

export async function POST(request: Request) {
  try { assertAuthOrigin(request); } catch (error) { return authErrorResponse(error); }
  let remoteRevoked = false;
  try {
    const jar = await cookies();
    let current = openSession(jar.get(sessionCookie)?.value, jar.get(deviceCookie)?.value);
    if (current) {
      if (current.accessExpiresAt <= Date.now()) current = await refreshSession(current);
      const result = await authRequest("/api/auth/logout", { method: "POST", headers: { Origin: authOrigin(), Authorization: `Bearer ${current.token}`, "X-Device-ID": current.deviceId } });
      remoteRevoked = result.ok;
    }
  } catch {
    // Local logout is unconditional; the response explicitly reports whether
    // backend revocation was confirmed, without disclosing credentials.
    remoteRevoked = false;
  } finally { await clearSession(); }
  return Response.json({ ok: true, remoteRevoked }, { headers: { "Cache-Control": "private, no-store" } });
}
