"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ReceiptText,
  Store,
  Printer,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Megaphone,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  FileText,
  Monitor,
} from "lucide-react";

import ReceiptPreview from "./ReceiptPreview";

import {
  DEFAULT_PRINT_OPTIONS,
  readPrintOptions,
  savePrintOptions,
  type ReceiptSetting,
  type ReceiptPrintOptions,
  type ReceiptPaperSize,
} from "@/lib/receipt-settings/types";

type Props = {
  initialSettings: ReceiptSetting;
};

const inputClass = `
  w-full rounded-xl
  border border-slate-200
  bg-slate-50/80
  px-4 py-3 text-sm
  outline-none transition-all
  focus:border-blue-500
  focus:ring-4 focus:ring-blue-500/10
  dark:border-white/10
  dark:bg-white/[0.035]
`;

const panelClass = `
  rounded-2xl
  border border-slate-200/70
  bg-white p-5
  dark:border-white/[0.07]
  dark:bg-white/[0.025]
`;

const paperSizes: {
  value: ReceiptPaperSize;
  title: string;
  description: string;
  width: string;
}[] = [
  {
    value: "58mm",
    title: "58mm",
    description: "Small Thermal",
    width: "w-8",
  },
  {
    value: "80mm",
    title: "80mm",
    description: "Thermal Printer",
    width: "w-11",
  },
  {
    value: "A4",
    title: "A4",
    description: "Office Printer",
    width: "w-14",
  },
];

/* =========================================
   FIELD
========================================= */

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span
        className="
          block text-xs font-semibold
          text-slate-600
          dark:text-slate-400
        "
      >
        {label}
      </span>

      {children}
    </label>
  );
}

/* =========================================
   SWITCH
========================================= */

function Toggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      className="
        flex items-center
        justify-between gap-4
        py-3
      "
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {title}
        </p>

        {description && (
          <p
            className="
              mt-1 text-xs text-slate-500
              dark:text-slate-400
            "
          >
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`
          relative h-7 w-12 shrink-0
          rounded-full transition-colors
          ${
            checked
              ? "bg-blue-600"
              : "bg-slate-300 dark:bg-slate-700"
          }
        `}
      >
        <span
          className={`
            absolute left-1 top-1
            size-5 rounded-full
            bg-white shadow-sm
            transition-transform
            ${
              checked
                ? "translate-x-5"
                : "translate-x-0"
            }
          `}
        />
      </button>
    </div>
  );
}

/* =========================================
   MAIN SETTINGS
========================================= */

