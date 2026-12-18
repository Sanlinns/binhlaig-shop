// import { NextResponse } from "next/server";

// import { requirePOSStaffSession } from "@/lib/pos/staff-session";

// import {
//   getPOSSession,
//   loadPOSProducts,
//   springRequest,
//   verifyPOSOrigin,
//   POSApiError,
// } from "@/lib/pos/server";

// import {
//   moneyToMinor,
//   moneyFromMinor,
//   getQuantityPolicy,
//   type CheckoutRequest,
// } from "@/lib/pos/types";

// import {
//   validStockQuantity,
//   isVissUnit,
//   MIN_KYATTHA,
//   KYATTHA_PER_VISS,
//   QUANTITY_SCALE,
//   isPyiUnit,
//   toQuantityMinor,
//   fromQuantityMinor,
//   toRiceCups,
//   toKyattha,
//   validateSaleSelection,
//   toMoneyMinor,
// } from "@/lib/pos/sale-weight";

// /* =========================================
//    CONFIGURATION
// ========================================= */

// const MAX_ITEMS = 100;
// const MAX_QUANTITY = 2147483647;
// // Enable only after Spring Boot enforces the new override contract.
// const CUSTOM_PRICE_ENABLED = process.env.POS_CUSTOM_PRICE_ENABLED === "true";
// // NUMERIC(15,2) monetary columns.
// const MAX_MONEY_MINOR = 999_999_999_999_999;

// function validMoney(value: unknown, allowZero = false): value is number {
//   if (typeof value !== "number" || !Number.isFinite(value)) return false;
//   const minor = moneyToMinor(value);
//   return Number.isSafeInteger(minor) && minor <= MAX_MONEY_MINOR &&
//     (allowZero ? minor >= 0 : minor > 0) && value >= 0 &&
//     value === moneyFromMinor(minor);
// }

// const IS_DEVELOPMENT =
//   process.env.NODE_ENV === "development";

// /* =========================================
//    QUANTITY HELPERS
// ========================================= */

// // Quantity helpers are shared with the POS dialog and cart.
// // Money remains scale 100; inventory quantities use scale 1000.
// const MIN_VISS_MINOR = MIN_KYATTHA * (QUANTITY_SCALE / KYATTHA_PER_VISS);

// /* =========================================
//    JSON RESPONSE
// ========================================= */

// function jsonResponse(
//   data: Record<string, unknown>,
//   status = 200
// ) {
//   return NextResponse.json(data, {
//     status,

//     headers: {
//       "Cache-Control": "no-store",
//     },
//   });
// }

// /* =========================================
//    CHECKOUT API
// ========================================= */

// export async function POST(request: Request) {
//   const startedAt = Date.now();

//   let requestId: string | null = null;

//   let stage = "REQUEST_VALIDATION";

//   // Track whether checkout may have reached Spring.
//   let submittedToSpring = false;

//   try {

//     /* =====================================
//        ORIGIN VALIDATION
//     ===================================== */

//     verifyPOSOrigin(request);

//     /* =====================================
//        SESSION VALIDATION
//     ===================================== */

//     stage = "SESSION_VALIDATION";

//     const { token } = await getPOSSession();

//     /* =====================================
//        STAFF SESSION VALIDATION
//        Owner login alone cannot authorize POS checkout.
//     ===================================== */

//     stage = "STAFF_SESSION_VALIDATION";

//     const staffSession = await requirePOSStaffSession();
//     const staff = staffSession.staff;

//     // This client header is only a consistency check, not authentication.
//     // The authoritative identity comes from the server-side staff session.
//     const expectedStaffId = request.headers.get("X-POS-Staff-ID");

//     if (expectedStaffId !== String(staff.id)) {
//       throw new POSApiError(
//         "POS Staff ပြောင်းလဲသွားပါသည်။ Staff ID ပြန်ထည့်ပေးပါ။",
//         409,
//         "POS_STAFF_CHANGED"
//       );
//     }

//     /* =====================================
//        READ REQUEST
//     ===================================== */

//     stage = "REQUEST_VALIDATION";

//     const body: CheckoutRequest | null =
//       await request.json().catch(() => null);

