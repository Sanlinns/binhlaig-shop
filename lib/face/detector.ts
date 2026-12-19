export async function createFaceDetector() {
  if (typeof window === "undefined") throw new Error("Browser required");
  try {
    const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/face/wasm");
    return await FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/face/blaze_face_short_range.tflite", delegate: "CPU" },
      runningMode: "VIDEO", minDetectionConfidence: 0.6,
    });
  } catch {
    throw new Error("မျက်နှာရှာဖွေမှု Model ကို ဖွင့်၍မရပါ။ ကင်မရာကိုပိတ်ပြီး ပြန်စမ်းပါ။");
  }
}
