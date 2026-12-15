import { connection, NextResponse } from "next/server";

import {
  loadReceiptSettings,
  updateReceiptSettings,
} from "@/lib/receipt-settings/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

import type {
  ReceiptSettingInput,
} from "@/lib/receipt-settings/types";

function handleError(error: unknown) {
  if (error instanceof POSApiError) {
    return NextResponse.json(
      {
        message: error.message,
        code: error.code,
      },
      {
        status: error.status,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  }

  console.error("[Receipt Settings Error]", error);

  return NextResponse.json(
    {
      message: "Receipt Settings အသုံးပြု၍ မရပါ။",
      code: "RECEIPT_SETTINGS_ERROR",
    },
    {
      status: 500,
      headers: { "Cache-Control": "private, no-store" },
    }
  );
}

function validateInput(
  data: unknown
): ReceiptSettingInput {

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new POSApiError(
      "အချက်အလက် မှားနေပါသည်။",
      400,
      "INVALID_INPUT"
    );
  }

  const input = data as Record<string, unknown>;

  function readText(
    value: unknown,
    max: number
  ): string {
    if (
      typeof value !== "string" ||
      value.length > max
    ) {
      throw new POSApiError(
        "စာသားအချက်အလက် မှားနေပါသည်။",
        400,
        "INVALID_TEXT"
      );
    }

    return value.trim();
  }

  const shopName = readText(input.shopName, 200);

  if (!shopName) {
    throw new POSApiError(
      "ဆိုင်အမည် ထည့်သွင်းပေးပါ။",
      400,
      "SHOP_NAME_REQUIRED"
    );
  }

  if (
    !Array.isArray(input.ads) ||
    input.ads.length > 20
  ) {
    throw new POSApiError(
      "ကြော်ငြာအချက်အလက် မှားနေပါသည်။",
      400,
      "INVALID_ADS"
    );
  }

  const ads = input.ads.map((ad: unknown) => {
    if (!ad || typeof ad !== "object") {
      throw new POSApiError(
        "ကြော်ငြာအချက်အလက် မှားနေပါသည်။",
        400
      );
    }

    const item = ad as Record<string, unknown>;

    return {
      title: readText(item.title, 200),
      message: readText(item.message, 1000),
      active: item.active !== false,
    };
  });

  return {
    shopName,
    address: readText(input.address, 1000),
    phone: readText(input.phone, 50),
    secondPhone: readText(input.secondPhone, 50),
    footerMessage: readText(
      input.footerMessage,
      1000
    ),
    ads,
  };
}

/* =========================================
   GET
========================================= */

export async function GET() {
  await connection();

  try {
    const settings = await loadReceiptSettings();

    return NextResponse.json(settings, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });

  } catch (error) {
    return handleError(error);
  }
}

/* =========================================
   PUT
========================================= */

export async function PUT(request: Request) {
  try {
    verifyPOSOrigin(request);

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          message: "Invalid JSON request.",
        },
        {
          status: 400,
        }
      );
    }

    const input = validateInput(body);

    const settings =
      await updateReceiptSettings(input);

    return NextResponse.json(settings, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });

  } catch (error) {
    return handleError(error);
  }
}
