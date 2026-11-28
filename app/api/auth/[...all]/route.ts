import { getShopAuth } from "../../../../lib/auth";

function handler(request: Request) {
  return getShopAuth().handler(request);
}

export { handler as GET, handler as POST };