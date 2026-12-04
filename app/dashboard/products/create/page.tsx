import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { getShopAuth } from "@/lib/auth";
import {
  readSpringAccess,
  springAccessCookie,
} from "@/lib/spring-access";

import CreateProductForm from "@/components/products/CreateProductForm";

async function CreateProductContent() {
  const requestHeaders = await headers();

  const session = await getShopAuth().api.getSession({
    headers: requestHeaders,
  });

  if (!session) {
    redirect("/sign-in");
  }

  const cookieStore = await cookies();

  const value =
    cookieStore.get(springAccessCookie)?.value;

  const token =
    value &&
    readSpringAccess(
      value,
      session.session.id
    );

  if (!token) {
    redirect("/sign-in");
  }

  return <CreateProductForm />;
}

export default function CreateProductPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="mx-auto size-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />

            <p className="text-sm text-neutral-500">
              Loading Product Workspace...
            </p>
          </div>
        </div>
      }
    >
      <CreateProductContent />
    </Suspense>
  );
}