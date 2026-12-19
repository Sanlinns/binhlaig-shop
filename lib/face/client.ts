import { FACE_UNAVAILABLE, type FaceStatus } from "./types";

export class FaceClientError extends Error {
  constructor(message: string, public code: string, public status: number) { super(message); }
}
async function faceRequest(path: string, options: RequestInit = {}, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(`/api/face/${path}`, {
      ...options, cache: "no-store", credentials: "same-origin",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(35_000)]) : AbortSignal.timeout(35_000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
    throw new FaceClientError(timeout ? "ချိတ်ဆက်မှု အချိန်ကြာမြင့်နေပါသည်။ ပြန်စမ်းပါ။" : "ချိတ်ဆက်၍ မရပါ။ အင်တာနက်ကို ပြန်စစ်ပါ။", timeout ? "CONNECTION_TIMEOUT" : "SERVER_CONNECTION_ERROR", timeout ? 504 : 503);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true || !response.ok) {
    const code = data && typeof data === "object" && "code" in data && typeof data.code === "string" ? data.code : "FACE_INVALID_RESPONSE";
    const message = data && typeof data === "object" && "message" in data && typeof data.message === "string" ? data.message : FACE_UNAVAILABLE;
    throw new FaceClientError(message, code, response.status);
  }
  return data;
}
export async function getFaceStatus(signal?: AbortSignal, staffId?: number): Promise<FaceStatus> {
  const data = await faceRequest(staffId === undefined ? "status" : `status?staffId=${encodeURIComponent(staffId)}`, {}, signal);
  if (!("backendConnected" in data) || typeof data.backendConnected !== "boolean" || !("available" in data) || typeof data.available !== "boolean") {
    throw new FaceClientError(FACE_UNAVAILABLE, "FACE_INVALID_RESPONSE", 502);
  }
  return data as FaceStatus;
}
export async function deleteFace(staffId: number, signal?: AbortSignal) {
  await faceRequest("delete", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ staffId }) }, signal);
}
export async function updateFaceSetting(enabled: boolean, version: number | null, signal?: AbortSignal) {
  const data = await faceRequest("settings", { method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled, ...(version === null ? {} : { version }) }) }, signal);
  if (!("shopEnabled" in data) || data.shopEnabled !== enabled || !("settingsSupported" in data) || data.settingsSupported !== true) {
    throw new FaceClientError(FACE_UNAVAILABLE, "FACE_INVALID_RESPONSE", 502);
  }
  return { shopEnabled: data.shopEnabled };
}
