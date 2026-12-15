
import { NextResponse } from "next/server";

import {
  getPOSSession,
  springRequest,
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

import {
  validateProductUnit,
} from "@/lib/product-units";

import {
  isPyiUnit,
} from "@/lib/pos/sale-weight";

/* =========================================
   CONFIGURATION
========================================= */

const MAX_IMAGE_SIZE =
  3 * 1024 * 1024;

const MAX_REQUEST_SIZE =
  MAX_IMAGE_SIZE + 65536;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const PRODUCT_TYPES = [
  "FOOD",
  "DRINK",
  "SNACK",
  "OTHER",
];

const MAX_INTEGER_DIGITS = 10;

const MONEY_PRECISION = 2;

const LEGACY_QUANTITY_PRECISION = 2;

const PYI_QUANTITY_PRECISION = 3;

/*
 * Server-side feature flag.
 *
 * Enable only after Spring Boot Product
 * and Inventory APIs support 3 decimals.
 */
const PYI_OPENING_STOCK_ENABLED =
  process.env.PRODUCT_PYI_OPENING_ENABLED
    === "true";

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development";

const noStore = {
  "Cache-Control": "private, no-store",
};

/* =========================================
   TYPES
========================================= */

type QuantityPrecision = 2 | 3;

type ProductMasterResponse = {
  id: number;

  productName: string;

  unit: string;

  categoryCode: string;

  productType: string;

  active: boolean;
};

/* =========================================
   ERROR RESPONSE
========================================= */

function reply(
  message: string,
  status: number,
  code = "INVALID_PRODUCT_REQUEST",
  uncertain = false
) {
  return NextResponse.json(
    {
      ok: false,

      message,

      code,

      uncertain,
    },
    {
      status,

      headers: noStore,
    }
  );
}

/* =========================================
   ID VALIDATION
========================================= */

function validId(value: string): boolean {
  return (
    /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(Number(value))
  );
}

/* =========================================
   DECIMAL VALIDATION

   Never round unsupported quantities.
========================================= */

function validDecimal(
  value: string,
  precision: QuantityPrecision = 2
): boolean {
  if (typeof value !== "string") {
    return false;
  }

  const text = value.trim();

  if (!text || text.length > 24) {
    return false;
  }

  const pattern =
    precision === 3
      ? /^\d+(\.\d{1,3})?$/
      : /^\d+(\.\d{1,2})?$/;

  if (!pattern.test(text)) {
    return false;
  }

  const [whole, fraction = ""] =
    text.split(".");

  if (
    whole.length > MAX_INTEGER_DIGITS
  ) {
    return false;
  }

  const scaled = BigInt(
    whole +
      fraction.padEnd(precision, "0")
  );

  if (
    scaled >
    BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    return false;
  }

  return (
    Number.isFinite(Number(text)) &&
    Number(text) >= 0
  );
}

/* =========================================
   MONEY VALIDATION

   Selling price and discount:
   maximum 2 decimal places.
========================================= */

function validMoney(
  value: string
): boolean {
  return validDecimal(
    value,
    MONEY_PRECISION
  );
}

/* =========================================
   OPENING STOCK PRECISION
========================================= */

function getOpeningStockPrecision(
  unit: string
): QuantityPrecision {
  if (
    PYI_OPENING_STOCK_ENABLED &&
    isPyiUnit(unit)
  ) {
    return PYI_QUANTITY_PRECISION;
  }

  return LEGACY_QUANTITY_PRECISION;
}

/* =========================================
   OPENING STOCK VALIDATION
========================================= */

function validOpeningStock(
  quantity: string,
  unit: string
): boolean {
  return validDecimal(
    quantity,
    getOpeningStockPrecision(unit)
  );
}

/* =========================================
   PRODUCT MASTER RESPONSE VALIDATION
========================================= */

function isProductMasterResponse(
  value: unknown,
  expectedId: number
): value is ProductMasterResponse {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const master =
    value as Record<string, unknown>;

  return (
    master.id === expectedId &&

    typeof master.productName ===
      "string" &&

    typeof master.unit === "string" &&

    validateProductUnit(master.unit) !==
      null &&

    typeof master.categoryCode ===
      "string" &&

    typeof master.productType ===
      "string" &&

    PRODUCT_TYPES.includes(
      master.productType
    ) &&

    typeof master.active === "boolean"
  );
}

/* =========================================
   CREATE PRODUCT API
========================================= */

export async function POST(
  request: Request
) {
  let submitted = false;

  let stage = "VALIDATION";

  const startedAt = Date.now();

  try {
    /* =====================================
       ORIGIN SECURITY
    ===================================== */

    stage = "ORIGIN_VALIDATION";

    verifyPOSOrigin(request);

    /* =====================================
       AUTHENTICATION
    ===================================== */

    stage = "SESSION_VALIDATION";

    const { token } =
      await getPOSSession();

    /* =====================================
       MULTIPART VALIDATION
    ===================================== */

    stage = "REQUEST_VALIDATION";

    const contentType =
      request.headers.get("content-type");

    if (
      !contentType?.startsWith(
        "multipart/form-data"
      )
    ) {
      return reply(
        "Invalid request format.",
        415,
        "INVALID_CONTENT_TYPE"
      );
    }

    const contentLength = Number(
      request.headers.get(
        "content-length"
      ) || 0
    );

    if (
      contentLength > MAX_REQUEST_SIZE
    ) {
      return reply(
        "Upload size too large.",
        413,
        "REQUEST_TOO_LARGE"
      );
    }

    let input: FormData;

    try {
      input = await request.formData();
    } catch {
      return reply(
        "Multipart FormData မမှန်ပါ။",
        400,
        "INVALID_FORM_DATA"
      );
    }

    /* =====================================
       FORM DATA READER
    ===================================== */

    const read = (key: string) => {
      const value = input.get(key);

      return typeof value === "string"
        ? value.trim()
        : "";
    };

    /* =====================================
       PRODUCT FIELDS
    ===================================== */

    const sku = read("sku");

    const productName =
      read("product_name");

    const productPrice =
      read("product_price");

    const quantity =
      read("product_quantity_amount") ||
      "0";

    const discount =
      read("product_discount") || "0";

    const category =
      read("category") || "OTHER";

    const barcode = read("barcode");

    const note = read("note");

    const unit = validateProductUnit(
      read("unit")
    );

    const masterId =
      read("productMasterId");

    const rawMaster =
      input.get("productMasterId");

    /* =====================================
       MASTER ID VALIDATION
    ===================================== */

    if (
      rawMaster !== null &&
      (
        typeof rawMaster !== "string" ||
        !validId(masterId)
      )
    ) {
      return reply(
        "Product Master ID မမှန်ပါ။",
        400,
        "INVALID_PRODUCT_MASTER_ID"
      );
    }

    /* =====================================
       BASIC PRODUCT VALIDATION
    ===================================== */

    if (
      !sku ||
      sku.length > 64
    ) {
      return reply(
        "SKU / Product Code ကို စစ်ဆေးပါ။",
        400,
        "INVALID_PRODUCT_SKU"
      );
    }

    if (
      !productName ||
      productName.length > 255
    ) {
      return reply(
        "ကုန်ပစ္စည်းအမည် ထည့်ပေးပါ။",
        400,
        "INVALID_PRODUCT_NAME"
      );
    }

    if (!unit) {
      return reply(
        "ယူနစ်ရွေးချယ်ပါ။ စာလုံး ၃၀ ထက်မကျော်ရပါ။",
        400,
        "INVALID_PRODUCT_UNIT"
      );
    }

    /* =====================================
       MONEY VALIDATION

       Always 2 decimal places.
    ===================================== */

    if (!validMoney(productPrice)) {
      return reply(
        "ရောင်းဈေး မှားနေပါသည်။ ဒသမနှစ်နေရာအထိသာ ထည့်နိုင်ပါသည်။",
        400,
        "INVALID_PRODUCT_PRICE"
      );
    }

    if (!validMoney(discount)) {
      return reply(
        "လျှော့ဈေး မှားနေပါသည်။",
        400,
        "INVALID_PRODUCT_DISCOUNT"
      );
    }

    if (
      barcode.length > 64 ||
      category.length > 64
    ) {
      return reply(
        "Barcode သို့မဟုတ် Category ရှည်လွန်းပါသည်။",
        400,
        "INVALID_PRODUCT_FIELDS"
      );
    }

    /* =====================================
       IMAGE VALIDATION
    ===================================== */

    stage = "IMAGE_VALIDATION";

    const image = input.get("image");

    if (
      image !== null &&
      !(image instanceof File)
    ) {
      return reply(
        "Image file မမှန်ပါ။",
        400,
        "INVALID_IMAGE"
      );
    }

    if (
      image instanceof File &&
      image.size > 0
    ) {
      if (
        !IMAGE_TYPES.includes(image.type)
      ) {
        return reply(
          "JPG, PNG သို့မဟုတ် WEBP ပုံသာ အသုံးပြုပါ။",
          400,
          "INVALID_IMAGE_TYPE"
        );
      }

      if (
        image.size > MAX_IMAGE_SIZE
      ) {
        return reply(
          "Image size 3MB ထက်မကျော်ရပါ။",
          400,
          "IMAGE_TOO_LARGE"
        );
      }
    }

    /* =====================================
       PRODUCT MASTER LOOKUP

       Master is the authoritative source
       for name, unit, category and type.
    ===================================== */

    let selectedMaster:
      ProductMasterResponse | null = null;

    if (masterId) {
      stage = "MASTER_LOOKUP";

      const master: unknown =
        await springRequest(
          `/api/product-masters/${masterId}`,
          token,
          {
            method: "GET",
          }
        );

      if (
        !isProductMasterResponse(
          master,
          Number(masterId)
        )
      ) {
        return reply(
          "Product Master DTO ကို စစ်ဆေးပါ။",
          502,
          "INVALID_MASTER_RESPONSE"
        );
      }

      if (!master.active) {
        return reply(
          "Product Master ကို အသုံးပြု၍ မရပါ။",
          409,
          "PRODUCT_MASTER_INACTIVE"
        );
      }

      if (
        master.productName !== productName ||

        master.unit !== unit ||

        master.categoryCode !== category ||

        master.productType !==
          read("product_type")
      ) {
        return reply(
          "Master အချက်အလက် ပြောင်းလဲထားပါသည်။ Master ကို ပြန်ရွေးပါ။",
          409,
          "PRODUCT_MASTER_FIELD_MISMATCH"
        );
      }

      selectedMaster = master;
    }

    /* =====================================
       EFFECTIVE PRODUCT DATA
    ===================================== */

    const effectiveName =
      selectedMaster?.productName ??
      productName;

    const effectiveUnit =
      selectedMaster?.unit ?? unit;

    const effectiveCategory =
      selectedMaster?.categoryCode ??
      category;

    /* =====================================
       OPENING STOCK VALIDATION

       Validate using the authoritative
       Product Master unit if selected.
    ===================================== */

    stage = "OPENING_STOCK_VALIDATION";

    const quantityPrecision =
      getOpeningStockPrecision(
        effectiveUnit
      );

    if (
      !validOpeningStock(
        quantity,
        effectiveUnit
      )
    ) {
      const requiresPyiPrecision =
        isPyiUnit(effectiveUnit) &&
        !PYI_OPENING_STOCK_ENABLED &&
        validDecimal(quantity, 3);

      if (requiresPyiPrecision) {
        return reply(
          "ပြည်ယူနစ် ဒသမသုံးနေရာ အဖွင့်လက်ကျန်အတွက် Spring Boot API Support ကို အရင်ဖွင့်ပေးပါ။",
          400,
          "PYI_OPENING_STOCK_NOT_ENABLED"
        );
      }

      return reply(
        `အဖွင့်လက်ကျန် မှားနေပါသည်။ ${effectiveUnit} ယူနစ်အတွက် ဒသမ ${quantityPrecision} နေရာအထိသာ ထည့်နိုင်ပါသည်။`,
        400,
        "INVALID_OPENING_STOCK"
      );
    }

    /* =====================================
       SPRING BOOT FORM DATA
    ===================================== */

    const body = new FormData();

    body.set("sku", sku);

    body.set(
      "product_name",
      effectiveName
    );

    body.set(
      "product_price",
      productPrice
    );

    // Preserve the exact validated value.
    // Do not use toFixed(2) or rounding.
    body.set(
      "product_quantity_amount",
      quantity
    );

    body.set(
      "product_discount",
      discount
    );

    body.set(
      "unit",
      effectiveUnit
    );

    body.set(
      "category",
      effectiveCategory
    );

    body.set(
      "businessType",
      "SUPERMARKET"
    );

    if (barcode) {
      body.set("barcode", barcode);
    }

    if (note) {
      body.set("note", note);
    }

    /* =====================================
       PRODUCT MASTER RELATIONSHIP
    ===================================== */

    if (selectedMaster) {
      body.set(
        "productMasterId",
        String(selectedMaster.id)
      );

      body.set(
        "product_type",
        selectedMaster.productType
      );
    }

    /* =====================================
       PRODUCT IMAGE

       If no new image is uploaded,
       Spring Boot inherits the Master image.
    ===================================== */

    if (
      image instanceof File &&
      image.size > 0
    ) {
      body.set(
        "image",
        image,
        image.name
      );
    }

    /*
     * Never forward arbitrary:
     *
     * - image_path
     * - shopId
     * - quantityPolicy
     * - fractionalPyiEnabled
     *
     * Authorization and shop ownership
     * must be enforced by Spring Boot.
     */

    /* =====================================
       DEVELOPMENT LOG
    ===================================== */

    if (IS_DEVELOPMENT) {
      console.log(
        "[Product Create Request]",
        {
          sku,

          productName:
            effectiveName,

          unit:
            effectiveUnit,

          category:
            effectiveCategory,

          openingStock:
            quantity,

          quantityPrecision,

          productPrice,

          discount,

          productMasterId:
            selectedMaster?.id ?? null,

          pyiOpeningEnabled:
            PYI_OPENING_STOCK_ENABLED,

          hasImage:
            image instanceof File &&
            image.size > 0,
        }
      );
    }

    /* =====================================
       CREATE PRODUCT IN SPRING BOOT
    ===================================== */

    stage = "SPRING_PRODUCT_CREATE";

    submitted = true;

    const product: unknown =
      await springRequest(
        "/api/products",
        token,
        {
          method: "POST",

          body,
        }
      );

    /* =====================================
       PRODUCT RESPONSE VALIDATION
    ===================================== */

    stage = "PRODUCT_RESPONSE_VALIDATION";

    if (
      !product ||
      typeof product !== "object" ||
      Array.isArray(product) ||
      !("id" in product) ||
      typeof product.id !== "number" ||
      !Number.isSafeInteger(product.id) ||
      product.id <= 0
    ) {
      return reply(
        "Product သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ SKU ဖြင့် စစ်ဆေးပါ။ ထပ်မသိမ်းပါနှင့်။",
        502,
        "INVALID_PRODUCT_RESPONSE",
        true
      );
    }

    /* =====================================
       MASTER LINK CONFIRMATION
    ===================================== */

    if (
      selectedMaster &&
      (
        !("productMasterId" in product) ||

        product.productMasterId !==
          selectedMaster.id
      )
    ) {
      return reply(
        "Product သိမ်းပြီးဖြစ်နိုင်သော်လည်း Master ချိတ်ဆက်မှု အတည်မပြုနိုင်ပါ။ SKU ဖြင့် စစ်ဆေးပြီးမှ ဆက်လုပ်ပါ။",
        502,
        "MASTER_LINK_UNCONFIRMED",
        true
      );
    }

    /* =====================================
       OPENING STOCK CONFIRMATION
    ===================================== */

    if (
      quantityPrecision === 3 &&
      Number(quantity) > 0
    ) {
      const result =
        product as Record<string, unknown>;

      const savedStock =
        result.remainingStock ??
        result.product_quantity_amount;

      const validSavedStock =
        typeof savedStock === "number" ||
        typeof savedStock === "string";

      if (
        !validSavedStock ||
        !validDecimal(
          String(savedStock),
          quantityPrecision
        ) ||
        Number(savedStock) !==
          Number(quantity)
      ) {
        return reply(
          "Product သိမ်းပြီးဖြစ်နိုင်သော်လည်း အဖွင့်လက်ကျန် မကိုက်ညီပါ။ SKU ဖြင့် Product List ကို စစ်ဆေးပါ။ ထပ်မသိမ်းပါနှင့်။",
          502,
          "OPENING_STOCK_UNCONFIRMED",
          true
        );
      }
    }

    /* =====================================
       SUCCESS LOG
    ===================================== */

    if (IS_DEVELOPMENT) {
      console.log(
        "[Product Create Success]",
        {
          productId: product.id,

          sku,

          unit: effectiveUnit,

          openingStock: quantity,

          productMasterId:
            selectedMaster?.id ?? null,

          duration:
            Date.now() - startedAt,
        }
      );
    }

    /* =====================================
       SUCCESS RESPONSE

       Preserve existing response wrapper.
    ===================================== */

    return NextResponse.json(
      {
        ok: true,

        message:
          "ကုန်ပစ္စည်း သိမ်းဆည်းပြီးပါပြီ။",

        product,
      },
      {
        status: 201,

        headers: noStore,
      }
    );

  } catch (error) {
    /* =====================================
       ERROR HANDLING
    ===================================== */

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code ??
          "PRODUCT_CREATE_FAILED"
        : "PRODUCT_CREATE_FAILED";

    /*
     * Once submitted, preserve the existing
     * uncertain-response handling.
     */

    const uncertain =
      submitted &&
      ![
        400,
        401,
        403,
        404,
        405,
        409,
        413,
        415,
        422,
      ].includes(status);

    console.error(
      "[Product Create API]",
      {
        stage,

        status,

        code,

        uncertain,

        duration:
          Date.now() - startedAt,

        ...(IS_DEVELOPMENT
          ? {
              details:
                error instanceof POSApiError
                  ? error.details
                  : undefined,
            }
          : {}),
      }
    );

    const message =
      error instanceof POSApiError
        ? error.message
        : "Product သိမ်းဆည်းမှု မအောင်မြင်ပါ။";

    return reply(
      uncertain
        ? `${message} SKU ဖြင့် Product List ကို စစ်ဆေးပြီးမှ ပြန်ကြိုးစားပါ။`
        : message,

      status,

      code,

      uncertain
    );
  }
}
