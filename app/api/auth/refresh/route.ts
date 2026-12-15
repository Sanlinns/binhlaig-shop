import { cookies } from "next/headers";
import { assertAuthOrigin, AuthError, authErrorResponse } from "@/lib/auth";
import { createSession } from "@/lib/session";
import { deviceCookie, openSession, sessionCookie } from "@/lib/shop-session";
import { refreshSession } from "@/lib/spring-sign-in";

export async function POST(request: Request) {
  try {
    assertAuthOrigin(request);
    const jar = await cookies();
    const current = openSession(jar.get(sessionCookie)?.value, jar.get(deviceCookie)?.value);
    if (!current) throw new AuthError("Session သက်တမ်းကုန်ဆုံးပါပြီ။ အကောင့်ပြန်ဝင်ပေးပါ။", 401, "SESSION_EXPIRED");
    await createSession(await refreshSession(current));
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return authErrorResponse(error); }
}
