"use client";

import { Moon, Sun } from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const labels: Record<string, string> = {
  products: "ကုန်ပစ္စည်း",
  purchases: "ဝယ်စာရင်း",
  sales: "ရောင်းစာရင်း",
  categories: "အမျိုးအစား",
  reports: "အစီရင်ခံစာ",
  new: "အသစ်",
};

export default function DashboardHeader() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = parts.map((part, index) => ({
    href: "/" + parts.slice(0, index + 1).join("/"),
    label: index === 0 ? "Dashboard" : labels[part] ?? part,
  }));

  return (
    <header className="flex w-full items-center justify-between gap-4 bg-white px-4 py-3 text-neutral-950 sm:px-6 lg:px-8 dark:bg-neutral-950 dark:text-neutral-50">
      <Breadcrumb aria-label="စာမျက်နှာလမ်းကြောင်း" className="min-w-0">
        <BreadcrumbList className="m-0 list-none p-0 text-neutral-600 dark:text-neutral-400">
          {crumbs.flatMap(({ href, label }, index) => [
            ...(index > 0 ? [<BreadcrumbSeparator key={href + "-separator"} />] : []),
            <BreadcrumbItem key={href}>
              {index === crumbs.length - 1
                ? <BreadcrumbPage className="text-neutral-950 dark:text-neutral-50">{label}</BreadcrumbPage>
                : <BreadcrumbLink href={href} className="hover:text-neutral-950 dark:hover:text-white">{label}</BreadcrumbLink>}
            </BreadcrumbItem>,
          ])}
        </BreadcrumbList>
      </Breadcrumb>
      <LogoutButton />
      <button
        type="button"
        aria-label="အလင်း / အမှောင် ပြောင်းရန်"
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-white/15 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <Moon aria-hidden="true" className="size-4 dark:hidden" />
        <Sun aria-hidden="true" className="hidden size-4 dark:block" />
        <span className="hidden sm:inline dark:sm:hidden">Dark</span>
        <span className="hidden dark:sm:inline">Light</span>
      </button>
    </header>
  );
}
