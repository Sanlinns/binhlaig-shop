import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

/* =========================================================
   MINI SHOP CONFIGURATION
========================================================= */

const BUSINESS_TYPE = "MINI_SHOP";

const SIGNATURE_VERSION = "v2";

/* =========================================================
   SPRING ACCESS COOKIE
========================================================= */

export const springAccessCookie =
  "binhlaig_shop_spring";

/* =========================================================
   AUTH SECRET
========================================================= */

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;

  if (!secret || !secret.trim()) {
    throw new Error(
      "BETTER_AUTH_SECRET is not configured."
    );
  }

  return secret;
}

/* =========================================================
   GENERATE TOKEN SIGNATURE
========================================================= */

function signature(
  token: string,
  sessionId: string
): string {
  return createHmac("sha256", getAuthSecret())
    .update(
      JSON.stringify([
        SIGNATURE_VERSION,
        BUSINESS_TYPE,
        sessionId,
        token,
      ])
    )
    .digest("base64url");
}

/* =========================================================
   SEAL SPRING ACCESS TOKEN
========================================================= */

export function sealSpringAccess(
  token: string,
  sessionId: string
): string {
  if (!token || !sessionId) {
    throw new Error(
      "Spring access token or session ID is missing."
    );
  }

  const seal = signature(token, sessionId);

  return `${token}~${seal}`;
}

/* =========================================================
   READ AND VERIFY SPRING ACCESS TOKEN
========================================================= */

export function readSpringAccess(
  value: string,
  sessionId: string
): string | null {
  /* -------------------------------------------------------
     INPUT VALIDATION
  ------------------------------------------------------- */

  if (
    typeof value !== "string" ||
    !value ||
    typeof sessionId !== "string" ||
    !sessionId
  ) {
    return null;
  }

  /* -------------------------------------------------------
     EXTRACT TOKEN AND SIGNATURE
  ------------------------------------------------------- */

  const [token, seal, extra] = value.split("~");

  if (!token || !seal || extra !== undefined) {
    return null;
  }

  /* -------------------------------------------------------
     SIGNATURE FORMAT VALIDATION
  ------------------------------------------------------- */

  if (!/^[A-Za-z0-9_-]{43}$/.test(seal)) {
    return null;
  }

  /* -------------------------------------------------------
     GENERATE EXPECTED SIGNATURE
  ------------------------------------------------------- */

  const expectedSignature = signature(
    token,
    sessionId
  );

  const actual = Buffer.from(seal, "utf8");

  const expected = Buffer.from(
    expectedSignature,
    "utf8"
  );

  /* -------------------------------------------------------
     SIGNATURE LENGTH VALIDATION
  ------------------------------------------------------- */

  if (actual.length !== expected.length) {
    return null;
  }

  /* -------------------------------------------------------
     SECURE SIGNATURE COMPARISON
  ------------------------------------------------------- */

  if (!timingSafeEqual(actual, expected)) {
    return null;
  }

  /* -------------------------------------------------------
     RETURN VERIFIED TOKEN
  ------------------------------------------------------- */

  return token;
}