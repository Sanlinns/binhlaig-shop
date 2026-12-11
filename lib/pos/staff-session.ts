import "server-only";

import {
  createHash,
  randomBytes,
} from "node:crypto";

import {
  cookies,
  headers,
} from "next/headers";

import { MongoClient } from "mongodb";

import { getShopAuth } from "@/lib/auth";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import {
  POS_IDLE_TIMEOUT_MS,
  POS_STAFF_COOKIE,
  isPOSStaffRole,
  type POSStaff,
  type POSStaffSession,
} from "./staff-types";

/* ========================================
   DATABASE TYPES
======================================== */

interface StaffSessionDocument {
  _id: string;

  ownerUserId: string;

  tokenHash: string;

  staff: POSStaff;

  loginAt: Date;

  lastActivityAt: Date;

  expiresAt: Date;
}

interface StaffLoginAttempt {
  _id: string;

  count: number;

  expiresAt: Date;
}

/* ========================================
   MONGODB CONNECTION
======================================== */

let databasePromise:
  | ReturnType<typeof connectStaffDatabase>
  | undefined;

async function connectStaffDatabase() {
  const uri = process.env.MONGODB_URL;

  if (!uri) {
    throw new POSApiError(
      "MongoDB configuration မရှိပါ။",
      503,
      "DATABASE_CONFIG_MISSING"
    );
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();

    const db = client.db("binhlaig_shop");

    const sessions =
      db.collection<StaffSessionDocument>(
        "pos_staff_sessions"
      );

    const attempts =
      db.collection<StaffLoginAttempt>(
        "pos_staff_login_attempts"
      );

    // Expired records are automatically removed.
    await Promise.all([
      sessions.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
      ),

      attempts.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
      ),
    ]);

    return {
      sessions,
      attempts,
    };
  } catch (error) {
    await client.close();

    throw error;
  }
}

async function getStaffDatabase() {
  if (!databasePromise) {
    databasePromise = connectStaffDatabase()
      .catch((error) => {
        databasePromise = undefined;

        throw error;
      });
  }

  return databasePromise;
}

/* ========================================
   HASH / SESSION TOKEN
======================================== */

function hash(value: string) {
  return createHash("sha256")
    .update(value)
    .digest("hex");
}

function createStaffToken() {
  return randomBytes(32)
    .toString("base64url");
}

/* ========================================
   OWNER SESSION
======================================== */

async function getOwnerContext() {
  const owner = await getShopAuth()
    .api.getSession({
      headers: await headers(),
    });

  if (!owner) {
    throw new POSApiError(
      "ဆိုင်အကောင့် ပြန်ဝင်ပေးပါ။",
      401,
      "OWNER_SESSION_REQUIRED"
    );
  }

  const { token } = await getPOSSession();

  return {
    ownerUserId: owner.user.id,

    ownerSessionId: owner.session.id,

    sessionKey: hash(owner.session.id),

    springToken: token,
  };
}

/* ========================================
   SAME ORIGIN PROTECTION
======================================== */

export function assertPOSRequestOrigin(
  request: Request
) {
  const allowedOrigin =
    process.env.SHOP_APP_ORIGIN;

  if (!allowedOrigin) {
    throw new POSApiError(
      "Shop Origin configuration မရှိပါ။",
      503,
      "ORIGIN_CONFIG_MISSING"
    );
  }

  const origin = request.headers.get(
    "origin"
  );

  if (
    origin !== new URL(allowedOrigin).origin
  ) {
    throw new POSApiError(
      "ဤ Request ကို ခွင့်မပြုပါ။",
      403,
      "INVALID_REQUEST_ORIGIN"
    );
  }
}

/* ========================================
   LOGIN RATE LIMIT
======================================== */