//     if (
//       !body ||
//       typeof body.requestId !== "string" ||
//       !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
//         body.requestId
//       )
//     ) {
//       throw new POSApiError(
//         "Invalid request ID.",
//         400,
//         "INVALID_REQUEST_ID"
//       );
//     }

//     requestId = body.requestId;

//     /* =====================================
//        CART VALIDATION
//     ===================================== */

//     stage = "CART_VALIDATION";

//     if (
//       !Array.isArray(body.items) ||
//       body.items.length === 0 ||
//       body.items.length > MAX_ITEMS
//     ) {
//       throw new POSApiError(
//         "Cart အချက်အလက် မှားနေပါသည်။",
//         400,
//         "INVALID_CART"
//       );
//     }

//     /* =====================================
//        PAYMENT METHOD VALIDATION
//     ===================================== */

//     stage = "PAYMENT_METHOD_VALIDATION";

//     if (
//       !["CASH", "MOBILE_PAY"].includes(
//         body.paymentMethod
//       )
//     ) {
//       throw new POSApiError(
//         "Payment method မှားနေပါသည်။",
//         400,
//         "INVALID_PAYMENT_METHOD"
//       );
//     }

//     /* =====================================
//        DECIMAL QUANTITY VALIDATION

//        1 Viss = 100 Kyattha
//        5 Kyattha = 0.05 Viss
//        25 Kyattha = 0.25 Viss
//     ===================================== */

//     stage = "QUANTITY_VALIDATION";

//     const quantities =
//       new Map<number, number>();

//     for (const item of body.items) {
//       if (
//         !item ||
//         !Number.isSafeInteger(item.productId) ||
//         item.productId <= 0 ||
//         typeof item.qty !== "number" ||
//         !validStockQuantity(item.qty, 3)
//       ) {
//         throw new POSApiError(
//           "ကုန်ပစ္စည်းအရေအတွက် မှားနေပါသည်။",
//           400,
//           "INVALID_PRODUCT_QUANTITY"
//         );
//       }

//       const itemQuantityMinor =
//         toQuantityMinor(item.qty);

//       if (!Number.isSafeInteger(itemQuantityMinor) || itemQuantityMinor <= 0) {
//         throw new POSApiError("Invalid quantity.", 400, "INVALID_PRODUCT_QUANTITY");
//       }

//       /* Aggregate quantities only; never merge receipt lines. */

//       const quantityMinor =
//         (quantities.get(item.productId) || 0) +
//         itemQuantityMinor;

//       if (
//         !Number.isSafeInteger(quantityMinor) ||
//         quantityMinor >
//           MAX_QUANTITY * QUANTITY_SCALE
//       ) {
//         throw new POSApiError(
//           "Quantity limit exceeded.",
//           400,
//           "QUANTITY_LIMIT_EXCEEDED"
//         );
//       }

//       quantities.set(
//         item.productId,
//         quantityMinor
//       );
//     }

//     /* =====================================
//        LOAD AUTHORITATIVE PRODUCT DATA
//     ===================================== */

//     stage = "LOAD_PRODUCTS";

//     const products =
//       await loadPOSProducts(token);

//     const productMap = new Map(
//       products.map((product) => [
//         product.id,
//         product,
//       ])
//     );

//     /* =====================================
//        CALCULATE RECEIPT ITEMS
//     ===================================== */

//     stage = "PRODUCT_PRICE_VALIDATION";

//     let subtotalMinor = 0;

//     const items = body.items.map((item) => {
//       const productId = item.productId;
//       const quantityMinor = toQuantityMinor(item.qty);

//       const product =
//         productMap.get(productId);

//       /* Product availability */

//       if (!product || !product.available) {
//         throw new POSApiError(
//           "ရောင်းချခွင့်မရှိသော ပစ္စည်းပါဝင်နေပါသည်။",
//           409,
//           "PRODUCT_UNAVAILABLE",
//           { productId }
//         );
//       }

//       const qty =
//         fromQuantityMinor(quantityMinor);

//       const isViss =
//         isVissUnit(product.unit || "");

//       /* ===================================
//          UNIT VALIDATION
//       =================================== */

