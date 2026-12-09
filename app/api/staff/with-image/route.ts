import { NextResponse } from "next/server";

import { createStaff } from "@/lib/staff/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

const headers = {
  "Cache-Control": "private, no-store",
};

export async function POST(request: Request) {
  try {
    verifyPOSOrigin(request);

    const fd = await request.formData();

    const dataPart = fd.get("data");
    const filePart = fd.get("file");

    let raw: string;

    if (typeof dataPart === "string") {
      raw = dataPart;
    } else if (dataPart instanceof Blob) {
      raw = await dataPart.text();
    } else {
      throw new POSApiError(
        "Staff Data မတွေ့ပါ။",
        400,
        "STAFF_DATA_REQUIRED"
      );
    }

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

    const staff = await createStaff(
      input,
      file
    );

    return NextResponse.json(
      { staff },
      {
        status: 201,
        headers,
      }
    );
  } catch (error) {
    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          message: error.message,
          code: error.code,
        },
        {
          status: error.status,
          headers,
        }
      );
    }

    return NextResponse.json(
      {
        message:
          "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်း၍ မရပါ။",
        code: "STAFF_CREATE_ERROR",
      },
      {
        status: 500,
        headers,
      }
    );
  }
}