export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}

// Serialize permission requests across Strict Mode remounts and dialog instances.
let cameraQueue: Promise<void> = Promise.resolve();
export function openCamera(front: boolean, signal: AbortSignal): Promise<MediaStream> {
  const pending = cameraQueue.then(async () => {
    if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("ကင်မရာအတွက် HTTPS နှင့် ကင်မရာအသုံးပြုနိုင်သော Browser လိုအပ်ပါသည်။");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: front ? "user" : "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    if (signal.aborted) { stopCamera(stream); throw new DOMException("Cancelled", "AbortError"); }
    return stream;
  });
  cameraQueue = pending.then(() => undefined, () => undefined);
  return pending;
}

export function cameraError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") return "ကင်မရာ အသုံးပြုခွင့်ပေးပါ။ Browser Settings တွင် ပြင်ပြီး ပြန်စမ်းပါ။";
    if (error.name === "NotFoundError") return "ကင်မရာ မတွေ့ပါ။";
    if (error.name === "NotReadableError") return "ကင်မရာကို အခြားအက်ပ်က အသုံးပြုနေပါသည်။ ပိတ်ပြီး ပြန်စမ်းပါ။";
  }
  return error instanceof Error ? error.message : "ကင်မရာ ဖွင့်၍မရပါ။";
}
