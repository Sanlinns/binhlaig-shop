/* ========================================
   BIGINT CONSTANTS
======================================== */

const ZERO = BigInt(0);

const FIFTY = BigInt(50);

const HUNDRED = BigInt(100);

const MAX_SAFE = BigInt(
  Number.MAX_SAFE_INTEGER
);

/* ========================================
   CURRENCY FORMAT
======================================== */

export function money(
  amount: number,
  currency = "MMK"
): string {
  if (!Number.isFinite(amount)) {
    return "—";
  }

  const formatted =
    new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);

  return currency === "MMK"
    ? `${formatted} ကျပ်`
    : `${formatted} ${currency}`;
}

/* ========================================
   DECIMAL VALIDATION
======================================== */

function scaledNumber(
  value: string,
  scale: number
): bigint | null {
  const text = value.trim();

  if (
    !/^\d+(?:\.\d+)?$/.test(text) ||
    text.length > 24
  ) {
    return null;
  }

  const [whole, fraction = ""] =
    text.split(".");

  if (fraction.length > scale) {
    return null;
  }

  return BigInt(
    whole +
    fraction.padEnd(scale, "0")
  );
}

/* ========================================
   PURCHASE QUANTITY
======================================== */

export function readQuantity(
  value: string
): number | null {
  const scaled = scaledNumber(
    value,
    2
  );

  if (
    scaled === null ||
    scaled <= ZERO ||
    scaled > MAX_SAFE
  ) {
    return null;
  }

  return Number(scaled) / 100;
}

/* ========================================
   MONEY VALIDATION
======================================== */

export function readMoney(
  value: string
): number | null {
  const scaled = scaledNumber(
    value.trim() || "0",
    2
  );

  if (
    scaled === null ||
    scaled < ZERO ||
    scaled > MAX_SAFE
  ) {
    return null;
  }

  return Number(scaled) / 100;
}

/* ========================================
   LINE TOTAL MINOR

   Calculate using integer arithmetic.
   Round half-up to 2 decimal places.
======================================== */

function calculateLineMinor(
  quantity: string,
  unitCost: string
): bigint | null {
  const qty = scaledNumber(
    quantity,
    2
  );

  const cost = scaledNumber(
    unitCost,
    2
  );

  if (
    qty === null ||
    cost === null ||
    qty <= ZERO ||
    cost < ZERO ||
    qty > MAX_SAFE ||
    cost > MAX_SAFE
  ) {
    return null;
  }

  const minor =
    (qty * cost + FIFTY) /
    HUNDRED;

  if (
    minor < ZERO ||
    minor > MAX_SAFE
  ) {
    return null;
  }

  return minor;
}

/* ========================================
   LINE TOTAL
======================================== */

export function calculateLineTotal(
  quantity: string,
  unitCost: string
): number | null {
  const minor = calculateLineMinor(
    quantity,
    unitCost
  );

  if (minor === null) {
    return null;
  }

  return Number(minor) / 100;
}

/* ========================================
   PURCHASE ITEM TYPE
======================================== */

type CalculationItem = {
  quantity: string;

  unitCost: string;
};

/* ========================================
   PURCHASE SUMMARY
======================================== */

export function calculatePurchaseTotal(
  items: CalculationItem[],

  transportCost: string,

  discountAmount: string,

  otherCost: string
) {
  let subtotalMinor = ZERO;

  /* ======================================
     CALCULATE ITEMS
  ====================================== */

  for (const item of items) {
    const lineMinor =
      calculateLineMinor(
        item.quantity,
        item.unitCost
      );

    if (lineMinor === null) {
      return null;
    }

    subtotalMinor += lineMinor;

    if (subtotalMinor > MAX_SAFE) {
      return null;
    }
  }

  /* ======================================
     ADDITIONAL COSTS
  ====================================== */

  const transport = scaledNumber(
    transportCost.trim() || "0",
    2
  );

  const discount = scaledNumber(
    discountAmount.trim() || "0",
    2
  );

  const other = scaledNumber(
    otherCost.trim() || "0",
    2
  );

  /* ======================================
     VALIDATION
  ====================================== */

  if (
    transport === null ||
    discount === null ||
    other === null
  ) {
    return null;
  }

  if (
    transport < ZERO ||
    discount < ZERO ||
    other < ZERO ||

    transport > MAX_SAFE ||
    discount > MAX_SAFE ||
    other > MAX_SAFE ||

    discount > subtotalMinor
  ) {
    return null;
  }

  /* ======================================
     GRAND TOTAL
  ====================================== */

  const grandTotal =
    subtotalMinor +
    transport +
    other -
    discount;

  if (
    subtotalMinor > MAX_SAFE ||
    grandTotal > MAX_SAFE ||
    grandTotal < ZERO
  ) {
    return null;
  }

  /* ======================================
     RETURN SUMMARY
  ====================================== */

  return {
    subtotal:
      Number(subtotalMinor) / 100,

    transportCost:
      Number(transport) / 100,

    discountAmount:
      Number(discount) / 100,

    otherCost:
      Number(other) / 100,

    grandTotal:
      Number(grandTotal) / 100,
  };
}

/* ========================================
   SHOP LOCAL DATE
======================================== */

export function shopDate(
  timezone = "Asia/Yangon"
): string {
  const date = new Date();

  let formatter: Intl.DateTimeFormat;

  try {
    formatter =
      new Intl.DateTimeFormat(
        "en-CA",
        {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }
      );

  } catch {
    formatter =
      new Intl.DateTimeFormat(
        "en-CA",
        {
          timeZone: "Asia/Yangon",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }
      );
  }

  const parts =
    formatter.formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}