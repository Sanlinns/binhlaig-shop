"use client";

import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
} from "react";

import {
  Camera, SwitchCamera, X,
  Store,
  LockKeyhole,
  ScanLine,
  UserRound,
  Delete,
  Loader2,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

import FaceUnlockDialog from "@/components/face/FaceUnlockDialog";

type Props = {
  busy: boolean;
  error: string;
  reason?: string;
  requiredStaffId?: number | null;
  onLogin: (staffId: string) => Promise<void>;
};

const keys = [
  "1", "2", "3",
  "4", "5", "6",
  "7", "8", "9",
  "C", "0", "BACK",
];

export default function POSLockScreen({
  busy,
  error,
  reason,
  requiredStaffId,
  onLogin,
}: Props) {
  const [scanning, setScanning] = useState(false);
  const submitting = useRef(false);
  const [staffId, setStaffId] = useState("");

  const inputRef =
    useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Warm the decoder while locked, without asking for camera access.
    const warm = window.setTimeout(() => {
      void import("@zxing/library").catch(() => undefined);
    }, 250);
    if (!navigator.maxTouchPoints) inputRef.current?.focus();
    return () => window.clearTimeout(warm);
  }, []);

  function handleKey(key: string) {
    if (busy || scanning) return;

    setStaffId((current) => {
      if (key === "C") return "";

      if (key === "BACK") {
        return current.slice(0, -1);
      }

      return (current + key).slice(0, 15);
    });
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!scanning) await selectStaff(staffId);
  }

  async function selectStaff(id: string) {
    if (busy || submitting.current || !/^[0-9]{1,15}$/.test(id) || Number(id) <= 0) return;
    submitting.current = true;
    setStaffId(id);
    setScanning(false);
    try { await onLogin(id); } finally { submitting.current = false; }
  }

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex flex-col overflow-y-auto
        bg-neutral-50
        text-neutral-950
        dark:bg-neutral-950
        dark:text-neutral-100
      "
    >
      {/* Header */}
      <header
        className="
          flex shrink-0 items-center
          justify-between border-b
          border-neutral-200
          px-5 py-4
          dark:border-white/10
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              grid size-11 place-items-center
              rounded-xl bg-blue-600 text-white
            "
          >
            <Store size={23} />
          </div>

          <div>
            <h1 className="font-bold">
              Binhlaig Mini Shop POS
            </h1>

            <p className="text-xs text-neutral-500">
              Retail Point of Sale
            </p>
          </div>
        </div>

        <div
          className="
            flex items-center gap-2
            rounded-lg bg-amber-500/10
            px-3 py-2 text-sm font-medium
            text-amber-600
          "
        >
          <LockKeyhole size={16} />
          Locked
        </div>
      </header>

      {/* Lock Screen Workspace */}
      <main
        className="
          flex flex-1 items-center
          justify-center p-4 sm:p-6
        "
      >
        <section
          className="
            w-full max-w-[760px]
            space-y-6 rounded-3xl
            bg-white p-5 shadow-sm
            ring-1 ring-neutral-200
            dark:bg-neutral-900
            dark:ring-white/10
            sm:p-8
          "
        >
          <div className="space-y-3 text-center">
            <div
              className="
                mx-auto grid size-20
                place-items-center rounded-2xl
                bg-blue-500/10 text-blue-600
              "
            >
              <LockKeyhole size={36} />
            </div>

            <h2 className="text-2xl font-bold">
              POS Locked
            </h2>

            <p className="text-sm text-neutral-500">
              {reason ||
                "အရောင်းစတင်ရန် Staff ID ထည့်သွင်းပါ။"}
            </p>

            {requiredStaffId != null && (
              <p
                className="
                  rounded-lg bg-amber-500/10
                  p-3 text-sm text-amber-600
                "
              >
                မပြီးဆုံးသေးသော အရောင်းရှိပါသည်။
                Staff ID {requiredStaffId}
                ဖြင့် ပြန်ဝင်ပေးပါ။
              </p>
            )}
          </div>

          <FaceUnlockDialog sharedTerminal={requiredStaffId != null} />

          <form
            onSubmit={submit}
            className="
              grid items-start gap-5
              md:grid-cols-2
            "
          >
            {/* Staff ID Input */}
            <div className="min-w-0 space-y-4">
              <label
                htmlFor="pos-staff-id"
                className="text-sm font-semibold"
              >
                Staff ID
              </label>

              <div className="relative">
                <UserRound
                  size={20}
                  className="
                    absolute left-4 top-1/2
                    -translate-y-1/2
                    text-neutral-400
                  "
                />

                <input
                  id="pos-staff-id"
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={15}
                  disabled={busy}
                  value={staffId}
                  onChange={(event) => {
                    setStaffId(
                      event.target.value
                        .replace(/[^0-9]/g, "")
                        .slice(0, 15)
                    );
                  }}
                  placeholder="Enter Staff ID"
                  className="
                    h-16 w-full min-w-0
                    rounded-xl border
                    border-neutral-200
                    bg-neutral-50
                    pl-12 pr-12 text-xl
                    font-semibold tabular-nums
                    outline-none
                    focus:border-blue-500
                    focus:ring-2
                    focus:ring-blue-500/15
                    dark:border-white/10
                    dark:bg-neutral-950
                  "
                />

                <ScanLine
                  size={22}
                  className="
                    absolute right-4 top-1/2
                    -translate-y-1/2
                    text-neutral-400
                  "
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="
                    flex items-start gap-2
                    rounded-xl bg-red-500/10
                    p-3 text-sm text-red-500
                  "
                >
                  <AlertCircle
                    size={18}
                    className="shrink-0"
                  />

                  <span className="break-words">
                    {error}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !staffId}
                className="
                  flex min-h-14 w-full
                  touch-manipulation
                  items-center justify-center
                  gap-3 rounded-xl
                  bg-blue-600 px-4
                  font-semibold text-white
                  hover:bg-blue-700
                  active:scale-[0.98]
                  disabled:opacity-40
                "
              >
                {busy ? (
                  <Loader2
                    size={21}
                    className="animate-spin"
                  />
                ) : (
                  <ArrowRight size={21} />
                )}

                {busy
                  ? "Checking Staff..."
                  : "Open POS"}
              </button>

              <button type="button" disabled={busy}
                onClick={() => { inputRef.current?.blur(); setScanning(true); }}
                className="flex min-h-14 w-full touch-manipulation items-center justify-center gap-3 rounded-xl border border-blue-500/40 bg-blue-500/10 px-3 font-semibold text-blue-700 active:scale-[.98] disabled:opacity-40 dark:text-blue-300">
                <Camera size={22} aria-hidden="true" /> Scan Staff Card
              </button>
            </div>

            {/* Touch Number Pad */}
            <div className="grid grid-cols-3 gap-2">
              {keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  aria-label={
                    key === "BACK"
                      ? "Delete last digit"
                      : key === "C"
                        ? "Clear staff ID"
                        : key
                  }
                  onClick={() => handleKey(key)}
                  className={`
                    flex min-h-14
                    touch-manipulation
                    items-center justify-center
                    rounded-xl text-xl
                    font-semibold tabular-nums
                    transition-transform
                    active:scale-95
                    disabled:opacity-40
                    ${
                      key === "C"
                        ? "bg-red-500/10 text-red-500"
                        : "bg-neutral-100 hover:bg-neutral-200 dark:bg-white/5 dark:hover:bg-white/10"
                    }
                  `}
                >
                  {key === "BACK" ? (
                    <Delete size={23} />
                  ) : (
                    key
                  )}
                </button>
              ))}
            </div>
          </form>

          <footer
            className="
              flex items-center justify-center
              gap-2 border-t border-neutral-200
              pt-4 text-xs text-neutral-500
              dark:border-white/10
            "
          >
            <ShieldCheck
              size={17}
              className="text-blue-500"
            />

            Auto Lock · 2 Minutes
          </footer>
        </section>
      </main>
      {scanning && !busy && (
        <StaffCamera
          onClose={() => setScanning(false)}
          onRead={selectStaff}
        />
      )}
    </div>
  );
}

