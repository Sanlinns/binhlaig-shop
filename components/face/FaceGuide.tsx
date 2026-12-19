import type { FaceGuidance } from "@/lib/face/types";

const messages: Record<FaceGuidance, string> = {
  none: "မျက်နှာ မတွေ့ပါ။ ကင်မရာကို တည့်တည့်ကြည့်ပေးပါ။",
  multiple: "မျက်နှာတစ်ခုထက်ပို တွေ့ရှိပါသည်။ တစ်ဦးတည်းသာ နေပေးပါ။",
  outside: "မျက်နှာကို ဘောင်အတွင်းထားပေးပါ။",
  close: "ကင်မရာမှ အနည်းငယ် ခွာပေးပါ။",
  far: "ကင်မရာနှင့် အနည်းငယ် နီးပေးပါ။",
  dark: "အလင်းရောင် လုံလောက်အောင် ပြုလုပ်ပေးပါ။",
  moving: "မျက်နှာကို ငြိမ်ငြိမ်ထားပေးပါ။",
  steady: "မျက်နှာကို ငြိမ်ငြိမ်ထားပေးပါ။",
  ready: "မျက်နှာအနေအထား သင့်လျော်ပါသည်။",
};

export default function FaceGuide({ status, progress }: { status: FaceGuidance; progress: number }) {
  return <div className="space-y-3 text-center">
    <p role="status" aria-live="polite" className="text-sm leading-7 text-cyan-100">{messages[status]}</p>
    <div role="progressbar" aria-label="မျက်နှာအနေအထား" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="mx-auto h-1.5 max-w-sm overflow-hidden rounded-full bg-white/10">
      <div className="h-full bg-cyan-400 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${progress * 100}%` }} />
    </div>
  </div>;
}
