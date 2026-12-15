"use client";

import { useEffect, useRef } from "react";
import { PackagePlus } from "lucide-react";
import type { Product } from "@/lib/purchases/types";
import CreateProductForm, { type ProductMaster } from "@/components/products/CreateProductForm";

type Props = {
  open: boolean;
  initialMaster?: ProductMaster;
  onClose: () => void;
  onCreated: (product: Product) => void;
};

export default function CreateProductDialog({ open, initialMaster, onClose, onCreated }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const viewport = window.visualViewport;
    function resize() {
      if (!dialog) return;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const margin = 12;
      Object.assign(dialog.style, {
        width: `${Math.max(0, Math.min(width - margin * 2, width >= 768 ? 1160 : 576))}px`,
        height: `${Math.max(0, height - margin * 2)}px`,
        maxWidth: "none",
        maxHeight: "none",
        left: `${(viewport?.offsetLeft ?? 0) + width / 2}px`,
        top: `${(viewport?.offsetTop ?? 0) + height / 2}px`,
      });
    }
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-dialog-heading]")?.focus({ preventScroll: true });
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
      if (dialog.open) dialog.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <dialog ref={ref} aria-labelledby="product-dialog-heading"
      onCancel={event => event.preventDefault()}
      style={{ position: "fixed", inset: "auto", margin: 0, transform: "translate(-50%, -50%)", overflow: "hidden", padding: 0 }}
      className="overflow-hidden rounded-2xl border-0 bg-white p-0 text-neutral-950 shadow-2xl backdrop:bg-black/60 dark:bg-neutral-900 dark:text-white">
      {open && <div style={{ display: "grid", gridTemplateRows: "auto minmax(0, 1fr)", height: "100%", minHeight: 0 }} className="min-w-0">
        <header className="flex shrink-0 items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-white/10">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-500/10"><PackagePlus className="size-6 text-blue-600 dark:text-blue-400" /></div>
          <div className="min-w-0 flex-1"><h2 data-dialog-heading tabIndex={-1} id="product-dialog-heading" className="font-semibold outline-none md:text-lg">New Product</h2><p className="text-xs text-neutral-500">Binhlaig Shop · Purchase</p></div>
          <span className="hidden rounded-lg bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-600 sm:inline dark:text-blue-400">Opening Stock = 0</span>
        </header>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }} className="min-w-0">
          <CreateProductForm mode="purchase" initialMaster={initialMaster} onCancel={onClose} onCreated={product => { onCreated(product); onClose(); }} />
        </div>
      </div>}
    </dialog>
  );
}
