import { connection } from "next/server";
import { authErrorResponse } from "@/lib/auth";
import { getSession } from "@/lib/session";

export async function GET() {
  await connection();
  try {
    const session = await getSession();
    return Response.json(session ? { authenticated: true, user: session.user, shopId: session.shopId, businessType: session.businessType, expiresAt: session.session.expiresAt } : { authenticated: false }, {
      status: session ? 200 : 401, headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) { return authErrorResponse(error); }
}
