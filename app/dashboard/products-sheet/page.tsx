import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import SheetEditor from "@/components/sheet/SheetEditor";

async function ShopSheet() {
  const { shopId, user } = await requireSession();
  const storageKey = `shop-sheet:v1:${shopId}:${user.id}`;
  return <SheetEditor key={storageKey} storageKey={storageKey} />;
}

export default function SheetPage() {
  return (
    <Suspense fallback={<p className="p-4">Sheet ဖွင့်နေပါသည်…</p>}>
      <ShopSheet />
    </Suspense>
  );
}
