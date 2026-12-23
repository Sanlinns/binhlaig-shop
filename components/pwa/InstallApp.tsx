"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Download, Loader2, PlusSquare, Share } from "lucide-react";
import { pwaApps, type PwaAppKind } from "@/lib/pwa/apps";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallApp({ kind }: { kind: PwaAppKind }) {
  const app = pwaApps[kind];
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef<AbortController | null>(null);

  const launch = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort("timeout"), 15000);
    setBusy(true);
    setMessage("");
    try {
      // Let the existing session endpoint and proxy refresh authentication.
      const response = await fetch("/api/auth/session", {
        cache: "no-store", credentials: "same-origin", signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        window.location.replace(`/sign-in?next=${kind}`);
        return;
      }
      if (!response.ok) throw new Error("session");
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (data.authenticated !== true) {
        window.location.replace(`/sign-in?next=${kind}`);
        return;
      }
      window.location.replace(app.target);
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") {
        setMessage("အင်တာနက် သို့မဟုတ် Server ချိတ်ဆက်မှုကို စစ်ပြီး ပြန်ဖွင့်ပါ။");
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }, [app.target, kind]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => { setPrompt(null); setInstalled(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Safari may open the installation page itself rather than start_url.
    const timer = window.setTimeout(() => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const auto = new URLSearchParams(window.location.search).get("launch") === "1";
      if (standalone) setInstalled(true);
      if (standalone || auto) void launch();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      const controller = request.current;
      request.current = null;
      controller?.abort();
    };
  }, [launch]);

  async function install() {
    if (!prompt) return;
    setMessage("");
    setPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "dismissed") setMessage("Browser menu မှ တစ်ဆင့် ပြန်လည် Install လုပ်နိုင်ပါသည်။");
    } catch {
      setMessage("Browser menu မှ Add to Home Screen ကို ရွေးပါ။");
    }
  }

  return (
    <main className="min-h-dvh bg-neutral-50 px-4 py-8 text-neutral-950 dark:bg-neutral-950 dark:text-white">
      <div className="mx-auto max-w-lg space-y-4">
        <a href="/install" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-blue-600 dark:text-blue-400"><ArrowLeft size={18}/> Apps</a>
        <section className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-neutral-900">
          <div className="flex items-center gap-4">
            <Image src={app.icon} alt="" width={88} height={88} className="size-[88px] shrink-0 rounded-2xl border border-neutral-200 dark:border-white/10" priority/>
            <div><h1 className="text-2xl font-semibold">{app.name}</h1><p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">{app.description}</p></div>
          </div>
          <button type="button" disabled={busy} onClick={() => void launch()} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {busy ? <Loader2 size={20} className="animate-spin"/> : <ArrowUpRight size={20}/>}
            {busy ? "ဖွင့်နေပါသည်…" : "Open App"}
          </button>
          {!installed && prompt && <button type="button" onClick={() => void install()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"><Download size={19}/> Install App</button>}
          {message && <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm leading-6 text-amber-800 dark:text-amber-200">{message}</p>}
          {installed ? <p role="status" className="text-sm text-neutral-500 dark:text-neutral-400">App mode · Internet connection required</p> :
            <div className="space-y-4 border-t border-neutral-200 pt-4 dark:border-white/10">
              <h2 className="font-semibold">Home Screen မှာ ထည့်သွင်းရန်</h2>
              <div className="space-y-2 text-sm leading-6">
                <div className="flex gap-3"><Share size={20} className="mt-1 shrink-0 text-blue-500"/><p>iPad Safari မှာ Share ကိုနှိပ်ပါ။</p></div>
                <div className="flex gap-3"><PlusSquare size={20} className="mt-1 shrink-0 text-blue-500"/><p>Add to Home Screen ရွေးပြီး Open as Web App ပေါ်လျှင် ဖွင့်ထားပါ။ ထို့နောက် Add နှိပ်ပါ။</p></div>
                <p className="rounded-xl bg-neutral-100 p-3 text-neutral-600 dark:bg-white/5 dark:text-neutral-300">Android / Chrome: Browser menu → Install app သို့မဟုတ် Add to Home screen.</p>
              </div>
            </div>}
        </section>
        <p className="text-center text-xs leading-6 text-neutral-500">အရောင်းနှင့် လက်ကျန်အချက်အလက်များအတွက် Internet လိုအပ်ပါသည်။</p>
      </div>
    </main>
  );
}
