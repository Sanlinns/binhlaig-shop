"use client";

export default function ReportError({ reset }: { reset: () => void }) {
  return <div role="alert" className="m-5 rounded-2xl border p-6">
    <p>အစီရင်ခံစာ ဖွင့်၍မရပါ။ ဆာဗာချိတ်ဆက်မှုနှင့် အရောင်းဒေတာကို စစ်ဆေးပါ။</p>
    <button className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 text-white" onClick={reset}>
      ပြန်ကြိုးစားရန်
    </button>
  </div>;
}
