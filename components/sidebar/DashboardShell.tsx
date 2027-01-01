"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import { motion, useReducedMotion } from "motion/react";
import { RefreshCw, Sun, Moon, Menu } from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";

type Props = { children: ReactNode; header: ReactNode; dock: ReactNode };

function purchaseAction(action: "refresh" | "payments" | "suppliers" | "history") {
  window.dispatchEvent(new CustomEvent("binhlaig:purchase-navigation", { detail: action }));
}

function PurchaseWaves() {
  const reduce = useReducedMotion();
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
    <motion.svg viewBox="0 0 1536 180" preserveAspectRatio="none"
      className="absolute -top-5 right-0 h-[clamp(90px,13vw,180px)] w-full dark:hidden"
      animate={reduce ? undefined : { x: [0, 14, 0], y: [0, 6, 0] }}
      transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}>
      <defs>
        <linearGradient id="bl-top-blue"><stop stopColor="#c0cff7" stopOpacity="0"/><stop offset=".65" stopColor="#86abf4" stopOpacity=".65"/><stop offset="1" stopColor="#b2bafa" stopOpacity=".1"/></linearGradient>
        <linearGradient id="bl-top-purple"><stop stopColor="#c4b6fa" stopOpacity="0"/><stop offset=".8" stopColor="#b6a2f5" stopOpacity=".48"/><stop offset="1" stopColor="#c9b9fa" stopOpacity=".2"/></linearGradient>
      </defs>
      <path d="M 680 0 H 1536 V 130 C 1240 200 1095 112 935 36 C 835 -8 775 2 680 0Z" fill="url(#bl-top-blue)"/>
      <path d="M 870 0 C 992 93 1105 116 1230 55 C 1322 11 1380 7 1536 7 V 180 C 1405 165 1267 139 1121 110 C 1020 90 925 26 870 0Z" fill="url(#bl-top-purple)"/>
    </motion.svg>
    <motion.svg viewBox="0 0 1536 150" preserveAspectRatio="none"
      className="absolute -bottom-2 left-0 h-[clamp(85px,11vw,155px)] w-full dark:hidden"
      animate={reduce ? undefined : { x: [0, -15, 0], y: [0, -6, 0] }}
      transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}>
      <defs>
        <linearGradient id="bl-bottom-blue"><stop stopColor="#76b6f6" stopOpacity=".45"/><stop offset=".42" stopColor="#9aa7ec" stopOpacity=".18"/><stop offset="1" stopColor="#82a8f7" stopOpacity=".65"/></linearGradient>
        <linearGradient id="bl-bottom-purple"><stop stopColor="#aebbf3" stopOpacity=".35"/><stop offset=".5" stopColor="#b7b6f6" stopOpacity=".1"/><stop offset="1" stopColor="#ac94ee" stopOpacity=".58"/></linearGradient>
      </defs>
      <path d="M0 17 C180 25 245 153 490 121 S850 80 1100 118 S1430 33 1536 38 V150 H0Z" fill="url(#bl-bottom-blue)"/>
      <path d="M0 77 C200 9 285 13 465 98 S810 146 1080 104 S1370 -5 1536 15 V150 H0Z" fill="url(#bl-bottom-purple)"/>
      <path d="M0 51 C250 83 342 129 530 133 S845 98 1095 147 S1370 64 1536 31 V150 H0Z" fill="url(#bl-bottom-blue)" opacity=".55"/>
    </motion.svg>

    {/* Dark glass: luminous edges with deep, translucent fills.
        Each ribbon is decorative; it never intercepts a pointer. */}
    <motion.svg viewBox="0 0 1585 180" preserveAspectRatio="none"
      className="absolute -top-3 -right-5 hidden h-[clamp(110px,12vw,190px)] w-[calc(100%+40px)] dark:block"
      animate={reduce ? undefined : { y: [0, 5, 0] }}
      transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}>
      <defs>
        <linearGradient id="bl-night-top-blue" x1="0" y1="0" x2=".7" y2="1">
          <stop stopColor="#0b1527" stopOpacity="0"/>
          <stop offset=".45" stopColor="#17367a" stopOpacity=".65"/>
          <stop offset=".75" stopColor="#153d9e" stopOpacity=".75"/>
          <stop offset="1" stopColor="#071325" stopOpacity="0"/>
        </linearGradient>
        <linearGradient id="bl-night-top-violet" x1="0" y1="0" x2=".45" y2="1">
          <stop stopColor="#0b1527" stopOpacity="0"/>
          <stop offset=".47" stopColor="#35236d" stopOpacity=".68"/>
          <stop offset=".8" stopColor="#4c36ac" stopOpacity=".48"/>
          <stop offset="1" stopColor="#101936" stopOpacity="0"/>
        </linearGradient>
        <linearGradient id="bl-night-top-edge" x1="0" y1="0" x2="1" y2=".12">
          <stop stopColor="#446af9" stopOpacity="0"/>
          <stop offset=".32" stopColor="#376aff" stopOpacity=".8"/>
          <stop offset=".58" stopColor="#6c96ff" stopOpacity=".95"/>
          <stop offset=".78" stopColor="#935af2" stopOpacity=".85"/>
          <stop offset="1" stopColor="#6e55f4" stopOpacity="0"/>
        </linearGradient>
        <filter id="bl-night-top-glow" x="-30%" y="-80%" width="160%" height="260%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
      </defs>
      <path d="M730 0 H1585 V154 C1414 171 1211 162 1045 82 C927 25 858 8 730 0Z" fill="url(#bl-night-top-violet)"/>
      <path d="M860 0 H1585 V110 C1420 102 1304 69 1196 58 C1057 42 992 16 960 0Z" fill="url(#bl-night-top-blue)"/>
      <path d="M845 0 C938 9 989 55 1062 98 S1240 172 1350 168" fill="none" stroke="url(#bl-night-top-edge)" strokeWidth="10" opacity=".6" filter="url(#bl-night-top-glow)"/>
      <path d="M845 0 C938 9 989 55 1062 98 S1240 172 1350 168" fill="none" stroke="url(#bl-night-top-edge)" strokeWidth="1.15"/>
      <path d="M960 0 C1105 83 1160 57 1300 8 C1430 -33 1496 -5 1585 22" fill="none" stroke="url(#bl-night-top-edge)" strokeWidth="14" opacity=".55" filter="url(#bl-night-top-glow)"/>
      <path d="M960 0 C1105 83 1160 57 1300 8 C1430 -33 1496 -5 1585 22" fill="none" stroke="url(#bl-night-top-edge)" strokeWidth="1.3"/>
    </motion.svg>

    <motion.svg viewBox="0 0 1585 152" preserveAspectRatio="none"
      className="absolute -bottom-2 -left-5 hidden h-[clamp(100px,10vw,165px)] w-[calc(100%+40px)] dark:block"
      animate={reduce ? undefined : { y: [0, -5, 0] }}
      transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}>
      <defs>
        <linearGradient id="bl-night-bottom-blue" x1="0" y1="0" x2=".1" y2="1">
          <stop stopColor="#164cb8" stopOpacity=".8"/>
          <stop offset=".36" stopColor="#102c65" stopOpacity=".65"/>
          <stop offset="1" stopColor="#081426" stopOpacity=".25"/>
        </linearGradient>
        <linearGradient id="bl-night-bottom-violet" x1="0" y1="0" x2=".1" y2="1">
          <stop stopColor="#5736ae" stopOpacity=".7"/>
          <stop offset=".43" stopColor="#211c56" stopOpacity=".62"/>
          <stop offset="1" stopColor="#081426" stopOpacity=".12"/>
        </linearGradient>
        <linearGradient id="bl-night-bottom-blue-edge">
          <stop stopColor="#3b88ff" stopOpacity=".95"/>
          <stop offset=".15" stopColor="#396dff" stopOpacity=".85"/>
          <stop offset=".38" stopColor="#2b46a2" stopOpacity="0"/>
          <stop offset=".62" stopColor="#2b46a2" stopOpacity="0"/>
          <stop offset=".86" stopColor="#5879ff" stopOpacity=".9"/>
          <stop offset="1" stopColor="#3276f9" stopOpacity=".8"/>
        </linearGradient>
        <linearGradient id="bl-night-bottom-violet-edge">
          <stop stopColor="#4165f0" stopOpacity=".05"/>
          <stop offset=".15" stopColor="#8371ff" stopOpacity=".82"/>
          <stop offset=".39" stopColor="#7657df" stopOpacity="0"/>
          <stop offset=".61" stopColor="#7657df" stopOpacity="0"/>
          <stop offset=".86" stopColor="#9462fb" stopOpacity=".95"/>
          <stop offset="1" stopColor="#6749d9" stopOpacity=".1"/>
        </linearGradient>
        <filter id="bl-night-bottom-glow" x="-30%" y="-80%" width="160%" height="260%">
          <feGaussianBlur stdDeviation="6"/>
        </filter>
      </defs>
      <path d="M0 92 C190 4 269 16 410 65 S600 140 795 152 C1050 145 1190 12 1388 22 C1470 16 1530 44 1585 62 V152 H0Z" fill="url(#bl-night-bottom-violet)"/>
      <path d="M0 92 C190 4 269 16 410 65 S600 140 795 152 C1050 145 1190 12 1388 22 C1470 16 1530 44 1585 62" fill="none" stroke="url(#bl-night-bottom-violet-edge)" strokeWidth="15" filter="url(#bl-night-bottom-glow)" opacity=".62"/>
      <path d="M0 92 C190 4 269 16 410 65 S600 140 795 152 C1050 145 1190 12 1388 22 C1470 16 1530 44 1585 62" fill="none" stroke="url(#bl-night-bottom-violet-edge)" strokeWidth="1.1"/>
      <path d="M0 8 C170 29 222 101 402 116 C585 143 681 136 795 152 C1090 153 1289 82 1585 30 V152 H0Z" fill="url(#bl-night-bottom-blue)"/>
      <path d="M0 8 C170 29 222 101 402 116 C585 143 681 136 795 152 C1090 153 1289 82 1585 30" fill="none" stroke="url(#bl-night-bottom-blue-edge)" strokeWidth="14" opacity=".85" filter="url(#bl-night-bottom-glow)"/>
      <path d="M0 8 C170 29 222 101 402 116 C585 143 681 136 795 152 C1090 153 1289 82 1585 30" fill="none" stroke="url(#bl-night-bottom-blue-edge)" strokeWidth="1.2"/>
    </motion.svg>
  </div>;
}

