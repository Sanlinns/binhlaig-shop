import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { loadStaff } from "@/lib/staff/server";
import { POSApiError } from "@/lib/pos/server";
import StaffCardPage from "@/components/staff/StaffCardPage";

type Props={searchParams:Promise<{staffId?:string}>};

async function StaffCardContent({searchParams}:Props) {
  try {
    const params=await searchParams;
    const staff=await loadStaff();
    const members=staff.filter(item=>item.status==="ACTIVE"&&typeof item.staffId==="number"&&Number.isSafeInteger(item.staffId)&&item.staffId>0)
      .map(item=>({id:item.id,staffId:item.staffId!,fullName:item.fullName,role:item.role,branch:item.branch,status:item.status,imageUrl:item.imageUrl}));
    return <StaffCardPage initialStaff={members} initialStaffId={params.staffId||""}/>;
  } catch(error) {
    if(error instanceof POSApiError&&error.status===401)redirect("/sign-in");
    return <section role="alert" className="rounded-2xl bl-surface-frame p-5 text-sm text-bl-danger">
      <h2 className="font-semibold">ဝန်ထမ်းကတ်စာမျက်နှာ ဖွင့်၍မရပါ။</h2>
      <p className="mt-2 break-words text-bl-muted">{error instanceof POSApiError?error.message:"ဝန်ထမ်းအချက်အလက် ရယူ၍မရပါ။"}</p>
      <Link href="/dashboard/staff" className="mt-4 inline-flex min-h-11 items-center rounded-xl bl-field px-4 text-sm text-bl-ink">ဝန်ထမ်းစာရင်းသို့ ပြန်သွားရန်</Link>
    </section>;
  }
}

function Loading() {
  return <section role="status" aria-label="ဝန်ထမ်းကတ် ပြင်ဆင်နေပါသည်" className="space-y-4 text-bl-muted">
    <p className="text-sm">ဝန်ထမ်းကတ် ပြင်ဆင်နေပါသည်…</p>
    <div className="h-10 w-56 rounded-xl bg-bl-accent motion-safe:animate-pulse"/>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"><div className="h-80 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/><div className="h-96 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/></div>
  </section>;
}

export default function Page(props:Props){
  return <Suspense fallback={<Loading/>}><StaffCardContent {...props}/></Suspense>;
}