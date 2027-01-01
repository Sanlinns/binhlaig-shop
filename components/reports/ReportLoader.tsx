"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";
import Loading from "@/app/dashboard/reports/loading";
import type { ShopReport } from "@/lib/reports/server";
import ShopReports from "./ShopReports";

export default function ReportLoader() {
  const params = useSearchParams();
  const query = new URLSearchParams({
    days: params.get("days") || "7", end: params.get("end") || "",
  });
  return <RequestReport key={query.toString()} query={query.toString()} />;
}

function RequestReport({ query }: { query: string }) {
  const [data, setData] = useState<ShopReport | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function refresh() {
      const response = await fetch("/api/reports/overview?" + query, {
        cache: "no-store", credentials: "same-origin", signal,
        headers: { Accept: "application/json" },
      });
      if (signal.aborted) return;
      if (response.status === 401 || (response.redirected && new URL(response.url).pathname === "/sign-in")) {
        window.location.replace("/sign-in");
        return;
      }
      const result = await response.json().catch(() => null);
      if (signal.aborted) return;
      if (!response.ok || !Array.isArray(result?.days) || !result.days.length) {
        const message = response.status === 403 ? "အစီရင်ခံစာကြည့်ခွင့် မရှိပါ။"
          : response.status === 400 ? "ရက်ရွေးချယ်မှု ပြန်စစ်ပါ။"
          : "အစီရင်ခံစာ ရယူ၍မရပါ။";
        setData(null);
        setError(message + " HTTP " + response.status + " · " + (result?.code || "INVALID_RESPONSE"));
        return;
      }
      setData(result);
    }
    refresh().catch(() => {
      if (!signal.aborted) { setData(null); setError("ကွန်ရက်ချိတ်ဆက်မှု စစ်ဆေးပါ။"); }
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [query, revision]);

  
  function retry() {
    setError("");
    setBusy(true);
    setRevision(v => v + 1);
  }
  if (error) return <section role="alert" className="rounded-2xl bl-surface-frame p-5 text-bl-ink">
    <div className="flex items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bl-danger/10 text-bl-danger"><AlertCircle size={21}/></span>
      <div><h1 className="font-semibold">အစီရင်ခံစာ ဖွင့်၍မရပါ။</h1><p className="mt-2 break-words text-sm text-bl-muted">{error}</p></div>
    </div>
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bl-action px-4 text-sm font-medium" onClick={retry}><RefreshCw size={17}/> ပြန်ကြိုးစားရန်</button>
      <Link className="inline-flex min-h-11 items-center rounded-xl bl-field px-4 text-sm text-bl-blue" href="/dashboard/reports">၇ ရက်စာ ကြည့်ရန်</Link>
    </div>
  </section>;
  if (!data) return <Loading/>;
  return <ShopReports key={data.days[data.days.length-1].date} data={data} busy={busy} refresh={retry}/>;
}