//       const isPyi = isPyiUnit(product.unit);
//       // Only server-loaded product metadata may enable fractional sales.
//       // Never trust a conversion or feature flag supplied in the browser body.
//       const policy = getQuantityPolicy(product);
//       const fractionalPyi = isPyi &&
//         process.env.POS_PYI_CHECKOUT_ENABLED === "true" &&
//         policy.fractionalPyiEnabled === true;
//       const effectivePolicy = {
//         fractionalPyiEnabled: fractionalPyi,
//         cupsPerPyi: fractionalPyi ? policy.cupsPerPyi : undefined,
//       };

//       if (isViss && quantityMinor < MIN_VISS_MINOR) {
//         throw new POSApiError(
//           `${product.name} ကို အနည်းဆုံး ${MIN_KYATTHA} ကျပ်သား ရောင်းချရပါမည်။`,
//           400, "MINIMUM_WEIGHT_REQUIRED", { productId, quantity: qty, minimumKyattha: MIN_KYATTHA }
//         );
//       }
//       if (isViss && !validStockQuantity(qty, 2)) {
//         throw new POSApiError("ပိဿာ အရေအတွက် ဒသမနှစ်နေရာထက် မကျော်ရပါ။", 400, "INVALID_UNIT_QUANTITY", { productId });
//       }
//       if (isPyi && !fractionalPyi && (!Number.isSafeInteger(qty) || item.saleUnit === "cup")) {
//         throw new POSApiError("ပြည်ယူနစ် ဒသမအရောင်းကို Backend မှ အတည်မပြုရသေးပါ။", 503, "PYI_CHECKOUT_NOT_CONFIGURED", { productId });
//       }
//       if (!isViss && !fractionalPyi && !Number.isSafeInteger(qty)) {
//         throw new POSApiError(
//           `${product.name} ကို ဒဿမအရေအတွက်ဖြင့် ရောင်းချ၍မရပါ။`,
//           400, "INVALID_UNIT_QUANTITY", { productId, unit: product.unit, quantity: qty }
//         );
//       }

//       // Reject null or unknown metadata, not just mismatched numeric values.
//       const saleUnit = item.saleUnit === undefined
//         ? (isViss && !Number.isInteger(qty) ? "kyattha" : "stock")
//         : item.saleUnit;
//       const saleQuantity = item.saleQuantity === undefined
//         ? (saleUnit === "kyattha" ? toKyattha(qty)
//           : saleUnit === "cup" ? toRiceCups(qty, effectivePolicy.cupsPerPyi) : qty)
//         : item.saleQuantity;
//       if (
//         (saleUnit !== "stock" && saleUnit !== "kyattha" && saleUnit !== "cup") ||
//         typeof saleQuantity !== "number" ||
//         !validateSaleSelection({ saleUnit, saleQuantity, stockQuantity: qty }, product.unit, effectivePolicy)
//       ) {
//         throw new POSApiError("ရောင်းချယူနစ်နှင့် အရေအတွက် မကိုက်ညီပါ။", 400, "INVALID_SALE_QUANTITY", { productId });
//       }

//       // Spring Boot remains the authoritative stock validator under a lock.
//       // Do not reject a retry based on already-deducted current stock.

//       /* ===================================
//          PRODUCT PRICE VALIDATION
//       =================================== */

//       if (
//         typeof product.price !== "number" ||
//         !Number.isFinite(product.price) ||
//         product.price < 0
//       ) {
//         throw new POSApiError(
//           `${product.name} ရဲ့ ရောင်းဈေး မှားနေပါသည်။`,
//           409,
//           "INVALID_PRODUCT_PRICE",
//           { productId }
//         );
//       }

//       const priceMinor = toMoneyMinor(product.price);
//       if (!Number.isSafeInteger(priceMinor) || priceMinor < 0 || priceMinor > MAX_MONEY_MINOR) {
//         throw new POSApiError("Product price limit exceeded.", 400, "PRICE_LIMIT_EXCEEDED");
//       }

