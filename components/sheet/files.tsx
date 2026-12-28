type PermissionCheck = (options: { mode: "read" | "readwrite" }) => Promise<PermissionState>;

export type LocalHandle = FileSystemFileHandle & {
  queryPermission?: PermissionCheck;
  requestPermission?: PermissionCheck;
};

export async function ensurePermission(handle: LocalHandle, writable: boolean) {
  if (!handle) return false;

  const opts = { mode: writable ? "readwrite" : "read" } as const;

  if (handle.queryPermission) {
    const q = await handle.queryPermission(opts);
    if (q === "granted") return true;
  }

  if (handle.requestPermission) {
    const r = await handle.requestPermission(opts);
    return r === "granted";
  }

  // fallback
  return true;
}