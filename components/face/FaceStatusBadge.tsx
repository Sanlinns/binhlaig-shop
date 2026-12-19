export default function FaceStatusBadge({ registered = null }: { registered?: boolean | null }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs ${registered === true ? "bg-green-500/10 text-green-700 dark:text-green-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>Face status: {registered === null ? "မသိရသေးပါ" : registered ? "မှတ်ပုံတင်ထားသည်" : "မှတ်ပုံမတင်ရသေးပါ"}</span>;
}
