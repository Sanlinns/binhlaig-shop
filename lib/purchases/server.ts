import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   PURCHASE SESSION
======================================== */

export async function requirePurchaseSession() {
  const session = await getPOSSession();

  const profile = await springRequest(
    "/api/me/profile",
    session.token
  );

  const role = String(
    profile?.role ?? ""
  )
    .toUpperCase()
    .replace(/^ROLE_/, "");

  const shopId = Number(
    profile?.shopId
  );

  /* ======================================
     PERMISSION VALIDATION
  ====================================== */

  if (
    !["OWNER", "ADMIN"].includes(role) ||
    !Number.isSafeInteger(shopId) ||
    shopId <= 0
  ) {
    throw new POSApiError(
      "ဝယ်စာရင်း အသုံးပြုခွင့် မရှိပါ။",
      403,
      "PURCHASE_PERMISSION_DENIED"
    );
  }

  return {
    ...session,

    shopId,

    timezone:
      typeof profile?.timezone === "string"
        ? profile.timezone
        : null,
  };
}

/* ========================================
   PURCHASE SPRING API
======================================== */

export async function purchaseRequest(
  path: string,

  method = "GET",

  body?: unknown
) {
  const { token } =
    await requirePurchaseSession();

  return springRequest(
    path,
    token,
    {
      method,

      ...(body === undefined
        ? {}
        : {
            headers: {
              "Content-Type":
                "application/json",
            },

            body: JSON.stringify(body),
          }),
    }
  );
}