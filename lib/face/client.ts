import type { FaceStatus } from "./types";

export async function getFaceStatus(signal?: AbortSignal): Promise<FaceStatus> {
  const response = await fetch("/api/face/status", {
    cache: "no-store", credentials: "same-origin",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
  });
  const data: unknown = await response.json();
  if (!response.ok || !data || typeof data !== "object" || !("ok" in data) || data.ok !== true) {
    throw new Error("Face ဝန်ဆောင်မှု အခြေအနေကို မရနိုင်ပါ။ ပြန်စမ်းပါ။");
  }
  return data as FaceStatus;
}