export default function ReceiptSettings({
  initialSettings,
}: Props) {
  const [settings, setSettings] =
    useState<ReceiptSetting>(initialSettings);

  const [options, setOptions] =
    useState<ReceiptPrintOptions>({
      ...DEFAULT_PRINT_OPTIONS,
    });

  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  /* LOAD DEVICE OPTIONS */

  useEffect(() => {
    setOptions(
      readPrintOptions(initialSettings.shopId)
    );

    setReady(true);

  }, [initialSettings.shopId]);

  function updateSetting<
    K extends keyof ReceiptSetting
  >(
    key: K,
    value: ReceiptSetting[K]
  ) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setSuccess("");
  }

  function updateOption<
    K extends keyof ReceiptPrintOptions
  >(
    key: K,
    value: ReceiptPrintOptions[K]
  ) {
    setOptions((current) => ({
      ...current,
      [key]: value,
    }));

    setSuccess("");
  }

  /* PROMOTIONS */

  function addPromotion() {
    setSettings((current) => {
      if (current.ads.length >= 20) {
        return current;
      }

      return {
        ...current,
        ads: [
          ...current.ads,
          {
            title: "",
            message: "",
            active: true,
          },
        ],
      };
    });

    setSuccess("");
  }

  function updatePromotion(
    index: number,
    key: "title" | "message" | "active",
    value: string | boolean
  ) {
    setSettings((current) => ({
      ...current,

      ads: current.ads.map((ad, i) =>
        i === index
          ? { ...ad, [key]: value }
          : ad
      ),
    }));

    setSuccess("");
  }

  function removePromotion(index: number) {
    setSettings((current) => ({
      ...current,

      ads: current.ads.filter(
        (_, i) => i !== index
      ),
    }));

    setSuccess("");
  }

  /* RESET PRINT OPTIONS */

  function resetOptions() {
    setOptions({
      ...DEFAULT_PRINT_OPTIONS,
    });

    setSuccess("");
  }

  /* SAVE SETTINGS */

  async function handleSave() {
    if (saving || !ready) return;

    setError("");
    setSuccess("");

    if (!settings.shopName.trim()) {
      setError("ဆိုင်အမည် ထည့်သွင်းပေးပါ။");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/settings/receipt",
        {
          method: "PUT",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            shopName: settings.shopName,
            address: settings.address,
            phone: settings.phone,
            secondPhone: settings.secondPhone,
            footerMessage: settings.footerMessage,

            ads: settings.ads.filter(
              (ad) => ad.message.trim()
            ),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
          "Settings သိမ်းဆည်း၍ မရပါ။"
        );
      }

      setSettings(data);

      try {
        savePrintOptions(data.shopId, options);

        setSuccess(
          "Receipt Settings သိမ်းဆည်းပြီးပါပြီ။"
        );
      } catch {
        setError(
          "ဆိုင်အချက်အလက် သိမ်းပြီးပါပြီ။ " +
          "Device Print Options ကို မသိမ်းနိုင်ပါ။"
        );
      }

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Settings သိမ်းဆည်း၍ မရပါ။"
      );
    } finally {
      setSaving(false);
    }
  }

  /* SAVE DEVICE ONLY */

  function handleSaveDevice() {
    setError("");
    setSuccess("");

    try {
      savePrintOptions(settings.shopId, options);

      setSuccess(
        "ဤ Device အတွက် Print Options သိမ်းပြီးပါပြီ။"
      );
    } catch {
      setError(
        "Device Settings သိမ်းဆည်း၍ မရပါ။"
      );
    }
  }

  return (
    <div
      className="
        mx-auto w-full max-w-[1600px]
        space-y-5 pb-10
      "
    >
      {/* TEST PRINT STYLES */}

      <style>{`
        @media print {
          @page {
            size: ${
              options.paperSize === "A4"
                ? "A4"
                : "auto"
            };
            margin: 0;
          }

          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          body * {
            visibility: hidden !important;
          }

          #receipt-preview-print,
          #receipt-preview-print * {
            visibility: visible !important;
          }

          #receipt-preview-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            margin: 0 !important;
            width: ${
              options.paperSize === "A4"
                ? "210mm"
                : options.paperSize
            } !important;
            color: black !important;
            background: white !important;
            box-shadow: none !important;
          }

          .receipt-no-print {
            display: none !important;
          }

          .receipt-preview-panel {
            position: static !important;
            overflow: visible !important;
          }
        }
      `}</style>

      {/* PAGE HEADER */}

      <header
        className="
          receipt-no-print
          flex flex-wrap items-center
          justify-between gap-4
        "
      >
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/settings"
            aria-label="Back to settings"
            className="
              rounded-xl bg-slate-500/10
              p-2.5 transition-colors
              hover:bg-slate-500/20
            "
          >
            <ArrowLeft size={20} />
          </Link>

          <div
            className="
              flex size-12 items-center
              justify-center rounded-2xl
              bg-blue-500/10 text-blue-500
            "
          >
            <ReceiptText size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold">
              Receipt Settings
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              ဘောင်ချာပုံစံ ပြင်ဆင်သတ်မှတ်ရန်
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !ready}
          className="
            inline-flex items-center
            justify-center gap-2
            rounded-xl bg-blue-600
            px-5 py-3 text-sm font-semibold
            text-white transition-colors
            hover:bg-blue-700
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          {saving ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Save size={18} />
          )}

          {saving ? "Saving..." : "Save Settings"}
        </button>
      </header>

      {/* STATUS */}

      {success && (
        <div
          role="status"
          className="
            receipt-no-print
            flex items-center gap-3
            rounded-xl bg-emerald-500/10
            p-4 text-sm text-emerald-600
            dark:text-emerald-400
          "
        >
          <CheckCircle2 size={19} />
          {success}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="
            receipt-no-print
            flex items-center gap-3
            rounded-xl bg-red-500/10
            p-4 text-sm text-red-600
            dark:text-red-400
          "
        >
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {/* MAIN LAYOUT */}

      <div
        className="
          grid grid-cols-1 items-start
          gap-5
          lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]
          xl:grid-cols-[minmax(0,1fr)_minmax(350px,0.85fr)]
        "
      >
        {/* LEFT SETTINGS */}

        <fieldset
          disabled={saving || !ready}
          className="
            receipt-no-print
            min-w-0 space-y-5
          "
        >
          {/* SHOP INFORMATION */}

          <section className={panelClass}>
            <div className="mb-5 flex items-center gap-3">
              <Store
                size={21}
                className="text-blue-500"
              />

              <div>
                <h2 className="font-semibold">
                  Shop Information
                </h2>

                <p className="text-xs text-slate-500">
                  ဘောင်ချာပေါ်ရှိ ဆိုင်အချက်အလက်
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <Field label="ဆိုင်အမည်">
                <input
                  className={inputClass}
                  maxLength={200}
                  value={settings.shopName}
                  onChange={(e) =>
                    updateSetting(
                      "shopName",
                      e.target.value
                    )
                  }
                />
              </Field>

              <Field label="ဆိုင်လိပ်စာ">
                <textarea
                  rows={3}
                  maxLength={1000}
                  className={inputClass}
                  value={settings.address}
                  onChange={(e) =>
                    updateSetting(
                      "address",
                      e.target.value
                    )
                  }
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="ဖုန်းနံပါတ်">
                  <input
                    type="tel"
                    maxLength={50}
                    className={inputClass}
                    value={settings.phone}
                    onChange={(e) =>
                      updateSetting(
                        "phone",
                        e.target.value
                      )
                    }
                  />
                </Field>

                <Field label="ဒုတိယ ဖုန်းနံပါတ်">
                  <input
                    type="tel"
                    maxLength={50}
                    className={inputClass}
                    value={settings.secondPhone}
                    onChange={(e) =>
                      updateSetting(
                        "secondPhone",
                        e.target.value
                      )
                    }
                  />
                </Field>
              </div>
            </div>
          </section>

          {/* PAPER SIZE */}

          <section className={panelClass}>
            <div className="mb-5 flex items-center gap-3">
              <Printer
                size={21}
                className="text-blue-500"
              />

              <div>
                <h2 className="font-semibold">
                  Paper Size
                </h2>

                <p className="text-xs text-slate-500">
                  Print စာရွက်အရွယ်အစား
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {paperSizes.map((paper) => {
                const selected =
                  options.paperSize === paper.value;

                return (
                  <button
                    key={paper.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updateOption(
                        "paperSize",
                        paper.value
                      )
                    }
                    className={`
                      flex min-w-0 flex-col
                      items-center gap-3
                      rounded-2xl border
                      px-2 py-5
                      transition-all
                      ${
                        selected
                          ? `
                            border-blue-500
                            bg-blue-500/10
                            text-blue-600
                            dark:text-blue-400
                          `
                          : `
                            border-slate-200
                            bg-slate-50
                            hover:border-blue-500/30
                            dark:border-white/10
                            dark:bg-white/[0.025]
                          `
                      }
                    `}
                  >
                    <div
                      className={`
                        flex h-16 flex-col
                        justify-center gap-1
                        rounded border
                        bg-white px-1.5
                        shadow-sm
                        ${paper.width}
                      `}
                    >
                      {[1, 2, 3, 4, 5].map(
                        (line) => (
                          <span
                            key={line}
                            className="
                              h-0.5 w-full
                              rounded bg-slate-400
                            "
                          />
                        )
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-bold">
                        {paper.title}
                      </p>

                      <p
                        className="
                          mt-1 text-[10px]
                          text-slate-500
                        "
                      >
                        {paper.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* PRINT OPTIONS */}

          <section className={panelClass}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText
                  size={21}
                  className="text-blue-500"
                />

                <h2 className="font-semibold">
                  Print Options
                </h2>
              </div>

              <button
                type="button"
                onClick={resetOptions}
                className="
                  flex items-center gap-1.5
                  rounded-lg bg-slate-500/10
                  px-3 py-2 text-xs
                  hover:bg-slate-500/20
                "
              >
                <RotateCcw size={14} />
                Reset
              </button>
            </div>

            {/* FONT SIZE */}

            <div
              className="
                mb-3 rounded-xl
                bg-slate-500/5 p-4
              "
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="receipt-font-size"
                  className="text-sm font-medium"
                >
                  Font Size
                </label>

                <span
                  className="
                    rounded-lg bg-blue-500/10
                    px-3 py-1 text-sm
                    font-bold text-blue-500
                  "
                >
                  {options.fontSize}px
                </span>
              </div>

              <input
                id="receipt-font-size"
                type="range"
                min={10}
                max={18}
                step={1}
                value={options.fontSize}
                onChange={(e) =>
                  updateOption(
                    "fontSize",
                    Number(e.target.value)
                  )
                }
                className="
                  mt-4 w-full
                  cursor-pointer accent-blue-600
                "
              />

              <div
                className="
                  flex justify-between
                  text-xs text-slate-500
                "
              >
                <span>Small</span>
                <span>Large</span>
              </div>
            </div>

            <div
              className="
                divide-y divide-slate-200/70
                dark:divide-white/[0.06]
              "
            >
              <Toggle
                title="Show Shop Logo"
                description="ဆိုင် Logo ဖော်ပြရန်"
                checked={options.showLogo}
                onChange={(value) =>
                  updateOption("showLogo", value)
                }
              />

              <Toggle
                title="Show Cashier"
                description="ဝန်ထမ်းအမည် ဖော်ပြရန်"
                checked={options.showCashier}
                onChange={(value) =>
                  updateOption("showCashier", value)
                }
              />

              <Toggle
                title="Show Date & Time"
                checked={options.showDate}
                onChange={(value) =>
                  updateOption("showDate", value)
                }
              />

              <Toggle
                title="Show Payment Method"
                checked={options.showPaymentMethod}
                onChange={(value) =>
                  updateOption(
                    "showPaymentMethod",
                    value
                  )
                }
              />

              <Toggle
                title="Show Receipt Barcode"
                checked={options.showBarcode}
                onChange={(value) =>
                  updateOption("showBarcode", value)
                }
              />

              <Toggle
                title="ငွေကြေးကုဒ်ဖြင့် ပုံနှိပ်ရန် (THB / JPY / MMK)"
                checked={options.currencyTextFallback === true}
                onChange={value => updateOption("currencyTextFallback", value)}
              />

              <Toggle
                title="Show Promotion"
                checked={options.showPromotion}
                onChange={(value) =>
                  updateOption("showPromotion", value)
                }
              />
            </div>

            <div
              className="
                mt-4 flex items-center gap-2
                rounded-xl bg-blue-500/5
                p-3 text-xs text-slate-500
              "
            >
              <Monitor
                size={18}
                className="shrink-0 text-blue-500"
              />

              Print Options များကို ဤ Browser တွင်
              သီးခြားသိမ်းဆည်းပါသည်။
            </div>

            <button
              type="button"
              onClick={handleSaveDevice}
              className="
                mt-4 flex w-full items-center
                justify-center gap-2
                rounded-xl border border-blue-500/20
                bg-blue-500/5 px-4 py-3
                text-sm font-medium text-blue-500
                hover:bg-blue-500/10
              "
            >
              <Save size={16} />
              Save Device Options
            </button>
          </section>

          {/* FOOTER */}

          <section className={panelClass}>
            <h2 className="mb-4 font-semibold">
              Footer Message
            </h2>

            <textarea
              rows={3}
              maxLength={1000}
              value={settings.footerMessage}
              aria-label="Receipt footer message"
              onChange={(e) =>
                updateSetting(
                  "footerMessage",
                  e.target.value
                )
              }
              className={inputClass}
              placeholder="အားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်။"
            />
          </section>

          {/* PROMOTION */}

          <section className={panelClass}>
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Megaphone
                  size={21}
                  className="text-violet-500"
                />

                <h2 className="font-semibold">
                  Promotion
                </h2>
              </div>

              <button
                type="button"
                onClick={addPromotion}
                disabled={settings.ads.length >= 20}
                className="
                  flex items-center gap-2
                  rounded-xl bg-blue-500/10
                  px-3 py-2 text-xs
                  font-semibold text-blue-500
                  disabled:opacity-50
                "
              >
                <Plus size={16} />
                Add
              </button>
            </div>

            {settings.ads.length === 0 && (
              <div
                className="
                  rounded-xl border border-dashed
                  border-slate-300 p-6
                  text-center text-xs text-slate-500
                  dark:border-white/10
                "
              >
                ကြော်ငြာစာသား မရှိသေးပါ။
              </div>
            )}

            <div className="space-y-4">
              {settings.ads.map((ad, index) => (
                <div
                  key={index}
                  className="
                    space-y-3 rounded-xl
                    border border-slate-200
                    p-4 dark:border-white/10
                  "
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold">
                      Promotion {index + 1}
                    </p>

                    <button
                      type="button"
                      aria-label="Remove promotion"
                      onClick={() =>
                        removePromotion(index)
                      }
                      className="
                        rounded-lg bg-red-500/10
                        p-2 text-red-500
                      "
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <Field label="Promotion Title">
                    <input
                      maxLength={200}
                      className={inputClass}
                      value={ad.title}
                      onChange={(e) =>
                        updatePromotion(
                          index,
                          "title",
                          e.target.value
                        )
                      }
                    />
                  </Field>

                  <Field label="Promotion Message">
                    <textarea
                      rows={3}
                      maxLength={1000}
                      className={inputClass}
                      value={ad.message}
                      onChange={(e) =>
                        updatePromotion(
                          index,
                          "message",
                          e.target.value
                        )
                      }
                    />
                  </Field>

                  <Toggle
                    title="Active"
                    checked={ad.active}
                    onChange={(value) =>
                      updatePromotion(
                        index,
                        "active",
                        value
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </section>
        </fieldset>

        {/* RIGHT LIVE PREVIEW */}

        <aside
          className="
            receipt-preview-panel
            min-w-0 lg:sticky lg:top-4
          "
        >
          <section className={panelClass}>
            <div
              className="
                receipt-no-print
                mb-4 flex items-center
                justify-between gap-3
              "
            >
              <div>
                <h2 className="font-semibold">
                  Live Preview
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Receipt Design Preview
                </p>
              </div>

              <span
                className="
                  rounded-full bg-blue-500/10
                  px-3 py-1.5 text-xs
                  font-semibold text-blue-500
                "
              >
                {options.paperSize}
              </span>
            </div>

            <div
              className="
                overflow-x-auto rounded-2xl
                bg-slate-100 p-3 sm:p-5
                dark:bg-black/30
                print:overflow-visible
                print:bg-white print:p-0
              "
            >
              <ReceiptPreview
                settings={settings}
                options={options}
              />
            </div>

            <div className="receipt-no-print mt-5">
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!ready}
                className="
                  flex w-full items-center
                  justify-center gap-2
                  rounded-xl bg-blue-600
                  px-4 py-3 text-sm
                  font-semibold text-white
                  hover:bg-blue-700
                  disabled:opacity-50
                "
              >
                <Printer size={18} />
                Test Print
              </button>

              <p
                className="
                  mt-3 text-center
                  text-xs text-slate-500
                "
              >
                Sample Receipt · Test Printing Only
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