function PurchaseShell({ children, dock, composing = false, products = false }: Props & { composing?: boolean; products?: boolean }) {
  const NavLink = composing ? "a" : Link;
  const { setTheme } = useTheme();
  const router = useRouter();
  return <div className="relative isolate min-h-dvh w-full overflow-x-clip bg-[#dbe8fb] text-[#101e37] dark:bg-[#0b1527] dark:text-[#f0f4fc] [background:radial-gradient(ellipse_at_84%_6%,#dfd9fa_0%,transparent_48%),linear-gradient(110deg,#d8e8fc,#e0e9fa_58%,#dbe6fb)] dark:[background:radial-gradient(ellipse_at_18%_45%,#0d1a2d_0%,transparent_70%),linear-gradient(120deg,#0b1527_0%,#0b1627_55%,#091322_100%)]">
    <PurchaseWaves />
    <header lang="my" className="relative flex min-h-[54px] items-center justify-between gap-3 border-b border-[#a4b7d7] px-4 sm:px-8 dark:border-[#40536f]">
      <nav className="flex min-w-0 items-center gap-4 font-[Georgia,serif] sm:gap-12">
        <NavLink href="/dashboard" className="text-[26px] font-bold tracking-tight">binhlaig.</NavLink>
        <NavLink href="/dashboard" className="hidden text-base hover:text-blue-700 sm:block dark:hover:text-blue-300">အနှစ်ချုပ်</NavLink>
        <NavLink href={products ? "/dashboard/products" : "/dashboard/purchases"} aria-current={composing ? undefined : "page"} className="relative flex min-h-[54px] items-center text-sm font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-[#084cf3] dark:after:bg-[#77b9ff] sm:text-base">{products ? "ကုန်ပစ္စည်း" : "ဝယ်ယူစာရင်း"}</NavLink>
      </nav>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {!composing && <button type="button" aria-label={products ? "ပစ္စည်းစာရင်း ပြန်ရယူရန်" : "ဝယ်ယူစာရင်း ပြန်ရယူရန်"} onClick={() => products ? router.refresh() : purchaseAction("refresh")} className="grid size-10 place-items-center rounded-full hover:bg-white/50 dark:hover:bg-white/10"><RefreshCw size={20}/></button>}
        <div className="flex rounded-full border border-white/40 bg-white/30 p-0.5 dark:border-[#40536f]/70 dark:bg-[#101f32]" aria-label="အရောင်ပုံစံ">
          <button type="button" aria-label="အလင်းပုံစံ" onClick={() => setTheme("light")} className="grid size-8 place-items-center rounded-full bg-white/80 text-amber-600 dark:bg-transparent dark:text-[#d4e2f4]"><Sun size={17}/></button>
          <button type="button" aria-label="အမှောင်ပုံစံ" onClick={() => setTheme("dark")} className="grid size-8 place-items-center rounded-full text-slate-900 dark:bg-[#4b64cf] dark:text-white dark:shadow-[0_0_12px_#6575ff75]"><Moon size={17}/></button>
        </div>
        {!composing && <details className="relative z-50">
          <summary aria-label="အကောင့်နှင့် မီနူး" className="grid size-9 cursor-pointer list-none place-items-center rounded-full hover:bg-white/50 dark:hover:bg-white/10 [&::-webkit-details-marker]:hidden"><Menu size={20}/></summary>
          <div className="absolute right-0 top-11 grid w-52 gap-2 rounded-xl border border-[#a4b7d7] bg-[#eff4ff] p-3 text-sm shadow-xl dark:border-[#40536f] dark:bg-[#132237]">
            <Link href="/dashboard/settings" className="rounded-lg p-2 hover:bg-blue-100 dark:hover:bg-slate-800">ဆက်တင်များ</Link>
            <LogoutButton />
          </div>
        </details>}
      </div>
    </header>
    <main className="relative mx-auto min-w-0 max-w-[1920px] px-4 pt-5 pb-32 sm:px-[26px] sm:pt-[22px]">{children}</main>
    {/* Reuse the original dashboard layout navigation on both purchase routes. */}
    {dock}
  </div>;
}

export default function DashboardShell(props: Props) {
  const pathname = usePathname();
  const {children, header, dock} = props;
  if (pathname === "/dashboard/products/check" || pathname === "/dashboard/pos" || pathname.startsWith("/dashboard/pos/")) {
    return <div className="relative h-dvh w-full min-w-0 overflow-hidden bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">{children}</div>;
  }
  if (pathname === "/dashboard/products" || pathname === "/dashboard/products/") return <PurchaseShell {...props} products/>;
  if (pathname === "/dashboard/purchases/new" || pathname === "/dashboard/purchases/new/") return <PurchaseShell {...props} composing/>;
  if (pathname === "/dashboard/purchases" || pathname === "/dashboard/purchases/") return <PurchaseShell {...props}/>;
  return <div className="relative min-h-dvh">{header}<main className="min-w-0 p-4 pb-28">{children}</main>{dock}</div>;
}
