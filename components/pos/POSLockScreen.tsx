"use client";

import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
} from "react";

import {
  Eye, EyeOff,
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

type Props = {
  busy: boolean;
  error: string;
  reason?: string;
  requiredStaffId?: number | null;
  onLogin: (staffId: string, password: string) => Promise<void>;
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
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [staffId, setStaffId] = useState("");

  const inputRef =
    useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleKey(key: string) {
    if (busy) return;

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

    if (
      busy ||
      !/^[0-9]{1,15}$/.test(staffId)
    ) {
      return;
    }

    if (submitting.current) return;
    if (!password) { passwordRef.current?.focus(); return; }
    submitting.current = true;
    try { await onLogin(staffId, password); } finally { setPassword(""); submitting.current = false; }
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
              Binhlaig POS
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
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); passwordRef.current?.focus(); } }}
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

              <label className="block text-sm font-medium">Staff Password
                <div className="relative mt-2">
                  <input ref={passwordRef} type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} autoComplete="current-password" maxLength={256} className="h-14 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 pr-14 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-neutral-950" />
                  <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-4">{showPassword ? <EyeOff size={22} /> : <Eye size={22} />}</button>
                </div>
              </label>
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
                  : "Unlock POS"}
              </button>

              <p
                className="
                  flex items-center justify-center
                  gap-2 text-xs text-neutral-500
                "
              >
                <ScanLine size={16} />

                Scan Staff Card
              </p>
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
    </div>
  );
}