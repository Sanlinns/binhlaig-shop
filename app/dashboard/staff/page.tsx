import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import StaffDashboard from "@/components/staff/StaffDashboard";
import { loadStaff } from "@/lib/staff/server";
import { POSApiError } from "@/lib/pos/server";

async function StaffContent() {
  try {
    const staff=await loadStaff();
    return <StaffDashboard initialStaff={staff}/>;
  } catch(error) {
    if(error instanceof POSApiError&&error.status===401)redirect("/sign-in");
    return <section role="alert" className="rounded-2xl bl-surface-frame p-5 text-sm text-bl-danger">
      <h2 className="font-semibold">ဝန်ထမ်းစာရင်း ဖွင့်၍မရပါ။</h2>
      <p className="mt-2 break-words text-bl-muted">{error instanceof POSApiError?error.message:"ဝန်ထမ်းစာရင်း ရယူ၍မရပါ။"}</p>
      <Link href="/dashboard" className="mt-4 inline-flex min-h-11 items-center rounded-xl bl-field px-4 text-sm text-bl-ink">အနှစ်ချုပ်သို့ ပြန်သွားရန်</Link>
    </section>;
  }
}
function StaffLoading(){
  return <section role="status" aria-label="ဝန်ထမ်းစာရင်း ရယူနေပါသည်" className="space-y-4 text-bl-muted">
    <p className="text-sm">ဝန်ထမ်းစာရင်း ရယူနေပါသည်…</p>
    <div className="h-10 w-48 rounded-xl bg-bl-accent motion-safe:animate-pulse"/>
    <div className="grid gap-3 sm:grid-cols-3">{[0,1,2].map(i=><div key={i} className="h-32 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>)}</div>
    <div className="h-96 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>
  </section>;
}
export default function StaffPage(){
  return <Suspense fallback={<StaffLoading/>}><StaffContent/></Suspense>;
}