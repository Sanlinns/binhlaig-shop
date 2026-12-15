import { connection } from "next/server";
import { getShopAuth } from "../../../../lib/auth";

async function handler(request: Request) {
  await connection();

  return getShopAuth().handler(request);
}

export { handler as GET, handler as POST };