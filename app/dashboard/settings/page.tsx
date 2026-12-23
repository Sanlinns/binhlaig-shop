import RegionCurrencySettings from "@/components/currency/RegionCurrencySettings";
import POSSharePanel from "./POSSharePanel";
import Link from "next/link";

import {
  Settings,
  ReceiptText,
  Store,
  Printer,
  Wallet,
  ShieldCheck,
  Monitor,
  ArrowUpRight,
  Download,
} from "lucide-react";

const settingsItems = [
  {
    title: "Install Apps",
    description: "Tablet Home Screen တွင် POS နှင့် Product Checker ထည့်သွင်းရန်",
    icon: Download,
    color: "text-blue-600",
    background: "bg-blue-500/10",
    href: "/install",
  },
  {
    title: "Receipt Settings",
    description:
      "ဘောင်ချာပုံစံ၊ ဆိုင်အချက်အလက်နှင့် Print Options",
    icon: ReceiptText,
    color: "text-blue-500",
    background: "bg-blue-500/10",
    href: "/dashboard/settings/receipt",
  },
  {
    title: "Shop Profile",
    description: "ဆိုင်အချက်အလက် စီမံခန့်ခွဲရန်",
    icon: Store,
    color: "text-violet-500",
    background: "bg-violet-500/10",
    href: null,
  },
  {
    title: "Printer Settings",
    description: "Printer နှင့် Device Configuration",
    icon: Printer,
    color: "text-cyan-500",
    background: "bg-cyan-500/10",
    href: null,
  },
  {
    title: "Payment Settings",
    description: "ငွေပေးချေမှုစနစ်",
    icon: Wallet,
    color: "text-emerald-500",
    background: "bg-emerald-500/10",
    href: null,
  },
  {
    title: "Permissions",
    description: "ဝန်ထမ်းလုပ်ပိုင်ခွင့်များ",
    icon: ShieldCheck,
    color: "text-amber-500",
    background: "bg-amber-500/10",
    href: null,
  },
  {
    title: "Device Settings",
    description: "POS Device များ စီမံရန်",
    icon: Monitor,
    color: "text-pink-500",
    background: "bg-pink-500/10",
    href: null,
  },
];

export default function SettingsPage() {
  return (
    <div
      className="
        mx-auto w-full max-w-[1600px]
        space-y-6
      "
    >
      {/* HEADER */}

      <div className="flex items-center gap-4">
        <div
          className="
            flex size-14 items-center
            justify-center rounded-2xl
            bg-blue-500/10 text-blue-500
          "
        >
          <Settings size={28} />
        </div>

        <div>
          <h1 className="text-2xl font-bold">
            Shop Settings
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            ဆိုင်စီမံခန့်ခွဲမှု သတ်မှတ်ချက်များ
          </p>
        </div>
      </div>

      <RegionCurrencySettings />
      <POSSharePanel />

      {/* SETTINGS GRID */}

      <div
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2
          lg:grid-cols-3
        "
      >
        {settingsItems.map((item) => {
          const Icon = item.icon;

          const content = (
            <>
              <div className="flex items-center justify-between">
                <div
                  className={`
                    flex size-13 items-center
                    justify-center rounded-2xl
                    ${item.background}
                    ${item.color}
                  `}
                >
                  <Icon size={25} strokeWidth={1.8} />
                </div>

                {item.href && (
                  <ArrowUpRight
                    size={19}
                    className="text-blue-500"
                  />
                )}
              </div>

              <h2 className="mt-5 text-lg font-semibold">
                {item.title}
              </h2>

              <p
                className="
                  mt-2 text-sm leading-relaxed
                  text-slate-500
                  dark:text-slate-400
                "
              >
                {item.description}
              </p>

              <p
                className={`
                  mt-5 text-xs font-medium
                  ${
                    item.href
                      ? "text-blue-500"
                      : "text-slate-400"
                  }
                `}
              >
                {item.href
                  ? "Open Settings"
                  : "Coming Soon"}
              </p>
            </>
          );

          const className = `
            block rounded-2xl
            border border-slate-200/70
            bg-white p-6
            transition-all duration-300
            dark:border-white/[0.07]
            dark:bg-white/[0.025]
          `;

          return item.href ? (
            <Link
              key={item.title}
              href={item.href}
              className={`
                ${className}
                hover:-translate-y-1
                hover:border-blue-500/40
                hover:shadow-[0_0_30px_rgba(59,130,246,0.12)]
              `}
            >
              {content}
            </Link>
          ) : (
            <article
              key={item.title}
              className={`${className} opacity-60`}
            >
              {content}
            </article>
          );
        })}
      </div>
    </div>
  );
}