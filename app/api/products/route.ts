
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

import { getShopAuth } from "@/lib/auth";
import {
  readSpringAccess,
  springAccessCookie,
} from "@/lib/spring-access";
import { validateProductUnit } from "@/lib/product-units";

const MAX_IMAGE_SIZE = 3 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function reply(message: string, status: number) {
  return NextResponse.json(
    { message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

function validDecimal(
  value: string,
  integerDigits = 10
) {
  return (
    /^\d+(\.\d{1,2})?$/.test(value) &&
    value.split(".")[0].length <= integerDigits &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

export async function POST(request: Request) {
  try {
    const origin = process.env.SHOP_APP_ORIGIN;
    const apiBase = process.env.SPRING_API_BASE_URL;

    if (!origin || !apiBase) {
      return reply(
        "Spring API configuration မပြည့်စုံပါ။",
        503
      );
    }

    // Origin protection
    if (
      request.headers.get("origin") !==
      new URL(origin).origin
    ) {
      return reply("Invalid request origin.", 403);
    }

    // Better Auth session
    const session = await getShopAuth().api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return reply("အကောင့်ပြန်ဝင်ပေးပါ။", 401);
    }

    // Spring Access Token
    const cookieStore = await cookies();

    const accessValue =
      cookieStore.get(springAccessCookie)?.value;

    const token =
      accessValue &&
      readSpringAccess(
        accessValue,
        session.session.id
      );

    if (!token) {
      return reply(
        "Session သက်တမ်းကုန်ဆုံးပါပြီ။",
        401
      );
    }

    // Multipart validation
    if (
      !request.headers
        .get("content-type")
        ?.startsWith("multipart/form-data")
    ) {
      return reply("Invalid request format.", 415);
    }

    const input = await request.formData();

    function read(key: string) {
      const value = input.get(key);

      return typeof value === "string"
        ? value.trim()
        : "";
    }

    const sku = read("sku");
    const productName = read("product_name");
    const productPrice = read("product_price");

    const quantity =
      read("product_quantity_amount") || "0";

    const discount =
      read("product_discount") || "0";

    const category = read("category") || "OTHER";
    const barcode = read("barcode");
    const note = read("note");

    const unit = validateProductUnit(
      read("unit")
    );

    // Required fields
    if (!sku || sku.length > 64) {
      return reply(
        "SKU / Product Code ကို စစ်ဆေးပါ။",
        400
      );
    }

    if (!productName || productName.length > 255) {
      return reply(
        "ကုန်ပစ္စည်းအမည် ထည့်ပေးပါ။",
        400
      );
    }

    if (!unit) {
      return reply(
        "ယူနစ်ရွေးချယ်ပါ။ စာလုံး ၃၀ ထက်မကျော်ရပါ။",
        400
      );
    }

    if (!validDecimal(productPrice)) {
      return reply(
        "ရောင်းဈေး မှားနေပါသည်။",
        400
      );
    }

    if (!validDecimal(quantity)) {
      return reply(
        "အဖွင့်လက်ကျန် မှားနေပါသည်။",
        400
      );
    }

    if (!validDecimal(discount)) {
      return reply(
        "လျှော့ဈေး မှားနေပါသည်။",
        400
      );
    }

    if (barcode.length > 64 || category.length > 64) {
      return reply(
        "Barcode သို့မဟုတ် Category ရှည်လွန်းပါသည်။",
        400
      );
    }

    // Spring Boot multipart body
    const body = new FormData();

    body.set("sku", sku);
    body.set("product_name", productName);
    body.set("product_price", productPrice);

    body.set(
      "product_quantity_amount",
      quantity
    );

    body.set(
      "product_discount",
      discount
    );

    body.set("unit", unit);
    body.set("category", category);

    body.set("businessType", "SUPERMARKET");

    if (barcode) {
      body.set("barcode", barcode);
    }

    if (note) {
      body.set("note", note);
    }

    // Image
    const image = input.get("image");

    if (image instanceof File && image.size > 0) {
      if (!ALLOWED_IMAGE_TYPES.includes(image.type)) {
        return reply(
          "JPG, PNG သို့မဟုတ် WEBP ပုံသာ အသုံးပြုပါ။",
          400
        );
      }

      if (image.size > MAX_IMAGE_SIZE) {
        return reply(
          "Image size 3MB ထက်မကျော်ရပါ။",
          400
        );
      }

      body.set("image", image, image.name);
    }

    // Spring API request
    const response = await fetch(
      new URL("/api/products", apiBase),
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },

        body,
        cache: "no-store",
        redirect: "error",

        signal: AbortSignal.timeout(20000),
      }
    );

    const data = await response
      .json()
      .catch(() => null);

    // Error response
    if (!response.ok) {
      const backendMessage =
        typeof data?.detail === "string"
          ? data.detail
          : typeof data?.message === "string"
            ? data.message
            : "";

      if (response.status === 401) {
        return reply(
          "Session သက်တမ်းကုန်ဆုံးပါပြီ။ ပြန်ဝင်ပေးပါ။",
          401
        );
      }

      if (response.status === 403) {
        return reply(
          backendMessage ||
            "ကုန်ပစ္စည်းထည့်ရန် ခွင့်ပြုချက်မရှိပါ။",
          403
        );
      }

      return reply(
        backendMessage ||
          `Spring API Error: ${response.status}`,
        response.status
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "ကုန်ပစ္စည်း သိမ်းဆည်းပြီးပါပြီ။",
        product: data,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Create product API error:", error);

    return reply(
      "သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ Product List ကို စစ်ဆေးပြီးမှ ပြန်ကြိုးစားပါ။",
      500
    );
  }
}
