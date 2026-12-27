"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPOSSession, POSApiError } from "@/lib/pos/server";
import { marketError, writeStore, writeStorePublication, writeProductPublication } from "@/lib/market-merchant/server";
import { validCurrency, validId, validateStore, type ActionResult, type StoreInput } from "@/lib/market-merchant/type";

async function mutate(work: (session: Awaited<ReturnType<typeof getPOSSession>>) => Promise<unknown>): Promise<ActionResult> {
  try {
    // Resolve the authenticated POS shop again for every write.
    await work(await getPOSSession());
    revalidatePath("/dashboard/online-market");
    return { ok: true };
  } catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in?expired=1");
    return { ok: false, message: marketError(error, true) };
  }
}

export async function saveMarketStore(mode: "create" | "update", input: StoreInput): Promise<ActionResult> {
  if (mode !== "create" && mode !== "update") return { ok: false, message: "လုပ်ဆောင်ချက် မှားနေပါသည်။" };
  let clean: StoreInput;
  try { clean = validateStore(input); }
  catch (error) { return { ok: false, message: error instanceof Error ? error.message : "အချက်အလက် မှားနေပါသည်။" }; }
  return mutate(async session => {
    const currency = session.currency.currencyCode;
    if (!validCurrency(currency)) throw new Error("Currency not supported");
    await writeStore(session.token, mode, clean, currency);
  });
}

export async function publishMarketStore(published: boolean): Promise<ActionResult> {
  if (typeof published !== "boolean") return { ok: false, message: "Publication state မှားနေပါသည်။" };
  return mutate(session => writeStorePublication(session.token, published));
}

export async function publishMarketProduct(id: string, published: boolean): Promise<ActionResult> {
  if (!validId(id) || typeof published !== "boolean") return { ok: false, message: "ကုန်ပစ္စည်း အချက်အလက် မှားနေပါသည်။" };
  return mutate(session => writeProductPublication(session.token, id, published));
}