//       // Exact HALF_UP money rounding. Avoid unsafe intermediate Number multiplication.
//       const scale = BigInt(QUANTITY_SCALE);
//       const rawLineMinor = BigInt(priceMinor) * BigInt(quantityMinor);
//       const roundedLineMinor = (rawLineMinor + scale / BigInt(2)) / scale;
//       if (roundedLineMinor > BigInt(MAX_MONEY_MINOR)) {
//         throw new POSApiError("Line amount limit exceeded.", 400, "LINE_AMOUNT_LIMIT_EXCEEDED");
//       }
//       const originalLineMinor = Number(roundedLineMinor);
//       const custom = item.customLineTotal;
//       if (custom !== undefined && !validMoney(custom)) {
//         throw new POSApiError("စိတ်ကြိုက်ရောင်းဈေး မှားနေပါသည်။", 400, "INVALID_CUSTOM_PRICE", { productId });
//       }
//       const lineMinor = custom === undefined ? originalLineMinor : moneyToMinor(custom);
//       const priceOverride = lineMinor !== originalLineMinor;
//       // Pyi has proportional pricing only; do not extend custom-price permission.
//       if (priceOverride && isPyi) {
//         throw new POSApiError("ပြည်ယူနစ်အတွက် စိတ်ကြိုက်ရောင်းဈေး ပြောင်းလဲ၍မရပါ။", 400, "INVALID_CUSTOM_PRICE", { productId });
//       }
//       if (priceOverride && !CUSTOM_PRICE_ENABLED) {
//         throw new POSApiError(
//           "စိတ်ကြိုက်ရောင်းဈေးအတွက် Spring Boot API ကို အရင်ပြင်ဆင်ပေးပါ။",
//           503, "CUSTOM_PRICE_NOT_CONFIGURED"
//         );
//       }
//       if (!Number.isSafeInteger(lineMinor) || lineMinor < 0 || lineMinor > MAX_MONEY_MINOR) {
//         throw new POSApiError("Line amount limit exceeded.", 400, "LINE_AMOUNT_LIMIT_EXCEEDED");
//       }

//       subtotalMinor += lineMinor;

//       if (
//         !Number.isSafeInteger(subtotalMinor) || subtotalMinor > MAX_MONEY_MINOR
//       ) {
//         throw new POSApiError(
//           "Amount limit exceeded.",
//           400,
//           "TOTAL_AMOUNT_LIMIT_EXCEEDED"
//         );
//       }

//       /* ===================================
//          PRICE DEBUG
//       =================================== */

//       if (IS_DEVELOPMENT) {
//         console.log("[POS Product Price]", {
//           requestId,

//           productId,

//           productName: product.name,

//           stockUnit: product.unit,

//           currentStock: product.stock,

//           saleQuantity: qty,

//           saleKyattha: isViss
//             ? toKyattha(qty)
//             : undefined,

//           originalUnitPrice: product.price,
//           originalLineTotal: moneyFromMinor(originalLineMinor),
//           customLineTotal: custom,
//           priceOverride,

//           lineTotal:
//             moneyFromMinor(lineMinor),
//         });
//       }

//       /* ===================================
//          SPRING RECEIPT ITEM

//          IMPORTANT:
//          price = original stock unit price
//          lineTotal = actual sale amount
//       =================================== */

//       return {
//         productId: String(product.id),

//         productName: product.name,

//         barcode: product.barcode,

//         sku: product.sku,

//         qty,

//         price: product.price,

//         // This flag is NOT authorization. Spring must verify the JWT actor.
//         ...((CUSTOM_PRICE_ENABLED || fractionalPyi) ? {
//           saleUnit: saleUnit === "kyattha" ? "KYATTHA" : saleUnit === "cup" ? "CUP" : "STOCK",
//           saleQuantity,
//           ...(priceOverride ? { customLineTotal: moneyFromMinor(lineMinor), priceOverride: true } : {}),
//         } : {}),

//         discountPercent: 0,

//         taxable: false,

//         lineTotal:
//           moneyFromMinor(lineMinor),
//       };
//     });

//     /* =====================================
//        GRAND TOTAL
//     ===================================== */

//     const grandTotal =
//       moneyFromMinor(subtotalMinor);

//     /* =====================================
//        EXPECTED PRICE VALIDATION
//     ===================================== */

//     stage = "EXPECTED_TOTAL_VALIDATION";

