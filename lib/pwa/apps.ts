import type { Metadata } from "next";

export const pwaApps = {
  pos: {
    name: "Binhlaig POS",
    description: "ဆိုင်ငွေရှင်းစက်",
    installPath: "/install/pos",
    target: "/dashboard/pos",
    manifest: "/pwa/pos.webmanifest",
    icon: "/pwa/pos-512.png",
    appleIcon: "/pwa/pos-180.png",
    color: "#071633",
  },
  checker: {
    name: "Product Checker",
    description: "ကုန်ပစ္စည်း ဈေးနှုန်းနှင့် လက်ကျန် စစ်ဆေးရန်",
    installPath: "/install/checker",
    target: "/dashboard/products/check",
    manifest: "/pwa/checker.webmanifest",
    icon: "/pwa/checker-512.png",
    appleIcon: "/pwa/checker-180.png",
    color: "#ffffff",
  },
} as const;

export type PwaAppKind = keyof typeof pwaApps;

// Only these two fixed internal destinations are accepted after login.
export function pwaLoginDestination(value: string | null): string {
  return value === "pos" ? pwaApps.pos.target
    : value === "checker" ? pwaApps.checker.target : "/dashboard";
}

export function pwaMetadata(kind: PwaAppKind): Metadata {
  const app = pwaApps[kind];
  return {
    title: app.name,
    description: app.description,
    manifest: app.manifest,
    icons: { icon: app.icon, apple: [{ url: app.appleIcon, sizes: "180x180" }] },
    appleWebApp: { capable: true, title: app.name, statusBarStyle: "default" },
    robots: { index: false, follow: false },
  };
}
