/* ========================================
   POS STAFF CONFIGURATION
======================================== */

export const POS_IDLE_TIMEOUT_MS = 120_000;

export const POS_STAFF_COOKIE =
  "binhlaig_pos_staff";

export const POS_STAFF_ROLES = [
  "CASHIER",
  "STAFF",
  "MANAGER",
] as const;

/* ========================================
   STAFF TYPES
======================================== */

export type POSStaffRole =
  (typeof POS_STAFF_ROLES)[number];

export interface POSStaff {
  id: number;

  staffId: number;

  fullName: string;

  shopId: number;

  role: POSStaffRole;

  imageUrl: string | null;
}

/* ========================================
   STAFF SESSION
======================================== */

export interface POSStaffSession {
  staff: POSStaff;

  loginAt: string;

  lastActivityAt: string;

  expiresAt: string;
}

/* ========================================
   API REQUEST
======================================== */

export interface POSStaffLoginRequest {
  password: string;
  staffId: string | number;
}

/* ========================================
   API RESPONSE
======================================== */

export interface POSStaffLoginResponse {
  ok: true;

  staff: POSStaff;

  session: POSStaffSession;

  idleTimeoutMs: number;
}

export interface POSStaffLogoutResponse {
  ok: true;

  locked: true;
}

export interface POSStaffSessionResponse {
  ok: true;

  authenticated: boolean;

  session: POSStaffSession | null;
}

export interface POSStaffErrorResponse {
  ok: false;

  code: string;

  message: string;
}

/* ========================================
   STAFF ID VALIDATION
======================================== */

export function parsePOSStaffId(
  value: unknown
): number | null {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  const text = String(value).trim();

  if (!/^[0-9]{1,15}$/.test(text)) {
    return null;
  }

  const staffId = Number(text);

  return Number.isSafeInteger(staffId) &&
    staffId > 0
    ? staffId
    : null;
}

/* ========================================
   ROLE VALIDATION
======================================== */

export function isPOSStaffRole(
  value: unknown
): value is POSStaffRole {
  return (
    typeof value === "string" &&
    POS_STAFF_ROLES.some(
      (role) => role === value
    )
  );
}