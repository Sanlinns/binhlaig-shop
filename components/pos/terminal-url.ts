export function terminalUrl(path: string) {
  if (typeof window === "undefined" || !/^\/share\/pos\/?$/.test(window.location.pathname)) return path;
  const actions: Record<string, string> = {
    "/api/pos/staff/login": "login", "/api/pos/staff/logout": "logout",
    "/api/pos/staff/session": "session", "/api/pos/staff/activity": "activity",
    "/api/pos/products": "products", "/api/pos/checkout": "checkout",
    "/api/settings/receipt": "receipt"
  };
  if (!actions[path]) throw new Error("Unknown POS operation");
  return "/api/shared-pos/" + actions[path];
}
