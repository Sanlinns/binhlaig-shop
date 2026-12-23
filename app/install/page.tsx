import Image from "next/image";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { pwaApps } from "@/lib/pwa/apps";

export const metadata = { title: "Install Binhlaig Apps", robots: { index: false, follow: false } };

export default function InstallAppsPage() {
  return <main className="min-h-dvh bg-neutral-50 p-5 text-neutral-950 dark:bg-neutral-950 dark:text-white">
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <a href="/dashboard/settings" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-blue-600 dark:text-blue-400"><ArrowLeft size={20}/> Settings</a>
      <div><h1 className="text-3xl font-semibold">Binhlaig Apps</h1><p className="mt-2 leading-7 text-neutral-500 dark:text-neutral-400">Tablet Home Screen မှ အသုံးပြုရန် App ရွေးပါ။</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.values(pwaApps).map(app => <a key={app.installPath} href={app.installPath} className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm hover:border-blue-400 dark:border-white/10 dark:bg-neutral-900">
          <Image src={app.icon} alt="" width={88} height={88} className="rounded-2xl"/>
          <div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">{app.name}</h2><p className="mt-1 text-sm leading-6 text-neutral-500">{app.description}</p></div><ArrowUpRight className="shrink-0 text-blue-500" size={20}/></div>
          <span className="font-medium text-blue-600 dark:text-blue-400">Install App</span>
        </a>)}
      </div>
    </div>
  </main>;
}
