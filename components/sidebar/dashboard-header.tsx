"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Home, Package, ShoppingCart, Boxes, BarChart3, Sun, Moon, RefreshCw, ChevronDown, UserRound } from "lucide-react";
import BinhlaigLogo from "@/components/branding/BinhlaigLogo";
import LogoutButton from "@/components/auth/LogoutButton";

const primaryNav = [
  { href: "/dashboard", label: "အနှစ်ချုပ်", icon: Home },
  { href: "/dashboard/products", label: "ပစ္စည်းများ", icon: Package },
  { href: "/dashboard/sales", label: "ရောင်းချမှု", icon: ShoppingCart },
  { href: "/dashboard/inventory", label: "ကုန်လက်ကျန်", icon: Boxes },
  { href: "/dashboard/reports", label: "အစီရင်ခံစာ", icon: BarChart3 },
] as const;
const labels: Record<string,string> = {
  purchases:"ဝယ်ယူစာရင်း", new:"အသစ်", products:"ကုန်ပစ္စည်း", create:"အသစ်ထည့်ရန်",
  sales:"ရောင်းစာရင်း", inventory:"ကုန်လက်ကျန်", reports:"အစီရင်ခံစာ", settings:"ဆက်တင်များ",
  staff:"ဝန်ထမ်းများ", categories:"အမျိုးအစား", masters:"အခြေခံစာရင်းများ"
};

export default function DashboardHeader({ composing = false, onRefresh }: {composing?: boolean; onRefresh?: ()=>void} = {}) {
  const pathname = (usePathname() || "/dashboard").replace(/\/$/,"");
  const { resolvedTheme, setTheme } = useTheme();
  const NavLink = composing ? "a" : Link;
  const segments = pathname.split("/").filter(Boolean);
  const activeRoute = (href: string) => href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <header lang="my" className="relative z-30 border-b border-bl-border bg-bl-glass text-bl-ink shadow-sm backdrop-blur-xl print:hidden">
      <div className="mx-auto flex min-h-[64px] max-w-[1920px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <NavLink href="/dashboard" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-bl-blue" aria-label="Binhlaig အနှစ်ချုပ်">
          <BinhlaigLogo alt="" width={34} height={34} className="size-8 shrink-0 object-contain"/>
          <span className="text-[22px] font-bold tracking-tight leading-none sm:text-[25px]">binhlaig<span className="text-bl-blue">.</span></span>
          <span className="ml-2 hidden border-l border-bl-border pl-4 text-sm font-medium text-bl-muted 2xl:inline">Shop POS</span>
        </NavLink>
        <nav aria-label="အဓိကစာမျက်နှာများ" className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex xl:gap-2">
          {primaryNav.map(({href,label,icon:Icon})=>{
            const active=activeRoute(href);
            return <NavLink key={href} href={href} aria-current={active?"page":undefined} title={label}
              className={"flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-bl-blue "+(active?"bl-selected text-bl-blue":"text-bl-muted hover:bg-bl-accent/70 hover:text-bl-ink")}>
              <Icon size={21} strokeWidth={1.8}/><span className="hidden xl:block">{label}</span>
            </NavLink>;
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {onRefresh && <button type="button" onClick={onRefresh} aria-label="စာရင်းပြန်ရယူရန်" className="grid size-10 place-items-center rounded-xl hover:bg-bl-accent focus-visible:outline-2 focus-visible:outline-bl-blue"><RefreshCw size={19}/></button>}
          <div role="group" aria-label="အရောင်ပုံစံ" className="flex shrink-0 items-center gap-0.5 rounded-full bl-field p-0.5">
            <button type="button" onClick={()=>setTheme("light")} aria-label="အလင်းပုံစံ" aria-pressed={resolvedTheme==="light"} className="grid h-9 w-10 place-items-center rounded-full bl-selected text-bl-blue dark:bg-none dark:shadow-none dark:text-bl-muted"><Sun size={19}/></button>
            <button type="button" onClick={()=>setTheme("dark")} aria-label="အမှောင်ပုံစံ" aria-pressed={resolvedTheme==="dark"} className="grid h-9 w-10 place-items-center rounded-full text-bl-muted dark:bl-selected dark:text-bl-blue"><Moon size={19}/></button>
          </div>
          {!composing && <details className="relative">
            <summary aria-label="အကောင့် မီနူး" className="flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full px-1 hover:bg-bl-accent [&::-webkit-details-marker]:hidden">
              <span className="grid size-8 place-items-center rounded-full bl-selected"><UserRound size={18}/></span><ChevronDown size={14} className="hidden sm:block"/>
            </summary>
            <div className="absolute right-0 top-12 grid w-56 gap-1 rounded-2xl border border-bl-border bg-bl-surface p-2 text-sm shadow-xl">
              <Link href="/dashboard/settings" className="rounded-xl p-3 hover:bg-bl-accent">ဆက်တင်များ</Link>
              <LogoutButton/>
            </div>
          </details>}
        </div>
      </div>
      {pathname!=="/dashboard" && <nav aria-label="စာမျက်နှာလမ်းကြောင်း" className="mx-auto flex max-w-[1920px] min-w-0 items-center gap-1.5 px-4 pb-2 text-xs text-bl-muted sm:px-6 lg:px-8 xl:hidden">
        {segments.map((part,i)=><span className="flex min-w-0 items-center gap-1.5" key={i}>{i>0&&<span aria-hidden="true">/</span>}<span className="truncate">{i===0?"အနှစ်ချုပ်":labels[part]??part}</span></span>)}
      </nav>}
    </header>
  );
}
