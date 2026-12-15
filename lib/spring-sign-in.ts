import { createHash, randomUUID } from "node:crypto";

import type { BetterAuthPlugin } from "better-auth";

import { createAuthEndpoint } from "better-auth/api";

import { setSessionCookie } from "better-auth/cookies";

import {
  sealSpringAccess,
  springAccessCookie,
} from "./spring-access";

import {
  accessMaxAge,
  deviceCookie,
} from "./shop-session";

/* =========================================================
   BUSINESS TYPE CONFIGURATION
========================================================= */

const ALLOWED_BUSINESS_TYPE = "MINI_SHOP";

/* =========================================================
   SPRING SIGN IN
========================================================= */

export const springSignIn = {
  id: "spring-shop-sign-in",

  endpoints: {
    shopLogin: createAuthEndpoint(
      "/login",
      {
        method: "POST",
        requireRequest: true,
      },

      async (ctx) => {
        const request = ctx.request!;

        /* =================================================
           RESPONSE HELPER
        ================================================= */

        const reply = (
          status: number,
          message: string,
          code?: string
        ) =>
          Response.json(
            {
              ok: false,
              code,
              message,
            },
            {
              status,
              headers: {
                "Cache-Control": "no-store",
              },
            }
          );

        /* =================================================
           ENVIRONMENT CONFIGURATION
        ================================================= */

        const origin = process.env.SHOP_APP_ORIGIN;

        const apiBase = process.env.SPRING_API_BASE_URL;

        if (!origin || !apiBase) {
          return reply(
            503,
            "ဆိုင် API ချိတ်ဆက်မှုကို သတ်မှတ်ပေးပါ။",
            "CONFIG_MISSING"
          );
        }

        /* =================================================
           ORIGIN VALIDATION
        ================================================= */

        if (request.headers.get("origin") !== origin) {
          return reply(
            403,
            "ဤလိပ်စာမှ အကောင့်ဝင်၍ မရပါ။",
            "INVALID_ORIGIN"
          );
        }

        /* =================================================
           CONTENT TYPE VALIDATION
        ================================================= */

        if (
          !request.headers
            .get("content-type")
            ?.startsWith("application/json")
        ) {
          return reply(
            415,
            "အကောင့်ဝင်ရန် စာမျက်နှာမှ ပြန်ကြိုးစားပါ။",
            "INVALID_CONTENT_TYPE"
          );
        }

        /* =================================================
           REQUEST BODY
        ================================================= */

        const data = ctx.body as
          | Record<string, unknown>
          | undefined;

        const shopCode =
          typeof data?.shopCode === "string"
            ? data.shopCode.trim().toUpperCase()
            : "";

        const username =
          typeof data?.username === "string"
            ? data.username.trim()
            : "";

        const password =
          typeof data?.password === "string"
            ? data.password
            : "";

        /* =================================================
           INPUT VALIDATION
        ================================================= */

        if (
          !shopCode ||
          !username ||
          !password.trim() ||
          shopCode.length > 100 ||
          username.length > 200 ||
          password.length > 256
        ) {
          return reply(
            400,
            "ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို စစ်ဆေးပါ။",
            "INVALID_INPUT"
          );
        }

        /* =================================================
           DEVICE ID
        ================================================= */

        const existingDevice = ctx.getCookie(deviceCookie);

        const deviceId =
          existingDevice &&
          /^[a-f0-9-]{36}$/i.test(existingDevice)
            ? existingDevice
            : randomUUID();

        /* =================================================
           COOKIE CONFIGURATION
        ================================================= */

        const secure = origin.startsWith("https://");

        const options = {
          httpOnly: true,
          secure,
          sameSite: "lax" as const,
          path: "/",
        };

        try {
          /* ===============================================
             SPRING BOOT LOGIN API
          =============================================== */

          const upstream = await fetch(
            new URL("/api/auth/login", apiBase),
            {
              method: "POST",

              headers: {
                "Content-Type": "application/json",

                Origin: origin,

                "X-Device-ID": deviceId,

                "X-Device-Name": "Binhlaig Mini Shop Web",
              },

              body: JSON.stringify({
                shopCode,
                username,
                password,
              }),

              cache: "no-store",

              redirect: "error",

              signal: AbortSignal.timeout(8000),
            }
          );

          const payload = await upstream
            .json()
            .catch(() => null);

          /* ===============================================
             SPRING BOOT ERROR HANDLING
          =============================================== */

          if (!upstream.ok) {
            const reason = [
              payload?.code,
              payload?.message,
              payload?.detail,
            ].join(" ");

            /* PLAN EXPIRED */

            if (
              /PLAN_EXPIRED|SUBSCRIPTION_EXPIRED|plan.{0,20}expired|သက်တမ်းကုန်/i.test(
                reason
              )
            ) {
              return reply(
                403,
                "သင့် POS plan သက်တမ်းကုန်ဆုံးသွားပါပြီ။",
                "PLAN_EXPIRED"
              );
            }

            /* ORIGIN ERROR */

            if (/allowed Origin/i.test(reason)) {
              return reply(
                503,
                "ဆိုင်လိပ်စာကို API မှာ ခွင့်ပြုထားမှု စစ်ဆေးပါ။",
                "ORIGIN_NOT_ALLOWED"
              );
            }

            /* BUSINESS TYPE ERROR */

            if (
              payload?.code === "INVALID_BUSINESS_TYPE" ||
              payload?.code === "BUSINESS_TYPE_NOT_ALLOWED"
            ) {
              return reply(
                403,
                "ဤစနစ်ကို Mini Shop အကောင့်ဖြင့်သာ အသုံးပြုနိုင်ပါသည်။",
                "BUSINESS_TYPE_NOT_ALLOWED"
              );
            }

            /* INVALID LOGIN */

            if (
              [400, 401, 403, 404].includes(
                upstream.status
              )
            ) {
              return reply(
                401,
                "ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက်ကို စစ်ဆေးပါ။",
                "INVALID_CREDENTIALS"
              );
            }

            /* TOO MANY REQUESTS */

            if (upstream.status === 429) {
              return reply(
                429,
                "ခဏစောင့်ပြီးမှ ပြန်ဝင်ကြည့်ပါ။",
                "TOO_MANY_REQUESTS"
              );
            }

            /* OTHER API ERRORS */

            return reply(
              502,
              "ဆိုင် API ကို ခဏနေ ပြန်ချိတ်ကြည့်ပါ။",
              "SPRING_API_ERROR"
            );
          }

          /* ===============================================
             BUSINESS TYPE VALIDATION
          =============================================== */

          if (
            typeof payload?.businessType !== "string" ||
            !payload.businessType.trim()
          ) {
            return reply(
              403,
              "ဆိုင်လုပ်ငန်းအမျိုးအစား သတ်မှတ်ထားခြင်း မရှိပါ။",
              "BUSINESS_TYPE_MISSING"
            );
          }

          /* ===============================================
             MINI SHOP ONLY
          =============================================== */

          if (
            payload.businessType !== ALLOWED_BUSINESS_TYPE
          ) {
            return reply(
              403,
              "ဤစနစ်ကို Mini Shop အကောင့်ဖြင့်သာ အသုံးပြုနိုင်ပါသည်။",
              "BUSINESS_TYPE_NOT_ALLOWED"
            );
          }

          /* ===============================================
             ACCESS TOKEN VALIDATION
          =============================================== */

          const token =
            typeof payload.token === "string"
              ? payload.token
              : "";

          const maxAge = accessMaxAge(token);

          if (
            !token ||
            !maxAge ||
            !Number.isSafeInteger(payload.shopId) ||
            payload.shopId <= 0 ||
            typeof payload.username !== "string" ||
            !payload.username.trim()
          ) {
            return reply(
              502,
              "ဆိုင် API မှ အကောင့်ဝင်ရန် လိုအပ်သော Session ကို မရရှိပါ။",
              "INVALID_SESSION_DATA"
            );
          }

          /* ===============================================
             ACCOUNT IDENTITY
          =============================================== */

          const identity = createHash("sha256")
            .update(
              JSON.stringify([
                new URL(apiBase).origin,
                payload.shopId,
                payload.username,
              ])
            )
            .digest("hex");

          const email =
            `${identity}@spring-shop.invalid`;

          /* ===============================================
             BETTER AUTH DATABASE ADAPTER
          =============================================== */

          const adapter = ctx.context.internalAdapter;

          let user = (
            await adapter.findUserByEmail(email)
          )?.user;

          /* ===============================================
             CREATE USER IF NOT EXISTS
          =============================================== */

          if (!user) {
            try {
              user = await adapter.createUser(
                {
                  name: payload.username,
                  email,
                  emailVerified: false,
                },
                {
                  method: "unknown",
                }
              );
            } catch (error) {
              user = (
                await adapter.findUserByEmail(email)
              )?.user;

              if (!user) {
                throw error;
              }
            }
          }

          /* ===============================================
             CREATE BETTER AUTH SESSION
          =============================================== */

          const session = await adapter.createSession(
            user.id,
            false,
            {
              expiresAt: new Date(
                Date.now() + maxAge * 1000
              ),
            },
            true
          );

          if (!session) {
            return reply(
              503,
              "အကောင့်ဝင်ရန် Session ဖွင့်၍ မရပါ။",
              "SESSION_CREATE_FAILED"
            );
          }

          /* ===============================================
             BETTER AUTH SESSION COOKIE
          =============================================== */

          await setSessionCookie(ctx, {
            session,
            user,
          });

          /* ===============================================
             SPRING ACCESS TOKEN COOKIE
          =============================================== */

          ctx.setCookie(
            springAccessCookie,
            sealSpringAccess(token, session.id),
            {
              ...options,
              maxAge,
            }
          );

          /* ===============================================
             DEVICE COOKIE
          =============================================== */

          ctx.setCookie(
            deviceCookie,
            deviceId,
            {
              ...options,
              maxAge: 60 * 60 * 24 * 365,
            }
          );

          /* ===============================================
             SUCCESS RESPONSE
          =============================================== */

          ctx.setHeader("Cache-Control", "no-store");

          return ctx.json({
            ok: true,
            businessType: ALLOWED_BUSINESS_TYPE,
          });
        } catch (error) {
          /* ===============================================
             CONNECTION TIMEOUT
          =============================================== */

          if (
            error instanceof Error &&
            (error.name === "TimeoutError" ||
              error.name === "AbortError")
          ) {
            return reply(
              504,
              "Server ချိတ်ဆက်မှု အချိန်ကြာမြင့်နေပါသည်။ ပြန်ကြိုးစားပါ။",
              "CONNECTION_TIMEOUT"
            );
          }

          /* ===============================================
             SERVER ERROR
          =============================================== */

          console.error("[Mini Shop Sign In Error]", {
            name:
              error instanceof Error
                ? error.name
                : "UnknownError",
          });

          return reply(
            502,
            "ဆိုင် API သို့မဟုတ် Session Database နှင့် ချိတ်ဆက်၍ မရပါ။",
            "SERVER_CONNECTION_ERROR"
          );
        }
      }
    ),
  },
} satisfies BetterAuthPlugin;