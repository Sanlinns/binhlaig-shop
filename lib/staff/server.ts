import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import type {
  Staff,
  StaffInput,
} from "./types";

/* ========================================
   ADMIN PERMISSION
======================================== */

async function requireStaffAdmin() {
  const { token } = await getPOSSession();

  const profile = await springRequest(
    "/api/me/profile",
    token
  );

  if (
    !profile ||
    !["ADMIN", "OWNER"].includes(profile.role)
  ) {
    throw new POSApiError(
      "ဝန်ထမ်းစီမံခန့်ခွဲရန် ခွင့်ပြုချက်မရှိပါ။",
      403,
      "STAFF_PERMISSION_DENIED"
    );
  }

  return token;
}

/* ========================================
   STAFF RESPONSE
======================================== */

function readStaff(value: unknown): Staff {
  if (
    !value ||
    typeof value !== "object"
  ) {
    throw new POSApiError(
      "Staff Response မမှန်ပါ။",
      502,
      "INVALID_STAFF_RESPONSE"
    );
  }

  const staff = value as Staff;

  if (
    !Number.isSafeInteger(staff.id) ||
    staff.id <= 0 ||
    typeof staff.fullName !== "string"
  ) {
    throw new POSApiError(
      "Staff Data မမှန်ပါ။",
      502,
      "INVALID_STAFF_DATA"
    );
  }

  // Allowlist fields. Never return credentials.
  return {
    id: staff.id,
    staffId: staff.staffId ?? null,
    fullName: staff.fullName,
    email: staff.email ?? "",
    phone: staff.phone ?? null,
    nrc: staff.nrc ?? null,
    dateOfBirth: staff.dateOfBirth ?? null,
    shopId: staff.shopId,
    shopCode: staff.shopCode,
    role: staff.role ?? null,
    branch: staff.branch ?? null,
    status: staff.status ?? null,
    startDate: staff.startDate ?? null,
    salary: staff.salary ?? null,
    address: staff.address ?? null,
    emergencyContact:
      staff.emergencyContact ?? null,
    emergencyPhone:
      staff.emergencyPhone ?? null,
    note: staff.note ?? null,
    imageUrl: staff.imageUrl ?? null,
  };
}

/* ========================================
   LOAD STAFF
======================================== */

export async function loadStaff(): Promise<Staff[]> {
  const token = await requireStaffAdmin();

  const result: unknown = await springRequest(
    "/api/staff",
    token
  );

  if (!Array.isArray(result)) {
    throw new POSApiError(
      "ဝန်ထမ်းစာရင်း Data Format မမှန်ပါ။",
      502,
      "INVALID_STAFF_LIST"
    );
  }

  return result
    .map(readStaff)
    .sort((a, b) =>
      a.fullName.localeCompare(b.fullName)
    );
}

/* ========================================
   INPUT VALIDATION
======================================== */

function validateStaffInput(
  raw: unknown,
  creating: boolean
): StaffInput {
  const invalid = (message: string): never => {
    throw new POSApiError(
      message,
      400,
      "INVALID_STAFF_INPUT"
    );
  };

  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw)
  ) {
    return invalid("Staff Data မမှန်ပါ။");
  }

  const input = raw as Record<string, unknown>;

  function optionalText(
    key: string,
    max = 255
  ): string | null {
    const value = input[key];

    if (value == null || value === "") {
      return null;
    }

    if (
      typeof value !== "string" ||
      value.length > max
    ) {
      return invalid(`${key} မမှန်ပါ။`);
    }

    return value.trim() || null;
  }

  function optionalDate(key: string) {
    const value = optionalText(key, 10);

    if (!value) return null;

    const parsed = new Date(
      `${value}T00:00:00Z`
    );

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      return invalid(`${key} ရက်စွဲ မမှန်ပါ။`);
    }

    return value;
  }

  const fullName = optionalText("fullName");

  const email = optionalText("email");

  const staffId = input.staffId;

  const role = optionalText("role")?.toUpperCase();

  const status = optionalText("status")?.toUpperCase();

  if (!fullName) {
    return invalid("ဝန်ထမ်းအမည် ထည့်ပေးပါ။");
  }

  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return invalid("Email Address မမှန်ပါ။");
  }

  if (
    typeof staffId !== "number" ||
    !Number.isSafeInteger(staffId) ||
    staffId <= 0
  ) {
    return invalid("Staff ID မမှန်ပါ။");
  }

  if (
    !role ||
    !["STAFF", "CASHIER", "MANAGER", "KITCHEN"]
      .includes(role)
  ) {
    return invalid("Staff Role မမှန်ပါ။");
  }

  if (
    !status ||
    !["ACTIVE", "INACTIVE"].includes(status)
  ) {
    return invalid("Staff Status မမှန်ပါ။");
  }

  const password = input.password;

  if (
    password !== undefined &&
    typeof password !== "string"
  ) {
    return invalid("Password မမှန်ပါ။");
  }

  if (
    (creating || password) &&
    (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    )
  ) {
    return invalid(
      "Password အနည်းဆုံး 8 လုံးနှင့် UTF-8 72 bytes အောက် သတ်မှတ်ပါ။"
    );
  }

  const salary =
    input.salary == null
      ? null
      : input.salary;

  if (
    salary !== null &&
    (
      typeof salary !== "number" ||
      !Number.isFinite(salary) ||
      salary < 0
    )
  ) {
    return invalid("လစာတန်ဖိုး မမှန်ပါ။");
  }

  return {
    fullName,
    email,
    staffId,
    role,
    status,

    phone: optionalText("phone"),
    nrc: optionalText("nrc"),

    dateOfBirth: optionalDate("dateOfBirth"),
    startDate: optionalDate("startDate"),

    branch: optionalText("branch"),

    salary,

    address: optionalText("address", 1000),

    emergencyContact:
      optionalText("emergencyContact"),

    emergencyPhone:
      optionalText("emergencyPhone"),

    note: optionalText("note", 2000),

    ...(typeof password === "string" &&
    password
      ? { password }
      : {}),
  };
}

/* ========================================
   CREATE STAFF
======================================== */

export async function createStaff(
  raw: unknown,
  file?: File
): Promise<Staff> {
  const token = await requireStaffAdmin();

  const input = validateStaffInput(
    raw,
    true
  );

  const result = await springRequest(
    "/api/staff",
    token,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    }
  );

  return readStaff(result);
}

/* ========================================
   UPDATE STAFF
======================================== */

export async function updateStaff(
  id: number,
  raw: unknown
): Promise<Staff> {
  const token = await requireStaffAdmin();

  if (
    !Number.isSafeInteger(id) ||
    id <= 0
  ) {
    throw new POSApiError(
      "Staff ID မမှန်ပါ။",
      400,
      "INVALID_STAFF_ID"
    );
  }

  const input = validateStaffInput(
    raw,
    false
  );

  const result = await springRequest(
    `/api/staff/${id}`,
    token,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    }
  );

  return readStaff(result);
}