//     if (
//       !validMoney(body.expectedTotal, true) ||
//       moneyToMinor(body.expectedTotal) !==
//         subtotalMinor
//     ) {
//       throw new POSApiError(
//         "ကုန်ပစ္စည်းဈေးနှုန်း ပြောင်းလဲနေပါသည်။ Product List ကို ပြန်စစ်ဆေးပါ။",
//         409,
//         "PRICE_TOTAL_MISMATCH",
//         {
//           clientExpectedTotal:
//             body.expectedTotal,

//           serverCalculatedTotal:
//             grandTotal,
//         }
//       );
//     }

//     /* =====================================
//        CASH VALIDATION
//     ===================================== */

//     stage = "CASH_VALIDATION";

//     const received = body.cashGiven;

//     if (
//       body.paymentMethod === "CASH" &&
//       (
//         !validMoney(received, true)
//       )
//     ) {
//       throw new POSApiError(
//         "လက်ခံငွေ မှားနေပါသည်။",
//         400,
//         "INVALID_CASH_AMOUNT"
//       );
//     }

//     const cashMinor =
//       body.paymentMethod === "CASH"
//         ? moneyToMinor(received)
//         : subtotalMinor;

//     if (cashMinor < subtotalMinor) {
//       throw new POSApiError(
//         "လက်ခံငွေ မလုံလောက်ပါ။",
//         409,
//         "INSUFFICIENT_CASH",
//         {
//           grandTotal,
//           cashGiven:
//             moneyFromMinor(cashMinor),
//         }
//       );
//     }

//     /* =====================================
//        CHANGE AMOUNT
//     ===================================== */

//     const changeMinor =
//       cashMinor - subtotalMinor;

//     const changeAmount =
//       moneyFromMinor(changeMinor);

//     /* =====================================
//        SPRING CHECKOUT PAYLOAD
//     ===================================== */

//     const payload = {
//       requestId: body.requestId,

//       // Use the verified staff identity, never the owner account ID.
//       // Confirm whether Spring expects the staff card ID or database PK.
//       staffId: String(staff.staffId),

//       staffName: staff.fullName,

//       staffRole: staff.role,

//       paymentMethod: body.paymentMethod,

//       subtotal: grandTotal,

//       taxAmount: 0,

//       discountPercent: 0,

//       grandTotal,

//       cashGiven:
//         moneyFromMinor(cashMinor),

//       changeAmount,

//       items,
//     };

//     /* =====================================
//        CHECKOUT DEBUG

//        Never log access token or cookies.
//     ===================================== */

//     if (IS_DEVELOPMENT) {
//       console.log(
//         "[POS Checkout Price Debug]",
//         JSON.stringify(
//           {
//             requestId: payload.requestId,

//             paymentMethod:
//               payload.paymentMethod,

//             subtotal: payload.subtotal,

//             grandTotal: payload.grandTotal,

//             cashGiven: payload.cashGiven,

//             changeAmount:
//               payload.changeAmount,

//             items: payload.items.map(
//               (item) => ({
//                 productId: item.productId,

//                 productName:
//                   item.productName,

//                 qty: item.qty,

//                 price: item.price,

//                 lineTotal: item.lineTotal,
//                 customLineTotal: "customLineTotal" in item ? item.customLineTotal : undefined,
//                 priceOverride: "priceOverride" in item ? item.priceOverride : false,

//                 discountPercent:
//                   item.discountPercent,
//               })
//             ),
//           },
//           null,
//           2
//         )
//       );
//     }

//     /* =====================================
//        CREATE RECEIPT IN SPRING BOOT
//     ===================================== */

//     stage = "FINAL_STAFF_SESSION_VALIDATION";

//     // Recheck after product/price validation and before submitting to Spring.
//     const currentStaffSession = await requirePOSStaffSession();

//     if (
//       currentStaffSession.staff.id !== staff.id ||
//       currentStaffSession.staff.staffId !== staff.staffId ||
//       currentStaffSession.staff.shopId !== staff.shopId ||
//       currentStaffSession.staff.role !== staff.role ||
//       currentStaffSession.loginAt !== staffSession.loginAt
//     ) {
//       throw new POSApiError(
//         "Staff Session ပြောင်းလဲသွားပါသည်။ POS ပြန်ဖွင့်ပေးပါ။",
//         409,
//         "POS_STAFF_CHANGED"
//       );
//     }