async function checkLoginRateLimit(
  sessionKey: string
) {
  const { attempts } =
    await getStaffDatabase();

  const now = Date.now();

  const windowMs = 60_000;

  const windowKey = Math.floor(
    now / windowMs
  );

  const key =
    `${sessionKey}:${windowKey}`;

  const result =
    await attempts.findOneAndUpdate(
      {
        _id: key,
      },
      {
        $inc: {
          count: 1,
        },

        $setOnInsert: {
          expiresAt: new Date(
            (windowKey + 1) *
              windowMs
          ),
        },
      },
      {
        upsert: true,

        returnDocument: "after",
      }
    );

  if (!result || result.count > 8) {
    throw new POSApiError(
      "Staff ID အကြိမ်များစွာ ထည့်ထားပါသည်။ ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ။",
      429,
      "STAFF_LOGIN_RATE_LIMIT"
    );
  }
}

/* ========================================
   VERIFY STAFF FROM SPRING BOOT
======================================== */

async function verifyStaff(
  springToken: string,
  staffId: number
): Promise<POSStaff> {
  // Check authenticated owner profile.
  const profile = await springRequest(
    "/api/me/profile",
    springToken
  );

  if (
    !profile ||
    !["OWNER", "ADMIN"].includes(
      profile.role
    )
  ) {
    throw new POSApiError(
      "POS Terminal ဖွင့်ရန် ခွင့်ပြုချက် မရှိပါ။",
      403,
      "TERMINAL_PERMISSION_DENIED"
    );
  }

  const shopId = profile.shopId;

  if (
    !Number.isSafeInteger(shopId) ||
    shopId <= 0
  ) {
    throw new POSApiError(
      "လက်ရှိ ဆိုင်အချက်အလက်ကို အတည်မပြုနိုင်ပါ။",
      502,
      "INVALID_SHOP_PROFILE"
    );
  }

  // Existing Spring Boot Staff API.
  const result: unknown =
    await springRequest(
      "/api/staff",
      springToken
    );

  if (!Array.isArray(result)) {
    throw new POSApiError(
      "Staff API Response မမှန်ပါ။",
      502,
      "INVALID_STAFF_RESPONSE"
    );
  }

  const matches = result.filter(
    (staff) =>
      staff &&
      typeof staff === "object" &&
      staff.staffId === staffId &&
      staff.shopId === shopId
  );

  const staff =
    matches.length === 1
      ? matches[0]
      : null;

  if (
    !staff ||
    staff.status !== "ACTIVE" ||
    !isPOSStaffRole(staff.role) ||
    !Number.isSafeInteger(staff.id) ||
    staff.id <= 0 ||
    typeof staff.fullName !== "string" ||
    !staff.fullName.trim()
  ) {
    throw new POSApiError(
      "Staff ID မှားယွင်းနေပါသည် သို့မဟုတ် အသုံးပြုခွင့်မရှိပါ။",
      401,
      "INVALID_STAFF_ID"
    );
  }

  // Return only safe fields.
  return {
    id: staff.id,

    staffId: staff.staffId,

    fullName: staff.fullName,

    shopId: staff.shopId,

    role: staff.role,

    imageUrl:
      typeof staff.imageUrl === "string"
        ? staff.imageUrl
        : null,
  };
}

/* ========================================
   PUBLIC SESSION RESPONSE
======================================== */

function toPublicSession(
  document: StaffSessionDocument
): POSStaffSession {
  return {
    staff: document.staff,

    loginAt:
      document.loginAt.toISOString(),

    lastActivityAt:
      document.lastActivityAt.toISOString(),

    expiresAt:
      document.expiresAt.toISOString(),
  };
}

/* ========================================
   CREATE STAFF SESSION
======================================== */

