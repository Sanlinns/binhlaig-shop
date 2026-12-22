"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ScanLine, SwitchCamera, X, RefreshCw, Flashlight } from "lucide-react";

type Props = {
  embedded?: boolean;
  onClose: () => void;
  onManual: () => void;
  // null = product accepted; a message = operator must retry.
  onRead: (barcode: string) => string | null;
};

type NativeDetector = {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
};
type NativeDetectorConstructor = {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
};
type CameraCapabilities = MediaTrackCapabilities & {
  focusMode?: string[];
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
};
type CameraControls = MediaTrackConstraintSet & {
  focusMode?: string;
  zoom?: number;
  torch?: boolean;
};

const NATIVE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "codabar"];
const SCAN_DELAY_MS = 85;

export default function ProductBarcodeScanner({ embedded = false, onClose, onManual, onRead }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const pausedRef = useRef(false);
  const latest = useRef({ onClose, onManual, onRead });
  const [front, setFront] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState("");
  const [rejected, setRejected] = useState("");
  const [zoomRange, setZoomRange] = useState<CameraCapabilities["zoom"]>();
  const [zoom, setZoom] = useState(1);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torch, setTorch] = useState(false);

  useEffect(() => {
    latest.current = { onClose, onManual, onRead };
  }, [onClose, onManual, onRead]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (embedded || !dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [embedded]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let detector: NativeDetector | null = null;
    pausedRef.current = false;
    let lastAccepted = "";

    function stop() {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (video!.srcObject === stream) video!.srcObject = null;
      if (trackRef.current && stream?.getTracks().includes(trackRef.current)) trackRef.current = null;
    }

    function leave() {
      stop();
      latest.current.onClose();
    }

    function onVisibility() {
      if (document.hidden) leave();
    }

    function fail(message: string) {
      if (stopped) return;
      stop();
      setReady(false);
      setProblem(message);
    }

    function accept(code: string) {
      if (stopped || pausedRef.current) return;
      const value = code.trim();
      if (!value || (embedded && value === lastAccepted)) return;
      pausedRef.current = true;
      const message = latest.current.onRead(value);
      if (message) {
        setRejected(message);
      } else if (embedded) {
        lastAccepted = value;
        pausedRef.current = false;
      } else {
        stop();
      }
    }

    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        fail("Camera အသုံးပြုရန် HTTPS ဖြင့် Safari သို့မဟုတ် Chrome မှာ ဖွင့်ပါ။");
        return;
      }

      try {
        // Request the rear camera, preserving the real optical field of view.
        const decoderPromise = import("@zxing/library").catch(() => null);
        const Native = (window as unknown as { BarcodeDetector?: NativeDetectorConstructor }).BarcodeDetector;
        const nativePromise = (async () => {
          if (!Native) return null;
          try {
            const supported = await Native.getSupportedFormats();
            const formats = NATIVE_FORMATS.filter(format => supported.includes(format));
            return formats.length ? new Native({ formats }) : null;
          } catch { return null; }
        })();

        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: front ? "user" : "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
        });
        if (stopped) { stream.getTracks().forEach(track => track.stop()); return; }
        video!.srcObject = stream;
        await video!.play();
        if (stopped) return;

        const track = stream.getVideoTracks()[0];
        trackRef.current = track ?? null;
        try {
          const caps = track?.getCapabilities?.() as CameraCapabilities | undefined;
          if (caps?.focusMode?.includes("continuous")) {
            const focus: CameraControls = { focusMode: "continuous" };
            void track.applyConstraints({ advanced: [focus] }).catch(() => undefined);
          }
          if (caps?.zoom && Number.isFinite(caps.zoom.min) && Number.isFinite(caps.zoom.max) && caps.zoom.max > caps.zoom.min) {
            setZoomRange(caps.zoom);
            const settings = track.getSettings() as MediaTrackSettings & { zoom?: number };
            setZoom(settings.zoom ?? caps.zoom.min);
          }
          setTorchAvailable(caps?.torch === true);
        } catch { /* Optional camera controls are not required for scanning. */ }

        detector = await nativePromise;
        const z = await decoderPromise;
        if (stopped) return;
        if (!z && !detector) { fail("Barcode decoder ဖွင့်မရပါ။ ပြန်စမ်းပါ။"); return; }
        const reader = z ? new z.MultiFormatReader() : null;
        if (z && reader) {
          const hints = new Map();
          hints.set(z.DecodeHintType.POSSIBLE_FORMATS, [
            z.BarcodeFormat.EAN_13, z.BarcodeFormat.EAN_8,
            z.BarcodeFormat.UPC_A, z.BarcodeFormat.UPC_E,
            z.BarcodeFormat.CODE_128, z.BarcodeFormat.CODE_39,
            z.BarcodeFormat.ITF, z.BarcodeFormat.CODABAR,
          ]);
          hints.set(z.DecodeHintType.TRY_HARDER, true);
          reader.setHints(hints);
        }
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx && !detector) { fail("Barcode decoder မရနိုင်ပါ။"); return; }
        setReady(true);

        let frame = 0;
        let gray = new Uint8ClampedArray(0);
        async function scan() {
          if (stopped) return;
          try {
            if (!pausedRef.current && video!.readyState >= 2 && video!.videoWidth && video!.videoHeight) {
              let code = "";
              let multiple = false;
              if (detector) {
                try {
                  const results = await detector.detect(video!);
                  if (stopped) return;
                  const unique = [...new Set(results.map(item => item.rawValue.trim()).filter(Boolean))];
                  if (unique.length === 1) code = unique[0];
                  if (unique.length > 1) {
                    multiple = true;
                    pausedRef.current = true;
                    setRejected("Barcode တစ်ခုထက်ပိုတွေ့ပါသည်။ ပစ္စည်းတစ်ခုတည်းထားပြီး ပြန်ဖတ်ပါ။");
                  }
                } catch { detector = null; }
              }

              if (!code && !multiple && z && reader && ctx && !stopped) {
                // Full camera frame every pass; never restrict detection to a small center band.
                // Alternate resolution and rotation for smaller, angled or vertical labels.
                const w = video!.videoWidth;
                const h = video!.videoHeight;
                const phase = frame++ % 4;
                const maxEdge = phase === 1 ? 1920 : 1280;
                const scale = Math.min(1, maxEdge / Math.max(w, h));
                const sw = Math.max(1, Math.round(w * scale));
                const sh = Math.max(1, Math.round(h * scale));
                const rotate = phase === 2 || phase === 3;
                const cw = rotate ? sh : sw;
                const ch = rotate ? sw : sh;
                if (canvas.width !== cw || canvas.height !== ch) {
                  canvas.width = cw; canvas.height = ch;
                }
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                if (rotate) { ctx.translate(cw, 0); ctx.rotate(Math.PI / 2); }
                ctx.drawImage(video!, 0, 0, sw, sh);
                const rgba = ctx.getImageData(0, 0, cw, ch).data;
                if (gray.length !== cw * ch) gray = new Uint8ClampedArray(cw * ch);
                for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
                  gray[i] = (rgba[j] + 2 * rgba[j + 1] + rgba[j + 2]) >> 2;
                }
                try {
                  const bitmap = new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(gray, cw, ch)));
                  code = reader.decodeWithState(bitmap).getText();
                } catch { /* No complete supported barcode in this frame. */ }
              }
              if (code && !stopped) accept(code);
            }
          } catch { /* Recover from a transient video frame error. */ }
          if (!stopped) timer = window.setTimeout(() => { void scan(); }, SCAN_DELAY_MS);
        }
        void scan();
      } catch (error) {
        if (stopped) return;
        const name = error instanceof Error ? error.name : "";
        fail(name === "NotAllowedError" ? "Camera Permission ကို Allow လုပ်ပြီး ပြန်စမ်းပါ။"
          : name === "NotFoundError" ? "Camera မတွေ့ပါ။ Barcode ကို ရိုက်ထည့်နိုင်ပါတယ်။"
          : "Camera ဖွင့်မရပါ။ အခြား App အသုံးပြုနေခြင်း ရှိမရှိစစ်ပြီး ပြန်စမ်းပါ။");
      }
    }

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    void start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
    };
  }, [front, attempt, embedded]);

  function restart(switchLens: boolean) {
    setProblem(""); setRejected(""); setReady(false);
    setZoomRange(undefined); setZoom(1); setTorchAvailable(false); setTorch(false);
    if (switchLens) setFront(value => !value);
    else setAttempt(value => value + 1);
  }

  async function updateZoom(event: ChangeEvent<HTMLInputElement>) {
    const next = Number(event.target.value);
    const track = trackRef.current;
    if (!track || !zoomRange || !Number.isFinite(next)) return;
    try {
      const control: CameraControls = { zoom: next };
      await track.applyConstraints({ advanced: [control] });
      if (trackRef.current === track) setZoom(next);
    } catch { /* Unsupported controls should never block scanning. */ }
  }

  async function toggleTorch() {
    const track = trackRef.current;
    if (!track || !torchAvailable) return;
    try {
      const control: CameraControls = { torch: !torch };
      await track.applyConstraints({ advanced: [control] });
      if (trackRef.current === track) setTorch(!torch);
    } catch { /* Device does not expose reliable torch control. */ }
  }

  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-600"><ScanLine size={24}/></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Product Barcode Scanner</h2>
          <p className="text-xs text-slate-300">ကုန်ပစ္စည်း Barcode ဖတ်ရန်</p>
        </div>
        <button type="button" aria-label="Close scanner" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><X size={22}/></button>
      </header>
      <div className={`relative flex min-h-[180px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black ${embedded ? "aspect-video w-full" : "h-[min(65dvh,620px)]"}`}>
        <video ref={videoRef} muted playsInline autoPlay className="absolute inset-0 h-full w-full object-contain"/>
        {ready && <div aria-hidden="true" className="pointer-events-none absolute inset-[5%] rounded-2xl border-2 border-dashed border-sky-300/75">
          <div className="absolute inset-x-0 top-0 flex justify-center"><span className="rounded-b-lg bg-black/60 px-3 py-1 text-xs text-white">Full-frame scan</span></div>
        </div>}
        {!ready && <p role="status" className="relative max-w-md px-5 text-center text-sm leading-7">{problem || "Camera ဖွင့်နေပါသည်…"}</p>}
        {ready && rejected && <div role="alert" className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-900/95 p-3 text-center ring-1 ring-amber-400">
          <p className="text-sm text-amber-200">{rejected}</p>
          <button type="button" className="mt-2 min-h-11 rounded-lg bg-blue-600 px-5 font-semibold" onClick={() => { setRejected(""); pausedRef.current = false; }}>ပြန်ဖတ်ရန်</button>
        </div>}
      </div>
      <p className="text-center text-xs leading-6 text-slate-300 sm:text-sm">
        Barcode တစ်ခုလုံး မြင်ကွင်းထဲတွင်ရှိပါစေ။ အလင်းရောင်ကောင်းကောင်းထားပြီး မှုန်နေလျှင် အနည်းငယ်ခွာပါ။
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button type="button" onClick={() => restart(Boolean(!problem))} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-600 px-3 text-sm font-semibold">{problem ? <RefreshCw size={18}/> : <SwitchCamera size={18}/>} {problem ? "ပြန်စမ်းရန်" : "Camera ပြောင်းရန်"}</button>
        {torchAvailable && <button type="button" aria-pressed={torch} onClick={() => void toggleTorch()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm"><Flashlight size={18}/> {torch ? "Light Off" : "Light On"}</button>}
        {zoomRange && <label className="flex min-h-11 min-w-32 flex-1 items-center gap-2 text-xs">Zoom<input type="range" aria-label="Camera zoom" min={zoomRange.min} max={Math.min(zoomRange.max, Math.max(zoomRange.min, 3))} step={zoomRange.step || 0.1} value={zoom} onChange={event => void updateZoom(event)} className="min-w-0 flex-1 accent-blue-500"/></label>}
        <button type="button" onClick={onManual} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 text-sm"><Camera size={18}/> Barcode ရိုက်ရန်</button>
      </div>
    </>
  );

  if (embedded) return <section aria-label="Product Barcode Scanner" className="flex w-full min-w-0 flex-col gap-3 rounded-2xl bg-slate-950 p-3 text-white sm:p-4">{content}</section>;
  return <dialog ref={dialogRef} aria-label="Product Barcode Scanner"
    onCancel={event => { event.preventDefault(); onClose(); }}
    className="fixed inset-0 m-auto flex max-h-[96dvh] w-[min(96vw,1100px)] max-w-none flex-col gap-3 overflow-y-auto rounded-2xl bg-slate-950 p-3 text-white shadow-2xl backdrop:bg-black/75 sm:p-4">{content}</dialog>;
}