//     stage = "SPRING_RECEIPT_CREATE";

//     submittedToSpring = true;

//     const receipt = await springRequest(
//       "/api/pos/receipts",
//       token,
//       {
//         method: "POST",

//         headers: {
//           "Content-Type": "application/json",
//         },

//         body: JSON.stringify(payload),
//       }
//     );

//     /* =====================================
//        RECEIPT RESPONSE VALIDATION
//     ===================================== */

//     stage = "RECEIPT_VALIDATION";

//     if (
//       !receipt?.receiptNo ||
//       receipt.status !== "COMPLETED"
//     ) {
//       throw new POSApiError(
//         "Receipt သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။",
//         502,
//         "INVALID_RECEIPT_RESPONSE"
//       );
//     }

//     if (
//       receipt.grandTotal == null ||
//       !validMoney(Number(receipt.grandTotal), true) ||
//       moneyToMinor(
//         Number(receipt.grandTotal)
//       ) !== subtotalMinor
//     ) {
//       throw new POSApiError(
//         "Receipt ရဲ့ စုစုပေါင်းငွေ မကိုက်ညီပါ။ Receipt စာရင်းကို စစ်ဆေးပါ။",
//         502,
//         "RECEIPT_TOTAL_MISMATCH"
//       );
//     }

//     /* =====================================
//        SUCCESS LOG
//     ===================================== */

//     if (IS_DEVELOPMENT) {
//       console.log("[POS Checkout Success]", {
//         requestId,

//         receiptNo: receipt.receiptNo,

//         grandTotal,

//         duration:
//           Date.now() - startedAt,
//       });
//     }

//     /* =====================================
//        SUCCESS RESPONSE
//     ===================================== */

//     return jsonResponse({
//       ok: true,

//       status: 200,

//       code: "PAYMENT_COMPLETED",

//       message: "ငွေရှင်းပြီးပါပြီ။",

//       requestId,

//       receipt,

//       changeAmount,

//       uncertain: false,
//     });

//   } catch (error) {

//     /* =====================================
//        POS API ERROR
//     ===================================== */

//     if (error instanceof POSApiError) {

//       const code =
//         error.code ?? "POS_ERROR";

//       // Conservative handling:
//       // Once sent to Spring, do not assume
//       // that the receipt was not saved.
//       const uncertain =
//         submittedToSpring;

//       console.error("[POS Checkout Error]", {
//         requestId,

//         stage,

//         status: error.status,

//         code,

//         message: error.message,

//         uncertain,

//         duration:
//           Date.now() - startedAt,

//         ...(IS_DEVELOPMENT
//           ? { details: error.details }
//           : {}),
//       });

//       return jsonResponse(
//         {
//           ok: false,

//           status: error.status,

//           code,

//           message: error.message,

//           requestId,

//           stage,

//           source: submittedToSpring
//             ? "SPRING_CHECKOUT"
//             : "POS_VALIDATION",

//           uncertain,

//           ...(IS_DEVELOPMENT
//             ? { details: error.details }
//             : {}),
//         },
//         error.status
//       );
//     }

//     /* =====================================
//        UNKNOWN ERROR
//     ===================================== */

//     console.error("[POS Unknown Checkout Error]", {
//       requestId,

//       stage,

//       uncertain: submittedToSpring,

//       duration: Date.now() - startedAt,

//       error:
//         error instanceof Error
//           ? error.message
//           : "Unknown error",
//     });

//     return jsonResponse(
//       {
//         ok: false,

//         status: 500,

//         code: "POS_INTERNAL_ERROR",

//         message: submittedToSpring
//           ? "ငွေရှင်းမှုကို အတည်မပြုနိုင်ပါ။ Receipt စာရင်းကို စစ်ဆေးပါ။"
//           : "ငွေရှင်းရန် ပြင်ဆင်နေစဉ် Error ဖြစ်နေပါသည်။",

//         requestId,

//         stage,

//         uncertain: submittedToSpring,
//       },
//       500
//     );
//   }
// }





import { checkout } from "@/lib/pos/checkout-handler";

export async function POST(request: Request) {
  return checkout(request);
}