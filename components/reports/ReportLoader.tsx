"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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
        setError(message + " HTTP " + response.status + " · " + (result?.code || "INVALID_RESPONSE"));
        return;
      }
      setData(result);
    }
    refresh().catch(() => {
      if (!signal.aborted) setError("ကွန်ရက်ချိတ်ဆက်မှု စစ်ဆေးပါ။");
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [query, revision]);

  
  function retry() {
    setError("");
    setBusy(true);
    setRevision(v => v + 1);
  }
  if (error) return <div role="alert" className="space-y-4 p-6">
    <p>{error}</p>
    <button className="rounded-xl bg-indigo-600 px-4 py-3 text-white" onClick={retry}>ပြန်ကြိုးစားရန်</button>
    <a className="ml-4 underline" href="/dashboard/reports">၇ ရက်စာ ကြည့်ရန်</a>
  </div>;
  if (!data) return <p className="p-6" role="status">အရောင်းစာရင်း ရယူနေပါသည်…</p>;
  return <ShopReports key={data.days[data.days.length-1].date} data={data} busy={busy} refresh={retry}/>;
}
