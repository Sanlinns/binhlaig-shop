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
   CONFIGURATION
======================================== */

const MAX_STAFF_IMAGE_SIZE =
  2 * 1024 * 1024;

const ALLOWED_STAFF_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const STAFF_ROLES = [
  "STAFF",
  "CASHIER",
  "MANAGER",
  "KITCHEN",
];

const STAFF_STATUSES = [
  "ACTIVE",
  "INACTIVE",
];

/* ========================================
   ADMIN PERMISSION
======================================== */

async function requireStaffAdmin() {
  const { token } =
    await getPOSSession();

  const profile = await springRequest(
    "/api/me/profile",
    token
  );

  if (
    !profile ||
    !["ADMIN", "OWNER"].includes(
      profile.role
    )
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
   STAFF IMAGE URL RESOLVER

   Relative URL:
   /uploads/staff/image.jpg

   Absolute URL:
   https://api.binhlaig.com/uploads/staff/image.jpg
======================================== */

function resolveStaffImage(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  const imagePath = value.trim();

  const base =
    process.env.SPRING_PUBLIC_BASE_URL ||
    process.env.SPRING_API_BASE_URL;

  try {
    const url = new URL(
      imagePath,
      base
    );

    if (
      url.protocol !== "http:" &&
      url.protocol !== "https:"
    ) {
      return null;
    }

    if (
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

/* ========================================
   STAFF IMAGE VALIDATION
======================================== */

async function validateStaffImage(
  file: File
): Promise<void> {
  /* ======================================
     MIME TYPE VALIDATION
  ====================================== */

  if (
    !ALLOWED_STAFF_IMAGE_TYPES.includes(
      file.type
    )
  ) {
    throw new POSApiError(
      "JPEG၊ PNG နှင့် WebP ဓာတ်ပုံများသာ အသုံးပြုနိုင်ပါသည်။",
      400,
      "INVALID_STAFF_IMAGE_TYPE"
    );
  }

  /* ======================================
     FILE SIZE VALIDATION
  ====================================== */

  if (
    file.size <= 0 ||
    file.size > MAX_STAFF_IMAGE_SIZE
  ) {
    throw new POSApiError(
      "Staff Image File Size သည် 2 MB ထက် မကျော်ရပါ။",
      400,
      "INVALID_STAFF_IMAGE_SIZE"
    );
  }

  /* ======================================
     FILE SIGNATURE VALIDATION
  ====================================== */

  const bytes = new Uint8Array(
    await file.slice(0, 16).arrayBuffer()
  );

  const isJpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  const validImage =
    (
      file.type === "image/jpeg" &&
      isJpeg
    ) ||
    (
      file.type === "image/png" &&
      isPng
    ) ||
    (
      file.type === "image/webp" &&
      isWebp
    );

  if (!validImage) {
    throw new POSApiError(
      "ရွေးချယ်ထားသော ဓာတ်ပုံ File Format မမှန်ပါ။",
      400,
      "INVALID_STAFF_IMAGE_CONTENT"
    );
  }
}

/* ========================================
   SAFE IMAGE FILE NAME
======================================== */

function createStaffImageName(
  staffId: number,
  type: string
): string {
  const extensions: Record<
    string,
    string
  > = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  const extension =
    extensions[type];

  if (!extension) {
    throw new POSApiError(
      "Staff Image Format မမှန်ပါ။",
      400,
      "INVALID_STAFF_IMAGE_TYPE"
    );
  }

  return (
    `staff-${staffId}-` +
    `${crypto.randomUUID()}.${extension}`
  );
}

/* ========================================
   STAFF RESPONSE
======================================== */

function readStaff(
  value: unknown
): Staff {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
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

  /* ======================================
     IMAGE URL

     Support imageUrl and image_url.
  ====================================== */

  const raw = value as Record<
    string,
    unknown
  >;

  const imageUrl = resolveStaffImage(
    raw.imageUrl ??
      raw.image_url ??
      null
  );

  /* ======================================
     SAFE STAFF RESPONSE

     Never return passwords,
     password hashes or access tokens.
  ====================================== */

  return {
    id: staff.id,

    staffId:
      staff.staffId ?? null,

    fullName:
      staff.fullName,

    email:
      staff.email ?? "",

    phone:
      staff.phone ?? null,

    nrc:
      staff.nrc ?? null,

    dateOfBirth:
      staff.dateOfBirth ?? null,

    shopId:
      staff.shopId,

    shopCode:
      staff.shopCode,

    role:
      staff.role ?? null,

    branch:
      staff.branch ?? null,

    status:
      staff.status ?? null,

    startDate:
      staff.startDate ?? null,

    salary:
      staff.salary ?? null,

    address:
      staff.address ?? null,

    emergencyContact:
      staff.emergencyContact ?? null,

    emergencyPhone:
      staff.emergencyPhone ?? null,

    note:
      staff.note ?? null,

    imageUrl,
  };
}

/* ========================================
   READ SINGLE STAFF RESPONSE
======================================== */

function readStaffResult(
  result: unknown
): Staff {
  if (
    result &&
    typeof result === "object" &&
    !Array.isArray(result)
  ) {
    const response =
      result as Record<string, unknown>;

    return readStaff(
      response.staff ??
      response.data ??
      result
    );
  }

  return readStaff(result);
}

/* ========================================
   LOAD STAFF
======================================== */

export async function loadStaff():
  Promise<Staff[]> {
  const token =
    await requireStaffAdmin();

  const result: unknown =
    await springRequest(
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
      a.fullName.localeCompare(
        b.fullName
      )
    );
}

/* ========================================
   INPUT VALIDATION
======================================== */

function validateStaffInput(
  raw: unknown,
  creating: boolean
): StaffInput {
  const invalid = (
    message: string
  ): never => {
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
    return invalid(
      "Staff Data မမှန်ပါ။"
    );
  }

  const input =
    raw as Record<string, unknown>;

  /* ======================================
     OPTIONAL TEXT VALIDATION
  ====================================== */

  function optionalText(
    key: string,
    max = 255
  ): string | null {
    const value = input[key];

    if (
      value == null ||
      value === ""
    ) {
      return null;
    }

    if (
      typeof value !== "string" ||
      value.length > max
    ) {
      return invalid(
        `${key} မမှန်ပါ။`
      );
    }

    return value.trim() || null;
  }

  /* ======================================
     DATE VALIDATION
  ====================================== */

  function optionalDate(
    key: string
  ) {
    const value =
      optionalText(key, 10);

    if (!value) return null;

    const parsed = new Date(
      `${value}T00:00:00Z`
    );

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(
        value
      ) ||
      Number.isNaN(
        parsed.getTime()
      ) ||
      parsed
        .toISOString()
        .slice(0, 10) !== value
    ) {
      return invalid(
        `${key} ရက်စွဲ မမှန်ပါ။`
      );
    }

    return value;
  }

  /* ======================================
     REQUIRED FIELDS
  ====================================== */

  const fullName =
    optionalText("fullName");

  const email =
    optionalText("email");

  const staffId =
    input.staffId;

  const role =
    optionalText("role")
      ?.toUpperCase();

  const status =
    optionalText("status")
      ?.toUpperCase();

  /* ======================================
     FULL NAME
  ====================================== */

  if (!fullName) {
    return invalid(
      "ဝန်ထမ်းအမည် ထည့်ပေးပါ။"
    );
  }

  /* ======================================
     EMAIL
  ====================================== */

  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email
    )
  ) {
    return invalid(
      "Email Address မမှန်ပါ။"
    );
  }

  /* ======================================
     STAFF ID
  ====================================== */

  if (
    typeof staffId !== "number" ||
    !Number.isSafeInteger(staffId) ||
    staffId <= 0
  ) {
    return invalid(
      "Staff ID မမှန်ပါ။"
    );
  }

  /* ======================================
     STAFF ROLE
  ====================================== */

  if (
    !role ||
    !STAFF_ROLES.includes(role)
  ) {
    return invalid(
      "Staff Role မမှန်ပါ။"
    );
  }

  /* ======================================
     STAFF STATUS
  ====================================== */

  if (
    !status ||
    !STAFF_STATUSES.includes(status)
  ) {
    return invalid(
      "Staff Status မမှန်ပါ။"
    );
  }

  /* ======================================
     PASSWORD VALIDATION
  ====================================== */

  const password =
    input.password;

  if (
    password !== undefined &&
    typeof password !== "string"
  ) {
    return invalid(
      "Password မမှန်ပါ။"
    );
  }

  if (
    (creating || password) &&
    (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(
        password,
        "utf8"
      ) > 72
    )
  ) {
    return invalid(
      "Password အနည်းဆုံး 8 လုံးနှင့် UTF-8 72 bytes ထက် မကျော်ရပါ။"
    );
  }

  /* ======================================
     SALARY VALIDATION
  ====================================== */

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
    return invalid(
      "လစာတန်ဖိုး မမှန်ပါ။"
    );
  }

  /* ======================================
     STAFF PAYLOAD
  ====================================== */

  return {
    fullName,

    email,

    staffId,

    role,

    status,

    phone:
      optionalText("phone"),

    nrc:
      optionalText("nrc"),

    dateOfBirth:
      optionalDate("dateOfBirth"),

    startDate:
      optionalDate("startDate"),

    branch:
      optionalText("branch"),

    salary,

    address:
      optionalText(
        "address",
        1000
      ),

    emergencyContact:
      optionalText(
        "emergencyContact"
      ),

    emergencyPhone:
      optionalText(
        "emergencyPhone"
      ),

    note:
      optionalText(
        "note",
        2000
      ),

    ...(
      typeof password === "string" &&
      password
        ? { password }
        : {}
    ),
  };
}

/* ========================================
   CREATE STAFF

   With Image:
   POST /api/staff/with-image

   Without Image:
   POST /api/staff
======================================== */

export async function createStaff(
  raw: unknown,
  file?: File
): Promise<Staff> {
  /* ======================================
     OWNER / ADMIN VALIDATION
  ====================================== */

  const token =
    await requireStaffAdmin();

  const input =
    validateStaffInput(
      raw,
      true
    );

  /* ======================================
     CREATE STAFF WITH IMAGE
  ====================================== */

  if (file) {
    await validateStaffImage(file);

    const filename =
      createStaffImageName(
        input.staffId,
        file.type
      );

    /* ====================================
       MULTIPART FORM DATA
    ==================================== */

    const formData =
      new FormData();

    formData.append(
      "data",

      new Blob(
        [
          JSON.stringify(input),
        ],
        {
          type: "application/json",
        }
      ),

      "staff.json"
    );

    formData.append(
      "file",

      file,

      filename
    );

    /* ====================================
       DEVELOPMENT LOG

       Never log password or access token.
    ==================================== */

    if (
      process.env.NODE_ENV ===
      "development"
    ) {
      console.log(
        "[Staff Image Upload]",
        {
          staffId:
            input.staffId,

          fileName:
            filename,

          fileSize:
            file.size,

          fileType:
            file.type,

          endpoint:
            "/api/staff/with-image",
        }
      );
    }

    /* ====================================
       SEND MULTIPART TO SPRING BOOT

       Do not set Content-Type manually.
       Fetch generates multipart boundary.
    ==================================== */

    const result =
      await springRequest(
        "/api/staff/with-image",
        token,
        {
          method: "POST",

          body: formData,
        }
      );

    const staff =
      readStaffResult(result);

    /* ====================================
       IMAGE SAVE VERIFICATION
    ==================================== */

    if (
      process.env.NODE_ENV ===
      "development"
    ) {
      console.log(
        "[Staff Create With Image Result]",
        {
          id: staff.id,

          staffId:
            staff.staffId,

          imageUploaded:
            Boolean(staff.imageUrl),
        }
      );
    }

    if (!staff.imageUrl) {
      console.warn(
        "[Staff Image Not Confirmed]",
        {
          id: staff.id,

          staffId:
            staff.staffId,

          message:
            "Staff created but image URL was not returned.",
        }
      );
    }

    // Return the created staff even if
    // the image URL is missing.
    // Do not automatically create again.

    return staff;
  }

  /* ======================================
     CREATE STAFF WITHOUT IMAGE
  ====================================== */

  const result =
    await springRequest(
      "/api/staff",
      token,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body:
          JSON.stringify(input),
      }
    );

  const staff =
    readStaffResult(result);

  if (
    process.env.NODE_ENV ===
    "development"
  ) {
    console.log(
      "[Staff Create Result]",
      {
        id: staff.id,

        staffId:
          staff.staffId,

        imageUploaded: false,
      }
    );
  }

  return staff;
}

