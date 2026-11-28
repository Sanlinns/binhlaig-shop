import { createHash, randomUUID } from "node:crypto";
import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { sealSpringAccess, springAccessCookie } from "./spring-access";
import { accessMaxAge, deviceCookie } from "./shop-session";

export const springSignIn = {
  id: "spring-shop-sign-in",
  endpoints: {
    shopLogin: createAuthEndpoint("/login", { method: "POST", requireRequest: true }, async (ctx) => {
      const request = ctx.request!;
      const reply = (status: number, message: string) =>
        Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
      const origin = process.env.SHOP_APP_ORIGIN;
      const apiBase = process.env.SPRING_API_BASE_URL;

      if (!origin || !apiBase) return reply(503, "ဆိုင် API ချိတ်ဆက်မှုကို သတ်မှတ်ပေးပါ။");
      if (request.headers.get("origin") !== origin) {
        return reply(403, "ဤလိပ်စာမှ အကောင့်ဝင်၍ မရပါ။");
      }
      if (!request.headers.get("content-type")?.startsWith("application/json")) {
        return reply(415, "အကောင့်ဝင်ရန် စာမျက်နှာမှ ပြန်ကြိုးစားပါ။");
      }

      const data = ctx.body as Record<string, unknown> | undefined;
      const shopCode = typeof data?.shopCode === "string" ? data.shopCode.trim().toUpperCase() : "";
      const username = typeof data?.username === "string" ? data.username.trim() : "";
      const password = typeof data?.password === "string" ? data.password : "";
      if (!shopCode || !username || !password.trim() || shopCode.length > 100 ||
          username.length > 200 || password.length > 256) {
        return reply(400, "ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို စစ်ဆေးပါ။");
      }

      const existingDevice = ctx.getCookie(deviceCookie);
      const deviceId = existingDevice && /^[a-f0-9-]{36}$/i.test(existingDevice) ? existingDevice : randomUUID();
      const secure = origin.startsWith("https://");
      const options = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };

      try {
        const upstream = await fetch(new URL("/api/auth/login", apiBase), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: origin,
            "X-Device-ID": deviceId,
            "X-Device-Name": "Binhlaig Shop Web",
          },
          body: JSON.stringify({ shopCode, username, password }),
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        });
        const payload = await upstream.json().catch(() => null);

        if (!upstream.ok) {
          const reason = [payload?.code, payload?.message, payload?.detail].join(" ");
          if (/PLAN_EXPIRED|SUBSCRIPTION_EXPIRED|plan.{0,20}expired|သက်တမ်းကုန်/i.test(reason)) {
            return reply(403, "သင့် POS plan သက်တမ်းကုန်ဆုံးသွားပါပြီ။");
          }
          if (/allowed Origin/i.test(reason)) {
            return reply(503, "ဆိုင်လိပ်စာကို API မှာ ခွင့်ပြုထားမှု စစ်ဆေးပါ။");
          }
          if ([400, 401, 403, 404].includes(upstream.status)) {
            return reply(401, "ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက်ကို စစ်ဆေးပါ။");
          }
          if (upstream.status === 429) {
            return reply(429, "ခဏစောင့်ပြီးမှ ပြန်ဝင်ကြည့်ပါ။");
          }
          return reply(502, "ဆိုင် API ကို ခဏနေ ပြန်ချိတ်ကြည့်ပါ။");
        }

        if (payload?.businessType !== "SUPERMARKET") {
          return reply(403, "ဤအကောင့်သည် လက်လီဆိုင်အတွက် ဖွင့်ထားသော အကောင့် မဟုတ်ပါ။");
        }

        const token = typeof payload.token === "string" ? payload.token : "";
        const maxAge = accessMaxAge(token);
        if (!maxAge || !Number.isSafeInteger(payload.shopId) || payload.shopId <= 0 ||
            typeof payload.username !== "string" || !payload.username) {
          return reply(502, "ဆိုင် API မှ အကောင့်ဝင်ရန် လိုအပ်သော session ကို မရရှိပါ။");
        }

        const identity = createHash("sha256")
          .update(JSON.stringify([new URL(apiBase).origin, payload.shopId, payload.username]))
          .digest("hex");
        const email = `${identity}@spring-shop.invalid`;
        const adapter = ctx.context.internalAdapter;
        let user = (await adapter.findUserByEmail(email))?.user;
        if (!user) {
          try {
            user = await adapter.createUser({ name: payload.username, email, emailVerified: false }, { method: "unknown" });
          } catch (error) {
            user = (await adapter.findUserByEmail(email))?.user;
            if (!user) throw error;
          }
        }

        const session = await adapter.createSession(user.id, false, {
          expiresAt: new Date(Date.now() + maxAge * 1000),
        }, true);
        if (!session) return reply(503, "အကောင့်ဝင်ရန် session ဖွင့်၍ မရပါ။");

        await setSessionCookie(ctx, { session, user });
        ctx.setCookie(springAccessCookie, sealSpringAccess(token, session.id), { ...options, maxAge });
        ctx.setCookie(deviceCookie, deviceId, { ...options, maxAge: 60 * 60 * 24 * 365 });
        ctx.setHeader("Cache-Control", "no-store");
        return ctx.json({ ok: true });
      } catch {
        return reply(502, "ဆိုင် API သို့မဟုတ် session database နှင့် ချိတ်ဆက်၍ မရပါ။");
      }
    }),
  },
} satisfies BetterAuthPlugin;