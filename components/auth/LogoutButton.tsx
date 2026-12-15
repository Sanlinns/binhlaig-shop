"use client";
import { useState } from "react";

export default function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      const data = await response.json();
      window.location.replace(data.remoteRevoked ? "/sign-in" : "/sign-in?logout=local");
    } catch {
      setError("အကောင့်ထွက်၍ မရသေးပါ။ ပြန်ကြိုးစားပေးပါ။");
      setPending(false);
    }
  }
  return <div className="shrink-0 text-sm"><button type="button" disabled={pending} onClick={logout} className="min-h-11 rounded-lg border border-neutral-200 px-3 dark:border-white/15">{pending ? "ထွက်နေပါသည်…" : "အကောင့်ထွက်ရန်"}</button>{error && <p role="alert">{error}</p>}</div>;
}
