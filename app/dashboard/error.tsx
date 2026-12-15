"use client";

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
      <p role="alert">Server နှင့် ချိတ်ဆက်၍ မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။</p>
      <button className="rounded-lg bg-blue-600 px-4 py-2 text-white" onClick={reset}>ပြန်ကြိုးစားမည်</button>
      <a href="/sign-in">အကောင့်ပြန်ဝင်ရန်</a>
    </main>
  );
}
