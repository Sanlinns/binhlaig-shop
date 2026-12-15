"use client";
import { useSearchParams } from "next/navigation";

export default function SessionNotice() {
  const params = useSearchParams();
  if (params.get("expired") === "1") return <p role="status" className="binhlaig-sign-in-error">Session သက်တမ်းကုန်ဆုံးပါပြီ။ အကောင့်ပြန်ဝင်ပေးပါ။</p>;
  if (params.get("logout") === "local") return <p role="status" className="binhlaig-sign-in-error">ဤစက်မှ ထွက်ပြီးပါပြီ။ Server မှ Session ပိတ်သိမ်းမှုကို အတည်မပြုနိုင်သေးပါ။</p>;
  return null;
}
