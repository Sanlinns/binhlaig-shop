import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";

import {
  ArrowUpRight,
  ArrowRight,
  ShoppingCart,
  Package,
  Warehouse,
  ChartNoAxesCombined,
  Users,
  Wallet,
  LayoutDashboard,
  ShieldCheck,
  Monitor,
  Smartphone,
  Tablet,
  Barcode,
  CircleCheck,
  TrendingUp,
  ChevronRight,
} from "lucide-react";

import { getShopAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Binhlaig Shop | Shop Management System",
  description:
    "သင့်ဆိုင်၏ အရောင်း၊ ကုန်ပစ္စည်း၊ လက်ကျန်နှင့် ဝန်ထမ်းများကို တစ်နေရာတည်းမှ စီမံခန့်ခွဲနိုင်သော စနစ်။",
};

/* =====================================================
   AUTHENTICATION ACTION
===================================================== */

type HomeActionProps = {
  variant?: "header" | "hero";
};

function ActionLink({
  signedIn,
  variant = "hero",
}: HomeActionProps & {
  signedIn: boolean;
}) {
  return (
    <Link
      href={signedIn ? "/dashboard" : "/sign-in"}
      className={`
        group inline-flex items-center justify-center gap-2
        rounded-xl bg-blue-600 font-semibold text-white
        shadow-[0_8px_30px_rgba(37,99,235,0.28)]
        transition-all duration-300
        hover:bg-blue-500
        hover:shadow-[0_8px_40px_rgba(37,99,235,0.45)]
        active:scale-[0.97]
        ${
          variant === "header"
            ? "h-10 px-4 text-sm"
            : "h-14 px-7 text-sm sm:text-base"
        }
      `}
    >
      {signedIn
        ? "Open Dashboard"
        : variant === "header"
          ? "Sign In"
          : "Get Started"}

      <ArrowUpRight
        size={17}
        className="
          transition-transform duration-300
          group-hover:translate-x-0.5
          group-hover:-translate-y-0.5
        "
      />
    </Link>
  );
}

async function HomeAction({
  variant = "hero",
}: HomeActionProps) {
  await connection();

  let signedIn = false;

  try {
    const session = await getShopAuth().api.getSession({
      headers: await headers(),
    });

    signedIn = Boolean(session);
  } catch {
    signedIn = false;
  }

  return (
    <ActionLink
      signedIn={signedIn}
      variant={variant}
    />
  );
}

/* =====================================================
   HEADER
===================================================== */

