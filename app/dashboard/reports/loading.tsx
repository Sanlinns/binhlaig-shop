export default function Loading() {
  return <section role="status" aria-label="အစီရင်ခံစာ ရယူနေပါသည်" className="space-y-4 text-bl-muted">
    <p className="text-sm">အရောင်းစာရင်း တွက်ချက်နေပါသည်…</p>
    <div className="h-10 w-48 rounded-xl bg-bl-accent motion-safe:animate-pulse"/>
    <div className="h-16 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[0,1,2,3].map(i=><div key={i} className="h-32 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>)}
    </div>
    <div className="h-96 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>
    <div className="grid gap-4 lg:grid-cols-2"><div className="h-56 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/><div className="h-56 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/></div>
  </section>;
}
