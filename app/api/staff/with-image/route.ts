import { NextResponse } from "next/server";

import {
  createStaff,
} from "@/lib/staff/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

/* ========================================
   CONFIGURATION
======================================== */

const MAX_IMAGE_SIZE =
  2 * 1024 * 1024;

const MAX_JSON_SIZE =
  64 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development";

/* ========================================
   RESPONSE HEADERS
======================================== */

const headers = {
  "Cache-Control": "private, no-store",
  Pragma: "no-cache",
};

/* ========================================
   JSON RESPONSE
======================================== */

function jsonResponse(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(
    data,
    {
      status,
      headers,
    }
  );
}

/* ========================================
   IMAGE VALIDATION
======================================== */

function validateImage(
  file: File
) {
  /* ======================================
     FILE TYPE
  ====================================== */

  if (
    !ALLOWED_IMAGE_TYPES.includes(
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
     FILE SIZE
  ====================================== */

  if (
    file.size <= 0 ||
    file.size > MAX_IMAGE_SIZE
  ) {
    throw new POSApiError(
      "Staff Image File Size သည် 2 MB ထက် မကျော်ရပါ။",
      400,
      "INVALID_STAFF_IMAGE_SIZE"
    );
  }
}

/* ========================================
   CREATE STAFF WITH IMAGE

   POST /api/staff/with-image

   Multipart Parts:
   data: Staff JSON
   file: Staff Image (Optional)
======================================== */

export async function POST(
  request: Request
) {
  const startedAt = Date.now();

  let stage = "ORIGIN_VALIDATION";

  let imageRequested = false;

  let submitted = false;

  try {
    /* ====================================
       ORIGIN VALIDATION
    ==================================== */

    verifyPOSOrigin(request);

    /* ====================================
       CONTENT TYPE VALIDATION
    ==================================== */

    stage = "CONTENT_TYPE_VALIDATION";

    const contentType =
      request.headers.get("content-type");

    if (
      !contentType
        ?.toLowerCase()
        .startsWith("multipart/form-data;")
    ) {
      throw new POSApiError(
        "Multipart FormData ဖြင့် ပေးပို့ရန် လိုအပ်ပါသည်။",
        415,
        "INVALID_CONTENT_TYPE"
      );
    }

    /* ====================================
       READ MULTIPART FORM DATA
    ==================================== */

    stage = "FORM_DATA_VALIDATION";

    const fd = await request
      .formData()
      .catch(() => {
        throw new POSApiError(
          "FormData ဖတ်၍ မရပါ။",
          400,
          "INVALID_FORM_DATA"
        );
      });

    const dataParts =
      fd.getAll("data");

    const fileParts =
      fd.getAll("file");

    /* ====================================
       DUPLICATE PART VALIDATION
    ==================================== */

    if (
      dataParts.length !== 1 ||
      fileParts.length > 1
    ) {
      throw new POSApiError(
        "Staff FormData အချက်အလက် မမှန်ပါ။",
        400,
        "INVALID_MULTIPART_PARTS"
      );
    }

    const dataPart =
      fd.get("data");

    const filePart =
      fd.get("file");

    /* ====================================
       READ STAFF JSON
    ==================================== */

    stage = "STAFF_JSON_VALIDATION";

    let raw: string;

    if (
      typeof dataPart === "string"
    ) {
      raw = dataPart;

    } else if (
      dataPart instanceof Blob
    ) {
      if (
        dataPart.size > MAX_JSON_SIZE
      ) {
        throw new POSApiError(
          "Staff Data Size ကျော်လွန်နေပါသည်။",
          413,
          "STAFF_DATA_TOO_LARGE"
        );
      }

      raw = await dataPart.text();

    } else {
      throw new POSApiError(
        "Staff Data မတွေ့ပါ။",
        400,
        "STAFF_DATA_REQUIRED"
      );
    }

    /* ====================================
       JSON SIZE VALIDATION
    ==================================== */

    if (
      Buffer.byteLength(
        raw,
        "utf8"
      ) > MAX_JSON_SIZE
    ) {
      throw new POSApiError(
        "Staff Data Size ကျော်လွန်နေပါသည်။",
        413,
        "STAFF_DATA_TOO_LARGE"
      );
    }

    if (!raw.trim()) {
      throw new POSApiError(
        "Staff Data မရှိပါ။",
        400,
        "STAFF_DATA_REQUIRED"
      );
    }

    /* ====================================
       PARSE STAFF DATA
    ==================================== */

    let input: unknown;

    try {
      input = JSON.parse(raw);
    } catch {
      throw new POSApiError(
        "Staff JSON Data မမှန်ပါ။",
        400,
        "INVALID_STAFF_JSON"
      );
    }

    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input)
    ) {
      throw new POSApiError(
        "Staff Data Format မမှန်ပါ။",
        400,
        "INVALID_STAFF_INPUT"
      );
    }

    /* ====================================
       STAFF IMAGE VALIDATION
    ==================================== */

    stage = "STAFF_IMAGE_VALIDATION";

    if (
      filePart !== null &&
      !(filePart instanceof File)
    ) {
      throw new POSApiError(
        "Staff Photo Format မမှန်ပါ။",
        400,
        "INVALID_STAFF_IMAGE"
      );
    }

    const file =
      filePart instanceof File
        ? filePart
        : undefined;

    imageRequested =
      Boolean(file);

    if (file) {
      validateImage(file);
    }

    /* ====================================
       DEVELOPMENT LOG

       Never log password, token,
       or entire staff request body.
    ==================================== */

    if (IS_DEVELOPMENT) {
      console.log(
        "[Create Staff Request]",
        {
          imageRequested,

          imageType:
            file?.type ?? null,

          imageSize:
            file?.size ?? 0,
        }
      );
    }

    /* ====================================
       CREATE STAFF

       lib/staff/server.ts handles:

       - Owner / Admin Permission
       - Staff Input Validation
       - Image Signature Validation
       - Multipart Spring Request
       - Image URL Resolution
    ==================================== */

    stage = "STAFF_CREATE";

    submitted = true;

    const staff = await createStaff(
      input,
      file
    );

    /* ====================================
       VERIFY IMAGE RESPONSE
    ==================================== */

    stage = "STAFF_RESPONSE_VALIDATION";

    const imageUploaded =
      typeof staff.imageUrl === "string" &&
      staff.imageUrl.trim().length > 0;

    const warning =
      imageRequested && !imageUploaded
        ? "ဝန်ထမ်းအချက်အလက် သိမ်းပြီးပါပြီ။ သို့သော် ဓာတ်ပုံသိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ Staff List ကို စစ်ဆေးပေးပါ။"
        : null;

    /* ====================================
       SUCCESS LOG
    ==================================== */

    if (IS_DEVELOPMENT) {
      console.log(
        "[Staff Create Success]",
        {
          id: staff.id,

          staffId:
            staff.staffId,

          imageRequested,

          imageUploaded,

          imageSize:
            file?.size ?? 0,

          duration:
            Date.now() - startedAt,
        }
      );
    }

    /* ====================================
       IMAGE WARNING LOG
    ==================================== */

    if (warning) {
      console.warn(
        "[Staff Image Not Confirmed]",
        {
          id: staff.id,

          staffId:
            staff.staffId,
        }
      );
    }

    /* ====================================
       SUCCESS RESPONSE

       Staff creation is successful
       even if image URL is missing.

       Do not create the same staff again.
    ==================================== */

    return jsonResponse(
      {
        ok: true,

        status: 201,

        code:
          imageRequested &&
          !imageUploaded
            ? "STAFF_CREATED_IMAGE_NOT_CONFIRMED"
            : "STAFF_CREATED",

        message:
          warning ||
          "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်းပြီးပါပြီ။",

        staff,

        imageRequested,

        imageUploaded,

        warning,

        uncertain: false,
      },
      201
    );

  } catch (error) {

    /* ====================================
       KNOWN API ERROR
    ==================================== */

    if (error instanceof POSApiError) {
      const code =
        error.code ||
        "STAFF_CREATE_ERROR";

      const uncertain =
        submitted &&
        error.status >= 500;

      console.error(
        "[Staff Create API Error]",
        {
          stage,

          status:
            error.status,

          code,

          imageRequested,

          uncertain,

          duration:
            Date.now() - startedAt,
        }
      );

      return jsonResponse(
        {
          ok: false,

          status:
            error.status,

          code,

          stage,

          message:
            error.status >= 500 &&
            !IS_DEVELOPMENT
              ? "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။"
              : error.message,

          imageRequested,

          uncertain,

          ...(IS_DEVELOPMENT
            ? {
                details:
                  error.details,
              }
            : {}),
        },
        error.status
      );
    }

    /* ====================================
       UNKNOWN ERROR
    ==================================== */

    console.error(
      "[Unknown Staff Create Error]",
      {
        stage,

        imageRequested,

        error:
          error instanceof Error
            ? error.name
            : "Unknown Error",

        duration:
          Date.now() - startedAt,
      }
    );

    return jsonResponse(
      {
        ok: false,

        status: 500,

        code:
          "STAFF_CREATE_ERROR",

        stage,

        message: submitted
          ? "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ ထပ်မသိမ်းမီ Staff List ကို စစ်ဆေးပေးပါ။"
          : "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်း၍ မရပါ။",

        imageRequested,

        uncertain: submitted,
      },
      500
    );
  }
}