type CameraProps = {
  onClose: () => void;
  onRead: (id: string) => Promise<void>;
};

function StaffCamera({ onClose, onRead }: CameraProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [front, setFront] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState("");
  const [ready, setReady] = useState(false);
  const latest = useRef({ onClose, onRead });
  useEffect(() => { latest.current = { onClose, onRead }; }, [onClose, onRead]);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    const preview = video.current!;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let stopped = false;

    function stop() {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (preview.srcObject === stream) preview.srcObject = null;
    }
    function leave() {
      stop();
      latest.current.onClose();
    }
    function visibility() {
      if (document.hidden) leave();
    }
    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setProblem("ကင်မရာသုံးရန် HTTPS ဖြင့် Safari သို့မဟုတ် Chrome မှာ ဖွင့်ပါ။");
        return;
      }
      try {
        const decoder = import("@zxing/library").catch(() => null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: front ? "user" : "environment" },
            width: { ideal: 1920 }, height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
        if (stopped) { stop(); return; }
        preview.srcObject = stream;
        await preview.play();
        if (stopped) return;
        setReady(true);

        // Focus controls are optional and vary by tablet.
        const track = stream.getVideoTracks?.()[0];
        try {
          const caps = track?.getCapabilities?.() as
            (MediaTrackCapabilities & { focusMode?: string[] }) | undefined;
          if (caps?.focusMode?.includes("continuous")) {
            const focus: MediaTrackConstraintSet & { focusMode: string } = { focusMode: "continuous" };
            void track.applyConstraints({ advanced: [focus] }).catch(() => undefined);
          }
        } catch { /* Keep the camera's default focus. */ }

        const z = await decoder;
        if (stopped) return;
        if (!z) throw new Error("Decoder");
        const reader = new z.MultiFormatReader();
        const hints = new Map();
        hints.set(z.DecodeHintType.POSSIBLE_FORMATS, [z.BarcodeFormat.CODE_128]);
        reader.setHints(hints);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Canvas");
        let frame = 0;
        let gray = new Uint8ClampedArray(0);
        const offsets = [0, -0.13, 0.13, 0, -0.25, 0.25, -0.065, 0.065, 0, -0.19, 0.19];
        const scan = () => {
          if (stopped) return;
          const w = preview.videoWidth;
          const h = preview.videoHeight;
          if (w && h && preview.readyState >= 2) {
            // Map the centered object-cover viewport back to native camera pixels.
            const boxW = preview.clientWidth || w;
            const boxH = preview.clientHeight || h;
            const scale = Math.max(boxW / w, boxH / h);
            const visibleH = boxH / scale;
            const visibleW = Math.min(w, Math.round(boxW / scale));
            const left = Math.floor((w - visibleW) / 2);
            const band = Math.min(72, h);
            const offset = offsets[frame++ % offsets.length];
            const top = Math.max(0, Math.min(h - band, Math.round((h - band) / 2 + visibleH * offset)));
            if (canvas.width !== visibleW || canvas.height !== band) {
              canvas.width = visibleW;
              canvas.height = band;
            }
            if (gray.length !== visibleW * band) gray = new Uint8ClampedArray(visibleW * band);
            let id = "";
            try {
              ctx.drawImage(preview, left, top, visibleW, band, 0, 0, visibleW, band);
              const rgba = ctx.getImageData(0, 0, visibleW, band).data;
              for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
                gray[i] = (rgba[j] + 2 * rgba[j + 1] + rgba[j + 2]) >> 2;
              }
              const source = new z.RGBLuminanceSource(gray, visibleW, band);
              const bitmap = new z.BinaryBitmap(new z.HybridBinarizer(source));
              const result = reader.decodeWithState(bitmap);
              if (result.getBarcodeFormat() === z.BarcodeFormat.CODE_128) {
                id = result.getText().trim();
              }
            } catch { /* No complete barcode in this frame. */ }
            if (/^[0-9]{1,15}$/.test(id) && Number(id) > 0) {
              // Stop before the asynchronous server check to avoid repeat submissions.
              stop();
              void latest.current.onRead(id);
              return;
            }
          }
          timer = window.setTimeout(scan, 40);
        };
        scan();
      } catch (err) {
        if (stopped) return;
        stop();
        setReady(false);
        const name = err instanceof Error ? err.name : "";
        if (err instanceof Error && err.message === "Decoder") {
          setProblem("Barcode ဖတ်ရန် လိုအပ်သောဖိုင် မရပါ။ အင်တာနက်စစ်ပြီး ပြန်စမ်းပါ။");
          return;
        }
        setProblem(name === "NotAllowedError"
          ? "Browser မှာ Camera ကို Allow လုပ်ပြီး ပြန်စမ်းပါ။"
          : name === "NotFoundError" ? "ကင်မရာ မတွေ့ပါ။ Staff ID ရိုက်ထည့်နိုင်ပါတယ်။"
          : "ကင်မရာ ဖွင့်မရပါ။ အခြား App က ကင်မရာသုံးနေသလား စစ်ပြီး ပြန်စမ်းပါ။");
      }
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    void start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
    };
  }, [front, attempt]);

  function restart(switchLens: boolean) {
    setProblem("");
    setReady(false);
    if (switchLens) setFront(value => !value);
    else setAttempt(value => value + 1);
  }

  return (
    <dialog ref={dialog} aria-label="Scan Staff Card"
      onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[100dvh] max-w-none w-[min(100vw,1120px)] overflow-y-auto sm:rounded-3xl bg-slate-950 p-3 sm:p-4 text-white shadow-xl backdrop:bg-black/75">
      <header className="flex items-center justify-between gap-3 pb-3">
        <h2 className="flex items-center gap-2 font-semibold"><ScanLine /> Scan Staff Card</h2>
        <button type="button" aria-label="Close camera" className="grid size-12 place-items-center rounded-full bg-white/10" onClick={onClose}><X /></button>
      </header>
      <div className="relative grid h-[clamp(180px,calc(100dvh_-_224px),740px)] [@media(max-height:500px)]:h-[calc(100dvh_-_150px)] place-items-center overflow-hidden rounded-2xl bg-black">
        <video ref={video} muted playsInline autoPlay className="absolute inset-0 size-full object-cover" />
        {ready && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center [container-type:size]">
            <div className="relative h-[60%] w-[90%] max-w-[106cqh] rounded-3xl border-2 border-sky-200/80 shadow-[0_0_0_100vmax_rgba(2,6,23,.48)]">
              <div className="absolute inset-x-4 top-1/2 h-px bg-sky-300/70" />
              <div className="absolute -left-1 -top-1 size-10 rounded-tl-3xl border-l-4 border-t-4 border-sky-300" />
              <div className="absolute -right-1 -top-1 size-10 rounded-tr-3xl border-r-4 border-t-4 border-sky-300" />
              <div className="absolute -bottom-1 -left-1 size-10 rounded-bl-3xl border-b-4 border-l-4 border-sky-300" />
              <div className="absolute -bottom-1 -right-1 size-10 rounded-br-3xl border-b-4 border-r-4 border-sky-300" />
            </div>
          </div>
        )}
        {!ready && <p role="status" className="relative px-5 text-center leading-8">{problem || "ကင်မရာ ဖွင့်နေပါသည်…"}</p>}
      </div>
      <p className="py-3 text-center text-sm leading-7 text-slate-200 [@media(max-height:500px)]:hidden">ကတ်ပေါ်က Barcode တစ်ခုလုံးကို ဘောင်ထဲမှာ အလျားလိုက်ထားပါ။ မှုန်နေရင် ကတ်ကို နည်းနည်းခွာပါ။</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600" onClick={() => restart(!problem)}><SwitchCamera size={20} />{problem ? "ပြန်စမ်းရန်" : "Camera ပြောင်းရန်"}</button>
        <button type="button" className="min-h-12 rounded-xl bg-white/10" onClick={onClose}>Staff ID ရိုက်ရန်</button>
      </div>
    </dialog>
  );
}