/* ========================================
   UPDATE STAFF
======================================== */

export async function updateStaff(
  id: number,
  raw: unknown
): Promise<Staff> {
  /* ======================================
     ADMIN VALIDATION
  ====================================== */

  const token =
    await requireStaffAdmin();

  /* ======================================
     DATABASE STAFF ID VALIDATION
  ====================================== */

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

  /* ======================================
     STAFF INPUT VALIDATION
  ====================================== */

  const input =
    validateStaffInput(
      raw,
      false
    );

  /* ======================================
     UPDATE SPRING BOOT STAFF
  ====================================== */

  const result =
    await springRequest(
      `/api/staff/${id}`,

      token,

      {
        method: "PUT",

        headers: {
          "Content-Type":
            "application/json",
        },

        body:
          JSON.stringify(input),
      }
    );

  const staff =
    readStaffResult(result);

  if (
    process.env.NODE_ENV ===
    "development"
  ) {
    console.log(
      "[Staff Update Result]",
      {
        id: staff.id,

        staffId:
          staff.staffId,

        hasImage:
          Boolean(staff.imageUrl),
      }
    );
  }

  return staff;
}

/* ========================================
   DELETE STAFF
======================================== */

export async function deleteStaff(
  id: number
): Promise<void> {
  const token =
    await requireStaffAdmin();

  /* ======================================
     VALIDATE DATABASE ID
  ====================================== */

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

  /* ======================================
     DELETE STAFF IN SPRING BOOT
  ====================================== */

  await springRequest(
    `/api/staff/${id}`,
    token,
    {
      method: "DELETE",
    }
  );

  /* ======================================
     DEVELOPMENT LOG
  ====================================== */

  if (
    process.env.NODE_ENV === "development"
  ) {
    console.log(
      "[Staff Delete Success]",
      {
        id,
      }
    );
  }
}