function HomeHeader() {
  return (
    <header
      className="
        relative z-20
        border-b border-slate-200/70
        bg-white/60 backdrop-blur-xl
        dark:border-white/[0.07]
        dark:bg-[#050b19]/70
      "
    >
      <div
        className="
          mx-auto flex h-[76px] w-full
          max-w-[1600px] items-center
          justify-between gap-4
          px-5 sm:px-8 lg:px-12
        "
      >
        {/* Brand */}

        <Link
          href="/"
          className="flex min-w-0 items-center gap-3"
        >
          <div
            className="
              relative size-11 shrink-0
              overflow-hidden rounded-xl
              bg-white shadow-sm
            "
          >
            <Image
              src="/shopLogo.jpg"
              alt="Binhlaig Shop Logo"
              fill
              sizes="44px"
              className="object-contain"
              priority
            />
          </div>

          <div className="min-w-0">
            <h1
              className="
                truncate text-base font-bold
                tracking-tight sm:text-lg
              "
            >
              Binhlaig Shop
            </h1>

            <p
              className="
                hidden text-[10px] font-medium
                tracking-[0.15em] text-slate-500
                sm:block dark:text-slate-400
              "
            >
              SHOP MANAGEMENT SYSTEM
            </p>
          </div>
        </Link>

        {/* Navigation */}

        <nav
          aria-label="Main navigation"
          className="
            hidden items-center gap-8
            text-sm font-medium
            text-slate-600 lg:flex
            dark:text-slate-400
          "
        >
          <Link
            href="/"
            className="text-blue-600 dark:text-blue-400"
          >
            Home
          </Link>

          <a
            href="#features"
            className="
              transition-colors
              hover:text-blue-600
              dark:hover:text-blue-400
            "
          >
            Features
          </a>

          <a
            href="#overview"
            className="
              transition-colors
              hover:text-blue-600
              dark:hover:text-blue-400
            "
          >
            Overview
          </a>
        </nav>

        {/* Authentication */}

        <Suspense
          fallback={
            <ActionLink
              signedIn={false}
              variant="header"
            />
          }
        >
          <HomeAction variant="header" />
        </Suspense>
      </div>
    </header>
  );
}

/* =====================================================
   DASHBOARD PREVIEW DATA
   Display only — Not actual shop data
===================================================== */

const dashboardStats = [
  {
    title: "Total Sales",
    value: "850,000",
    unit: "MMK",
    icon: TrendingUp,
    color: "text-emerald-500",
    background: "bg-emerald-500/10",
  },
  {
    title: "Products",
    value: "128",
    unit: "Items",
    icon: Package,
    color: "text-blue-500",
    background: "bg-blue-500/10",
  },
  {
    title: "Transactions",
    value: "64",
    unit: "Sales",
    icon: ShoppingCart,
    color: "text-violet-500",
    background: "bg-violet-500/10",
  },
  {
    title: "Staff Members",
    value: "8",
    unit: "Members",
    icon: Users,
    color: "text-amber-500",
    background: "bg-amber-500/10",
  },
];

/* =====================================================
   DASHBOARD PREVIEW
===================================================== */

function DashboardPreview() {
  return (
    <div
      id="overview"
      className="relative w-full scroll-mt-8"
    >
      {/* Background Glow */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute -inset-6
          rounded-[50px] bg-blue-500/15
          blur-[65px]
          dark:bg-blue-600/20
        "
      />

      {/* Dashboard Window */}

      <div
        className="
          relative overflow-hidden rounded-[24px]
          border border-slate-200/80
          bg-white/90 p-4
          shadow-[0_25px_80px_rgba(15,23,42,0.12)]
          backdrop-blur-xl
          sm:p-5
          dark:border-white/10
          dark:bg-[#0c1526]/90
          dark:shadow-[0_25px_80px_rgba(0,0,0,0.35)]
        "
      >
        {/* Window Header */}

        <div
          className="
            mb-5 flex items-center
            justify-between gap-3
          "
        >
          <div className="flex items-center gap-2">
            <div className="size-2.5 rounded-full bg-red-400" />
            <div className="size-2.5 rounded-full bg-amber-400" />
            <div className="size-2.5 rounded-full bg-emerald-400" />
          </div>

          <div
            className="
              flex items-center gap-2
              text-xs font-semibold
              text-slate-500 dark:text-slate-400
            "
          >
            <LayoutDashboard size={15} />
            Shop Overview
          </div>

          <div
            className="
              rounded-full bg-blue-500/10
              px-2.5 py-1 text-[10px]
              font-semibold text-blue-600
              dark:text-blue-400
            "
          >
            Preview
          </div>
        </div>

        {/* Statistics */}

        <div className="grid grid-cols-2 gap-3">
          {dashboardStats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="
                  rounded-2xl border border-slate-100
                  bg-slate-50/80 p-3
                  transition-transform duration-300
                  hover:-translate-y-1
                  sm:p-4
                  dark:border-white/[0.05]
                  dark:bg-white/[0.035]
                "
              >
                <div
                  className={`
                    mb-3 flex size-9 items-center
                    justify-center rounded-xl
                    ${stat.background} ${stat.color}
                  `}
                >
                  <Icon size={18} strokeWidth={1.8} />
                </div>

                <p
                  className="
                    text-[11px] font-medium
                    text-slate-500 sm:text-xs
                    dark:text-slate-400
                  "
                >
                  {stat.title}
                </p>

                <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                  <span
                    className="
                      text-xl font-bold tracking-tight
                      tabular-nums sm:text-2xl
                    "
                  >
                    {stat.value}
                  </span>

                  <span className="text-[10px] text-slate-400">
                    {stat.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chart */}

        <div
          className="
            mt-4 overflow-hidden rounded-2xl
            border border-slate-100
            bg-slate-50/70 p-4
            dark:border-white/[0.06]
            dark:bg-white/[0.025]
          "
        >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-semibold">
                Sales Performance
              </h3>

              <p className="mt-1 text-[11px] text-slate-500">
                Weekly sales overview
              </p>
            </div>

            <div
              className="
                flex items-center gap-1
                text-xs font-semibold text-emerald-500
              "
            >
              <TrendingUp size={14} />
              12.8%
            </div>
          </div>

          <svg
            viewBox="0 0 520 180"
            className="mt-5 h-auto w-full overflow-visible"
            role="img"
            aria-label="Sample weekly sales chart"
          >
            <defs>
              <linearGradient
                id="home-chart-gradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#3b82f6"
                  stopOpacity="0.40"
                />

                <stop
                  offset="100%"
                  stopColor="#3b82f6"
                  stopOpacity="0.01"
                />
              </linearGradient>
            </defs>

            {[20, 60, 100, 140, 175].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="520"
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.07"
                strokeDasharray="4 6"
              />
            ))}

            <path
              d="
                M 0 150
                C 30 150, 50 100, 85 112
                S 140 145, 170 92
                S 225 105, 255 68
                S 310 108, 345 50
                S 400 75, 430 30
                S 485 65, 520 8
                L 520 180
                L 0 180 Z
              "
              fill="url(#home-chart-gradient)"
            />

            <path
              d="
                M 0 150
                C 30 150, 50 100, 85 112
                S 140 145, 170 92
                S 225 105, 255 68
                S 310 108, 345 50
                S 400 75, 430 30
                S 485 65, 520 8
              "
              fill="none"
              stroke="#3b82f6"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="
                motion-safe:animate-[home-chart-draw_2s_ease-out_both]
              "
            />

            <circle
              cx="520"
              cy="8"
              r="5"
              fill="#3b82f6"
              className="motion-safe:animate-pulse"
            />
          </svg>

          <div
            className="
              mt-3 flex justify-between
              text-[10px] text-slate-400
            "
          >
            {[
              "Mon",
              "Tue",
              "Wed",
              "Thu",
              "Fri",
              "Sat",
              "Sun",
            ].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
        </div>

        <p
          className="
            mt-4 text-center text-[10px]
            text-slate-400
          "
        >
          Dashboard demonstration · Sample data only
        </p>
      </div>
    </div>
  );
}

/* =====================================================
   HERO SECTION
===================================================== */

function HomeHero() {
  return (
    <section
      className="
        relative mx-auto grid w-full
        max-w-[1600px] grid-cols-1
        items-center gap-12
        px-5 py-14
        sm:px-8 sm:py-20
        lg:grid-cols-[1fr_1.1fr]
        lg:gap-12 lg:px-12 lg:py-20
        xl:gap-20
        2xl:py-28
      "
    >
      {/* Hero Content */}

      <div className="relative z-10 min-w-0">
        <div
          className="
            mb-7 inline-flex items-center gap-2
            rounded-full border border-blue-500/15
            bg-blue-500/[0.07]
            px-3.5 py-2 text-[11px]
            font-semibold tracking-wider
            text-blue-600 dark:text-blue-400
          "
        >
          <span className="relative flex size-2">
            <span
              className="
                absolute inline-flex size-full
                rounded-full bg-blue-400 opacity-60
                motion-safe:animate-ping
              "
            />

            <span className="relative size-2 rounded-full bg-blue-500" />
          </span>

          SMART SHOP MANAGEMENT
        </div>

        <h2
          className="
            text-[46px] font-bold
            leading-[1.08] tracking-[-0.045em]
            sm:text-[64px]
            lg:text-[68px]
            xl:text-[82px]
            2xl:text-[92px]
          "
        >
          Your Shop.

          <span
            className="
              block bg-linear-to-r
              from-blue-600 via-sky-500
              to-indigo-500
              bg-clip-text text-transparent
              dark:from-blue-400
              dark:via-cyan-400
              dark:to-indigo-400
            "
          >
            Your Control.
          </span>
        </h2>

        <h3
          className="
            mt-7 text-lg font-semibold
            leading-relaxed sm:text-xl
          "
        >
          သင့်ဆိုင်အတွက် ပိုမိုကောင်းမွန်သော
          စီမံခန့်ခွဲမှုစနစ်
        </h3>

        <p
          className="
            mt-4 max-w-xl text-sm
            leading-[2.1] text-slate-500
            sm:text-base
            dark:text-slate-400
          "
        >
          အရောင်းစာရင်း၊ ကုန်ပစ္စည်းလက်ကျန်၊
          ဝန်ထမ်းများနှင့် နေ့စဉ်လုပ်ငန်းဆောင်တာများကို
          Binhlaig Shop ဖြင့် တစ်နေရာတည်းမှ
          လွယ်ကူစွာ စီမံခန့်ခွဲလိုက်ပါ။
        </p>

        {/* Hero Buttons */}

        <div
          className="
            mt-8 flex flex-wrap
            items-center gap-3
          "
        >
          <Suspense
            fallback={<ActionLink signedIn={false} />}
          >
            <HomeAction />
          </Suspense>

          <a
            href="#features"
            className="
              group inline-flex h-14
              items-center justify-center gap-2
              rounded-xl border border-slate-200
              bg-white/60 px-5
              text-sm font-semibold
              transition-all duration-300
              hover:border-blue-500/30
              hover:bg-blue-500/5
              dark:border-white/10
              dark:bg-white/[0.03]
            "
          >
            Explore Features

            <ArrowRight
              size={16}
              className="
                transition-transform
                group-hover:translate-x-1
              "
            />
          </a>
        </div>

        {/* Supported Devices */}

        <div
          className="
            mt-9 flex flex-wrap items-center
            gap-x-5 gap-y-3
            text-xs text-slate-500
            dark:text-slate-400
          "
        >
          <div className="flex items-center gap-2">
            <Monitor size={17} />
            Desktop
          </div>

          <div className="flex items-center gap-2">
            <Tablet size={17} />
            Tablet
          </div>

          <div className="flex items-center gap-2">
            <Smartphone size={17} />
            Mobile
          </div>
        </div>

        <div
          className="
            mt-5 flex items-center gap-2
            text-xs text-slate-500
            dark:text-slate-400
          "
        >
          <ShieldCheck
            size={17}
            className="text-emerald-500"
          />

          Account-protected workspace
        </div>
      </div>

      {/* Dashboard Demonstration */}

      <DashboardPreview />
    </section>
  );
}

/* =====================================================
   SHOP FEATURES
===================================================== */

const features = [
  {
    title: "POS Register",
    subtitle: "အရောင်းစနစ်",
    description:
      "Barcode နှင့် အလေးချိန်အလိုက် ကုန်ပစ္စည်းများကို လွယ်ကူမြန်ဆန်စွာ ရောင်းချနိုင်ခြင်း။",
    icon: ShoppingCart,
    color: "text-blue-500",
    background: "bg-blue-500/10",
    glow: "hover:shadow-blue-500/10",
  },
  {
    title: "Product Management",
    subtitle: "ကုန်ပစ္စည်းစီမံခန့်ခွဲမှု",
    description:
      "ကုန်ပစ္စည်း၊ အမျိုးအစား၊ ဝယ်ဈေး၊ ရောင်းဈေးနှင့် ယူနစ်များကို စီမံနိုင်ခြင်း။",
    icon: Package,
    color: "text-violet-500",
    background: "bg-violet-500/10",
    glow: "hover:shadow-violet-500/10",
  },
  {
    title: "Inventory Management",
    subtitle: "ကုန်ပစ္စည်းလက်ကျန်",
    description:
      "Stock In နှင့် ကုန်ပစ္စည်းလက်ကျန် အခြေအနေများကို စီမံနိုင်ခြင်း။",
    icon: Warehouse,
    color: "text-cyan-500",
    background: "bg-cyan-500/10",
    glow: "hover:shadow-cyan-500/10",
  },
  {
    title: "Sales Management",
    subtitle: "အရောင်းစာရင်း",
    description:
      "နေ့စဉ်ရောင်းအားနှင့် အရောင်းအဝယ်မှတ်တမ်းများကို စစ်ဆေးနိုင်ခြင်း။",
    icon: ChartNoAxesCombined,
    color: "text-emerald-500",
    background: "bg-emerald-500/10",
    glow: "hover:shadow-emerald-500/10",
  },
  {
    title: "Staff Management",
    subtitle: "ဝန်ထမ်းစီမံခန့်ခွဲမှု",
    description:
      "ဆိုင်ဝန်ထမ်းများ၏ အကောင့်နှင့် သက်ဆိုင်ရာ အချက်အလက်များကို စီမံနိုင်ခြင်း။",
    icon: Users,
    color: "text-amber-500",
    background: "bg-amber-500/10",
    glow: "hover:shadow-amber-500/10",
  },
  {
    title: "Purchase Budget & Reports",
    subtitle: "ရန်ပုံငွေနှင့် အစီရင်ခံစာ",
    description:
      "ကုန်ဝယ်ရန်ပုံငွေနှင့် ဆိုင်လုပ်ငန်း၏ အရောင်းအစီရင်ခံစာများကို စစ်ဆေးနိုင်ခြင်း။",
    icon: Wallet,
    color: "text-pink-500",
    background: "bg-pink-500/10",
    glow: "hover:shadow-pink-500/10",
  },
];

function HomeFeatures() {
  return (
    <section
      id="features"
      className="
        relative mx-auto w-full
        max-w-[1600px] scroll-mt-8
        px-5 pb-20 pt-8
        sm:px-8 lg:px-12
      "
    >
      {/* Section Heading */}

      <div className="mb-10 text-center">
        <p
          className="
            text-xs font-semibold
            tracking-[0.2em]
            text-blue-600 dark:text-blue-400
          "
        >
          POWERFUL FEATURES
        </p>

        <h2
          className="
            mt-3 text-2xl font-bold
            tracking-tight sm:text-4xl
          "
        >
          Everything your shop needs.
        </h2>

        <p
          className="
            mt-4 text-sm leading-relaxed
            text-slate-500 dark:text-slate-400
          "
        >
          သင့်ဆိုင်အတွက် လိုအပ်သော
          စီမံခန့်ခွဲမှုစနစ်များ တစ်နေရာတည်းတွင်
        </p>
      </div>

      {/* Features Grid */}

      <div
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2
          lg:grid-cols-3
          xl:gap-5
        "
      >
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <article
              key={feature.title}
              className={`
                group relative overflow-hidden
                rounded-[22px]
                border border-slate-200/70
                bg-white/70 p-6
                backdrop-blur-lg
                transition-all duration-300
                hover:-translate-y-1
                hover:border-blue-500/20
                hover:shadow-2xl
                dark:border-white/[0.07]
                dark:bg-white/[0.025]
                ${feature.glow}
              `}
            >
              <div
                className="
                  flex items-start
                  justify-between gap-3
                "
              >
                <div
                  className={`
                    flex size-12 items-center
                    justify-center rounded-2xl
                    transition-transform duration-300
                    group-hover:scale-110
                    ${feature.background}
                    ${feature.color}
                  `}
                >
                  <Icon size={25} strokeWidth={1.7} />
                </div>

                <ChevronRight
                  size={18}
                  className="
                    text-slate-300
                    transition-all duration-300
                    group-hover:translate-x-1
                    group-hover:text-blue-500
                    dark:text-slate-600
                  "
                />
              </div>

              <h3 className="mt-5 text-lg font-semibold">
                {feature.title}
              </h3>

              <p
                className={`
                  mt-2 text-xs font-medium
                  ${feature.color}
                `}
              >
                {feature.subtitle}
              </p>

              <p
                className="
                  mt-3 text-sm leading-[1.9]
                  text-slate-500
                  dark:text-slate-400
                "
              >
                {feature.description}
              </p>
            </article>
          );
        })}
      </div>

      {/* Additional Feature Information */}

      <div
        className="
          mt-7 flex flex-wrap
          justify-center gap-x-7 gap-y-3
          text-xs text-slate-500
          dark:text-slate-400
        "
      >
        <span className="flex items-center gap-2">
          <CircleCheck
            size={16}
            className="text-emerald-500"
          />
          Responsive Design
        </span>

        <span className="flex items-center gap-2">
          <Barcode
            size={17}
            className="text-blue-500"
          />
          Barcode Support
        </span>

        <span className="flex items-center gap-2">
          <ShieldCheck
            size={17}
            className="text-violet-500"
          />
          Session Authentication
        </span>
      </div>
    </section>
  );
}

