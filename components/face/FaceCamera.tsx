"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, SwitchCamera, X } from "lucide-react";
import type { FaceDetector } from "@mediapipe/tasks-vision";
import { openCamera, stopCamera, cameraError } from "@/lib/face/camera";
import { createFaceDetector } from "@/lib/face/detector";
import { assessFace } from "@/lib/face/guidance";
import type { FaceBox, FaceGuidance } from "@/lib/face/types";
import FaceGuide from "./FaceGuide";

// Camera test never creates a capture Blob or sends video to a server.
export default function FaceCamera({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [aspect, setAspect] = useState(16 / 9);
  const [front, setFront] = useState(true);
  const [mirrored, setMirrored] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<FaceGuidance>("none");
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [resolution, setResolution] = useState("");
  const [detectorError, setDetectorError] = useState("");

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let stream: MediaStream | null = null;
    let detector: FaceDetector | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let previous: FaceBox | undefined;
    let stableSince = 0;
    let lastFrame = -1;
    const el = video.current!;
    const sample = document.createElement("canvas");
    sample.width = 32; sample.height = 32;
    const context = sample.getContext("2d", { willReadFrequently: true });

    function stop() {
      controller.abort();
      clearTimeout(timer);
      stopCamera(stream); stream = null;
      el.pause(); el.srcObject = null;
      detector?.close(); detector = null;
      sample.width = 0; sample.height = 0;
    }
    function hidden() {
      if (document.visibilityState !== "visible") {
        stop(); setReady(false); setProgress(0);
        setError("ကင်မရာကို ပိတ်ထားပါသည်။ ပြန်စမ်းရန် Retry ကိုနှိပ်ပါ။");
      }
    }
    function orientation() {
      previous = undefined; stableSince = 0; setProgress(0);
      if (el.videoWidth && el.videoHeight) setAspect(el.videoWidth / el.videoHeight);
    }
    function tick() {
      if (controller.signal.aborted || !detector) return;
      try {
        if (el.readyState >= 2 && el.videoWidth && el.currentTime !== lastFrame) {
          lastFrame = el.currentTime;
          const result = detector.detectForVideo(el, performance.now());
          const boxes = result.detections.flatMap(d => d.boundingBox ? [{
            x: d.boundingBox.originX / el.videoWidth, y: d.boundingBox.originY / el.videoHeight,
            width: d.boundingBox.width / el.videoWidth, height: d.boundingBox.height / el.videoHeight,
          }] : []);
          // Estimate lighting only over the face region; discard pixels each tick.
          const b = boxes[0];
          if (b) context?.drawImage(el, Math.max(0, b.x) * el.videoWidth, Math.max(0, b.y) * el.videoHeight,
            b.width * el.videoWidth, b.height * el.videoHeight, 0, 0, 32, 32);
          const pixels = b ? context?.getImageData(0, 0, 32, 32).data : undefined;
          let light = 0;
          if (pixels) for (let i = 0; i < pixels.length; i += 4) light += pixels[i] * .299 + pixels[i + 1] * .587 + pixels[i + 2] * .114;
          const next = assessFace(boxes, pixels ? light / (pixels.length / 4) : 0, previous);
          previous = boxes.length === 1 ? b : undefined;
          if (next !== "steady") stableSince = 0;
          else if (!stableSince) stableSince = performance.now();
          const value = stableSince ? Math.min(1, (performance.now() - stableSince) / 1200) : 0;
          setProgress(value); setStatus(value === 1 ? "ready" : next);
        }
        timer = setTimeout(tick, 160);
      } catch {
        stop(); setReady(false); setProgress(0); setError("မျက်နှာရှာဖွေမှု မအောင်မြင်ပါ။ ပြန်စမ်းပါ။");
      }
    }
    async function start() {
      setError(""); setDetectorError(""); setResolution(""); setReady(false); setProgress(0); setStatus("none");
      try {
        if (document.visibilityState !== "visible") throw new Error("ကင်မရာဖွင့်ရန် စာမျက်နှာသို့ ပြန်လာပေးပါ။");
        stream = await openCamera(front, controller.signal);
        if (controller.signal.aborted) { stopCamera(stream); return; }
        const facing = stream.getVideoTracks()[0]?.getSettings().facingMode;
        setMirrored(facing ? facing === "user" : front);
        el.srcObject = stream;
        await el.play();
        if (controller.signal.aborted) return;
        // A slow model load may complete after unmount. Close its resource immediately.
        setResolution(`${el.videoWidth} × ${el.videoHeight}`);
        let loaded: FaceDetector;
        try { loaded = await createFaceDetector(); }
        catch {
          if (!controller.signal.aborted) setDetectorError("မျက်နှာရှာဖွေမှု မရနိုင်ပါ။ ကင်မရာကို ဆက်လက်စမ်းသပ်နိုင်ပါသည်။ Retry ဖြင့် ပြန်စမ်းပါ။");
          return;
        }
        if (controller.signal.aborted) { loaded.close(); return; }
        detector = loaded; setReady(true); tick();
      } catch (e) {
        if (!controller.signal.aborted) { stop(); setError(cameraError(e)); }
      }
    }
    void start();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", stop);
    window.addEventListener("resize", orientation);
    return () => {
      stop(); document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", stop); window.removeEventListener("resize", orientation);
    };
  }, [front, attempt]);

  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="face-camera-title" className="m-auto max-h-[95dvh] w-[min(94vw,900px)] overflow-y-auto rounded-3xl border border-cyan-300/20 bg-slate-950 p-4 text-white shadow-2xl backdrop:bg-slate-950/80 sm:p-6">
    <header className="mb-4 flex items-center justify-between gap-3">
      <h2 id="face-camera-title" className="text-lg font-semibold">ကင်မရာ စမ်းသပ်ရန်</h2>
      <button type="button" onClick={onClose} aria-label="Close camera" className="flex size-12 items-center justify-center rounded-xl bg-white/10"><X /></button>
    </header>
    <div className="relative mx-auto flex min-h-40 items-center justify-center overflow-hidden rounded-2xl bg-black">
      <div className="relative" style={{ aspectRatio: aspect, width: `min(100%, calc(55dvh * ${aspect}))` }}>
        <video ref={video} onLoadedMetadata={e => setAspect(e.currentTarget.videoWidth / e.currentTarget.videoHeight || 16 / 9)} onResize={e => setAspect(e.currentTarget.videoWidth / e.currentTarget.videoHeight || 16 / 9)} playsInline muted autoPlay className={`block h-full w-full object-contain ${mirrored ? "-scale-x-100" : ""}`} />
        {/* SVG uses the same contain geometry as video, including portrait camera output. */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <ellipse cx="50" cy="50" rx="34" ry="44" fill="none" stroke={progress === 1 ? "#34d399" : "#22d3ee"} strokeWidth=".5" strokeDasharray="2 1" />
        </svg>
      </div>
    </div>
    <div className="mt-4 space-y-4">{resolution && <p role="status" className="text-sm text-cyan-200">Camera ready · {resolution}</p>}{detectorError && <p role="alert" className="text-sm text-amber-200">{detectorError}</p>}
      {error ? <p role="alert" className="text-sm leading-7 text-amber-200">{error}</p> : ready ? <FaceGuide status={status} progress={progress} /> : !detectorError && <p role="status">ကင်မရာနှင့် Model ကို ပြင်ဆင်နေပါသည်…</p>}
      <p className="text-xs leading-6 text-slate-400">စမ်းသပ်မှုသာဖြစ်သည်။ ပုံရိုက်ခြင်း၊ ပေးပို့ခြင်း၊ သိမ်းဆည်းခြင်း မပြုလုပ်ပါ။ မျက်နှာရှာဖွေမှုသည် အထောက်အထား သို့မဟုတ် အသက်ရှိကြောင်း အတည်ပြုမှု မဟုတ်ပါ။</p>
      <div className="flex flex-wrap gap-3"><button type="button" onClick={() => { const el = dialog.current; if (el?.requestFullscreen) void el.requestFullscreen().catch(() => setError("Fullscreen is unavailable in this browser.")); }} className="flex min-h-12 items-center gap-2 rounded-xl bg-white/10 px-5"><Maximize size={20} />Fullscreen</button>
        <button type="button" onClick={() => setFront(v => !v)} className="flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-5"><SwitchCamera size={20} /> ကင်မရာပြောင်းရန်</button>
        <button type="button" onClick={() => setAttempt(v => v + 1)} className="min-h-12 rounded-xl bg-white/10 px-5">Retry</button>
        <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-white/10 px-5">ပိတ်ရန်</button>
      </div>
    </div>
  </dialog>;
}