export async function createPOSStaffSession(
  staffId: number
): Promise<POSStaffSession> {
  if (
    !Number.isSafeInteger(staffId) ||
    staffId <= 0
  ) {
    throw new POSApiError(
      "Staff ID မမှန်ပါ။",
      400,
      "INVALID_STAFF_ID"
    );
  }

  const owner = await getOwnerContext();

  await checkLoginRateLimit(
    owner.sessionKey
  );

  const staff = await verifyStaff(
    owner.springToken,
    staffId
  );

  const { sessions } =
    await getStaffDatabase();

  const token = createStaffToken();

  const now = new Date();

  const document: StaffSessionDocument = {
    _id: owner.sessionKey,

    ownerUserId: owner.ownerUserId,

    tokenHash: hash(token),

    staff,

    loginAt: now,

    lastActivityAt: now,

    expiresAt: new Date(
      now.getTime() +
        POS_IDLE_TIMEOUT_MS
    ),
  };

  // Only one staff session per owner session.
  // A new staff login invalidates the old one.

  await sessions.replaceOne(
    {
      _id: owner.sessionKey,
    },
    document,
    {
      upsert: true,
    }
  );

  const cookieStore = await cookies();

  cookieStore.set(
    POS_STAFF_COOKIE,
    token,
    {
      httpOnly: true,

      secure:
        process.env.SHOP_APP_ORIGIN
          ?.startsWith("https://") ??
        false,

      sameSite: "strict",

      path: "/",
    }
  );

  return toPublicSession(document);
}

/* ========================================
   GET ACTIVE STAFF SESSION
======================================== */

export async function getPOSStaffSession():
  Promise<POSStaffSession | null> {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    POS_STAFF_COOKIE
  )?.value;

  if (!token || token.length !== 43) {
    return null;
  }

  const owner = await getOwnerContext();

  const { sessions } =
    await getStaffDatabase();

  const document = await sessions.findOne({
    _id: owner.sessionKey,

    ownerUserId: owner.ownerUserId,

    tokenHash: hash(token),

    expiresAt: {
      $gt: new Date(),
    },
  });

  if (!document) {
    return null;
  }

  return toPublicSession(document);
}

/* ========================================
   REQUIRE ACTIVE STAFF
======================================== */

export async function requirePOSStaffSession() {
  const session =
    await getPOSStaffSession();

  if (!session) {
    throw new POSApiError(
      "POS Lock ဖြစ်နေပါသည်။ Staff ID ပြန်ထည့်ပါ။",
      401,
      "POS_STAFF_LOCKED"
    );
  }

  return session;
}

/* ========================================
   UPDATE STAFF ACTIVITY
======================================== */

export async function touchPOSStaffSession():
  Promise<POSStaffSession | null> {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    POS_STAFF_COOKIE
  )?.value;

  if (!token || token.length !== 43) {
    return null;
  }

  const owner = await getOwnerContext();

  const { sessions } =
    await getStaffDatabase();

  const now = new Date();

  const updated =
    await sessions.findOneAndUpdate(
      {
        _id: owner.sessionKey,

        ownerUserId: owner.ownerUserId,

        tokenHash: hash(token),

        // Never renew an expired session.
        expiresAt: {
          $gt: now,
        },
      },
      {
        $set: {
          lastActivityAt: now,

          expiresAt: new Date(
            now.getTime() +
              POS_IDLE_TIMEOUT_MS
          ),
        },
      },
      {
        returnDocument: "after",
      }
    );

  if (!updated) {
    return null;
  }

  return toPublicSession(updated);
}

/* ========================================
   LOGOUT STAFF ONLY
======================================== */

export async function destroyPOSStaffSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    POS_STAFF_COOKIE
  )?.value;

  if (token && token.length === 43) {
    const owner = await getOwnerContext();

    const { sessions } =
      await getStaffDatabase();

    await sessions.deleteOne({
      _id: owner.sessionKey,

      ownerUserId: owner.ownerUserId,

      tokenHash: hash(token),
    });
  }

  // Remove Staff Cookie only.
  // Do not remove Owner / Better Auth cookies.

  cookieStore.delete(POS_STAFF_COOKIE);
}