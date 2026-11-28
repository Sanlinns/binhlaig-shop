import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getShopAuth } from "@/lib/auth";

export async function requireSession() {
  const requestHeaders = await headers();

  const session = await getShopAuth().api.getSession({
    headers: requestHeaders,
  });

  if (!session) {
    redirect("/sign-in");
  }

  return session;
}