/* =====================================================
   FOOTER
===================================================== */

function HomeFooter() {
  return (
    <footer
      className="
        border-t border-slate-200/70
        dark:border-white/[0.07]
      "
    >
      <div
        className="
          mx-auto flex w-full max-w-[1600px]
          flex-col items-center justify-between
          gap-5 px-5 py-7
          sm:flex-row sm:px-8 lg:px-12
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              relative size-9 overflow-hidden
              rounded-lg bg-white
            "
          >
            <Image
              src="/shopLogo.jpg"
              alt="Binhlaig Shop"
              fill
              sizes="36px"
              className="object-contain"
            />
          </div>

          <div>
            <p className="text-sm font-semibold">
              Binhlaig Shop
            </p>

            <p className="text-[11px] text-slate-500">
              Shop Management System
            </p>
          </div>
        </div>

        <p
          className="
            text-center text-xs text-slate-500
            dark:text-slate-400
          "
        >
          © 2026 Binhlaig Shop. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

/* =====================================================
   MAIN HOME PAGE
===================================================== */

export default function HomePage() {
  return (
    <div
      className="
        relative isolate min-h-dvh
        overflow-x-hidden
        bg-[#f8faff] text-slate-950
        dark:bg-[#050b19]
        dark:text-slate-100
      "
    >
      {/* Background Effects */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute inset-0
          -z-10 overflow-hidden
        "
      >
        {/* Top Right Blue Glow */}

        <div
          className="
            absolute -right-[220px] -top-[250px]
            size-[750px] rounded-full
            bg-blue-500/[0.09] blur-[120px]
            dark:bg-blue-600/[0.13]
          "
        />

        {/* Left Violet Glow */}

        <div
          className="
            absolute -left-[200px] top-[400px]
            size-[500px] rounded-full
            bg-indigo-500/[0.07] blur-[100px]
            dark:bg-indigo-600/[0.08]
          "
        />

        {/* Background Grid */}

        <div
          className="
            absolute inset-0 opacity-[0.035]
            dark:opacity-[0.05]
          "
          style={{
            backgroundImage: `
              linear-gradient(to right, #64748b 1px, transparent 1px),
              linear-gradient(to bottom, #64748b 1px, transparent 1px)
            `,
            backgroundSize: "64px 64px",
            maskImage:
              "linear-gradient(to bottom, black, transparent 85%)",
          }}
        />
      </div>

      <HomeHeader />

      <main>
        <HomeHero />
        <HomeFeatures />
      </main>

      <HomeFooter />
    </div>
  );
}