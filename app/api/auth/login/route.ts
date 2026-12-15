import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { assertAuthOrigin, AuthError, authErrorResponse } from "@/lib/auth";
import { createSession } from "@/lib/session";
import { deviceCookie } from "@/lib/shop-session";
import { springSignIn } from "@/lib/spring-sign-in";

export async function POST(request: Request) {
  try {
    assertAuthOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AuthError("Request Format မမှန်ပါ။", 400, "INVALID_CONTENT_TYPE");
    const raw = await request.text();
    if (raw.length > 4096) throw new AuthError("Request အရွယ်အစား ကျော်လွန်နေပါသည်။", 400, "INVALID_INPUT");
    let input: unknown;
    try { input = JSON.parse(raw); } catch { throw new AuthError("Request Format မမှန်ပါ။", 400, "INVALID_JSON"); }
    const jar = await cookies();
    const existing = jar.get(deviceCookie)?.value;
    const deviceId = existing && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(existing) ? existing : randomUUID();
    await createSession(await springSignIn(input, deviceId));
    return Response.json({ ok: true, businessType: "MINI_SHOP" }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return authErrorResponse(error); }
}
