"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  UserRound,
  UserRoundPlus,
  Users,
  Mail,
  Phone,
  CalendarDays,
  MapPin,
  Wallet,
  KeyRound,
  BriefcaseBusiness,
  FileText,
  ImagePlus,
  Camera,
  RefreshCw,
  Save,
  X,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Building2,
} from "lucide-react";

import type { StaffInput } from "@/lib/staff/types";

/* ========================================
   TYPES
======================================== */

interface Props {
  shopId: number;
}

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  nrc: string;
  staffId: string;
  password: string;
  dateOfBirth: string;

  role: string;
  branch: string;
  status: string;
  startDate: string;
  salary: string;

  address: string;
  emergencyContact: string;
  emergencyPhone: string;
  note: string;
}

/* ========================================
   COMMON STYLES

   Binhlaig Shop Design System
======================================== */

const panel = `
  min-w-0 rounded-xl
  bg-white/75 p-4
  shadow-sm backdrop-blur-xl
  dark:bg-neutral-900/70
`;

const inputClass = `
  h-10 w-full min-w-0
  rounded-lg
  border border-neutral-500/15
  bg-neutral-500/5
  px-3 text-sm
  outline-none
  transition-colors
  placeholder:text-neutral-400
  focus:border-blue-500
  focus:ring-2 focus:ring-blue-500/10
  dark:bg-neutral-800/60
  dark:placeholder:text-neutral-600
  disabled:cursor-not-allowed
  disabled:opacity-50
`;

const labelClass = `
  mb-1.5 flex items-center gap-1.5
  text-xs font-medium
  text-neutral-600
  dark:text-neutral-400
`;

const primaryButton = `
  inline-flex min-h-10 items-center
  justify-center gap-2
  rounded-lg bg-blue-600
  px-4 py-2
  text-xs font-semibold text-white
  transition-colors
  hover:bg-blue-700
  disabled:cursor-not-allowed
  disabled:opacity-50
`;

const secondaryButton = `
  inline-flex min-h-10 items-center
  justify-center gap-2
  rounded-lg bg-neutral-500/10
  px-4 py-2
  text-xs font-medium
  transition-colors
  hover:bg-neutral-500/20
  disabled:opacity-50
`;

/* ========================================
   CONSTANTS
======================================== */

const roles = [
  { value: "STAFF", label: "Staff" },
  { value: "CASHIER", label: "Cashier" },
  { value: "MANAGER", label: "Manager" },
  { value: "KITCHEN", label: "Kitchen" },
];

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/* ========================================
   HELPERS
======================================== */

function generateStaffId() {
  return String(
    Math.floor(100000 + Math.random() * 900000)
  );
}

function createInitialForm(): FormState {
  return {
    fullName: "",
    email: "",
    phone: "",
    nrc: "",

    staffId: "",
    password: "",
    dateOfBirth: "",

    role: "CASHIER",
    branch: "Main Branch",
    status: "ACTIVE",

    startDate: "",
    salary: "",

    address: "",
    emergencyContact: "",
    emergencyPhone: "",
    note: "",
  };
}

function nullable(value: string) {
  return value.trim() || null;
}

function formatMoney(value: string) {
  if (!value.trim()) return "—";

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(amount)} ကျပ်`;
}

/* ========================================
   SECTION HEADER
======================================== */

function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-4 border-b border-neutral-500/10 pb-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-[11px] leading-5 text-neutral-500">
          {description}
        </p>
      )}
    </header>
  );
}

/* ========================================
   CREATE STAFF COMPONENT
======================================== */

export default function CreateStaffPage({
  shopId,
}: Props) {
  const router = useRouter();

  const [form, setForm] =
    useState<FormState>(createInitialForm);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  /* ========================================
     IMAGE STATE
  ======================================== */

  const [imageFile, setImageFile] =
    useState<File | null>(null);

  const [imagePreview, setImagePreview] =
    useState("");

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const cameraInputRef =
    useRef<HTMLInputElement>(null);

  const savingRef = useRef(false);

  const completedRef = useRef(false);

  const formRef =
    useRef<HTMLFormElement>(null);

  const errorRef =
    useRef<HTMLDivElement>(null);

  /* ========================================
     CAMERA STATE
  ======================================== */

  const [cameraOpen, setCameraOpen] =
    useState(false);

  const [cameraReady, setCameraReady] =
    useState(false);

  const [cameraError, setCameraError] =
    useState("");

  const videoRef =
    useRef<HTMLVideoElement>(null);

  const cameraDialogRef =
    useRef<HTMLDialogElement>(null);

  /* ========================================
     GENERATE STAFF ID
  ======================================== */

  useEffect(() => {
    const id = generateStaffId();

    setForm((previous) =>
      previous.staffId
        ? previous
        : { ...previous, staffId: id }
    );
  }, []);

  /* ========================================
     IMAGE PREVIEW
  ======================================== */

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }

    const url = URL.createObjectURL(imageFile);

    setImagePreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [imageFile]);

  /* ========================================
     CAMERA CONNECTION
  ======================================== */

  useEffect(() => {
    if (!cameraOpen) return;

    let cancelled = false;

    let stream: MediaStream | null = null;

    const dialog = cameraDialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    async function startCamera() {
      setCameraError("");
      setCameraReady(false);

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Camera အသုံးပြုရန် HTTPS သို့မဟုတ် localhost လိုအပ်ပါသည်။"
          );
        }

        stream =
          await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "user",
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },

            audio: false,
          });

        if (cancelled) {
          stream.getTracks().forEach(
            (track) => track.stop()
          );

          return;
        }

        const video = videoRef.current;

        if (video) {
          video.srcObject = stream;

          await video.play();

          if (!cancelled) {
            setCameraReady(true);
          }
        }
      } catch (error) {
        stream?.getTracks().forEach(
          (track) => track.stop()
        );

        if (!cancelled) {
          setCameraError(
            error instanceof Error
              ? error.message
              : "Camera ဖွင့်၍ မရပါ။"
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;

      stream?.getTracks().forEach(
        (track) => track.stop()
      );

      if (dialog?.open) {
        dialog.close();
      }
    };
  }, [cameraOpen]);

  /* ========================================
     ERROR FOCUS
  ======================================== */

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [error]);

  /* ========================================
     UPDATE FORM
  ======================================== */

  function update(
    key: keyof FormState,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function regenerateId() {
    if (busy) return;

    update("staffId", generateStaffId());
  }

  /* ========================================
     SELECT IMAGE
  ======================================== */

  function selectPhoto(file: File) {
    if (busy) return;

    setError("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError(
        "JPEG၊ PNG သို့မဟုတ် WebP ပုံများသာ Upload လုပ်နိုင်ပါသည်။"
      );

      return;
    }

    if (
      file.size <= 0 ||
      file.size > MAX_IMAGE_SIZE
    ) {
      setError(
        "ဓာတ်ပုံ File Size သည် 2 MB ထက် မကျော်ရပါ။"
      );

      return;
    }

    setImageFile(file);
  }

  function handleImageChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (file) {
      selectPhoto(file);
    }

    event.target.value = "";
  }

  function removePhoto() {
    if (busy) return;

    setImageFile(null);
  }

  /* ========================================
     OPEN / CLOSE CAMERA
  ======================================== */

  function openCamera() {
    if (busy) return;

    setCameraError("");
    setCameraReady(false);
    setCameraOpen(true);
  }

  function closeCamera() {
    setCameraOpen(false);
  }

  /* ========================================
     CAPTURE PHOTO
  ======================================== */

  function capturePhoto() {
    const video = videoRef.current;

    if (
      !video ||
      !cameraReady ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      return;
    }

    const scale = Math.min(
      1,
      960 / Math.max(
        video.videoWidth,
        video.videoHeight
      )
    );

    const canvas =
      document.createElement("canvas");

    canvas.width = Math.round(
      video.videoWidth * scale
    );

    canvas.height = Math.round(
      video.videoHeight * scale
    );

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError(
        "ဓာတ်ပုံ ရိုက်ယူ၍ မရပါ။"
      );

      return;
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError(
            "ဓာတ်ပုံ ပြင်ဆင်၍ မရပါ။"
          );

          return;
        }

        const file = new File(
          [blob],
          `staff-${Date.now()}.jpg`,
          {
            type: "image/jpeg",
          }
        );

        selectPhoto(file);
        closeCamera();
      },
      "image/jpeg",
      0.85
    );
  }

  /* ========================================
     FORM VALIDATION
  ======================================== */

  function validateForm() {
    if (!form.fullName.trim()) {
      return "ဝန်ထမ်းအမည် ထည့်ပေးပါ။";
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim()
      )
    ) {
      return "Email Address မမှန်ပါ။";
    }

    const staffId = Number(form.staffId);

    if (
      !Number.isSafeInteger(staffId) ||
      staffId <= 0
    ) {
      return "Staff ID မမှန်ပါ။";
    }

    if (
      form.password.length < 8 ||
      new TextEncoder().encode(
        form.password
      ).length > 72
    ) {
      return "Password အနည်းဆုံး 8 လုံးနှင့် UTF-8 72 bytes ထက် မကျော်ရပါ။";
    }

    if (
      !roles.some(
        (item) => item.value === form.role
      )
    ) {
      return "Staff Role မမှန်ပါ။";
    }

    if (
      !["ACTIVE", "INACTIVE"].includes(
        form.status
      )
    ) {
      return "Staff Status မမှန်ပါ။";
    }

    if (!form.branch.trim()) {
      return "Branch ထည့်ပေးပါ။";
    }

    if (form.salary.trim()) {
      const salary = Number(form.salary);

      if (
        !Number.isFinite(salary) ||
        salary < 0
      ) {
        return "လစာတန်ဖိုး မမှန်ပါ။";
      }
    }

    if (
      form.dateOfBirth &&
      form.dateOfBirth >
        new Date().toISOString().slice(0, 10)
    ) {
      return "မွေးသက္ကရာဇ် မမှန်ပါ။";
    }

    if (
      !Number.isSafeInteger(shopId) ||
      shopId <= 0
    ) {
      return "Shop ID မမှန်ပါ။";
    }

    return "";
  }

  /* ========================================
     SAVE STAFF
  ======================================== */

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (
      savingRef.current ||
      completedRef.current
    ) {
      return;
    }

    setError("");
    setSuccess("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    savingRef.current = true;

    setBusy(true);

    try {
      /* =================================
         STAFF REQUEST DATA

         Shop ID ကို Browser မှ မပေးပို့ပါ။
         Spring Boot JWT မှ ရယူပါမည်။
      ================================= */

      const payload: StaffInput = {
        staffId: Number(form.staffId),

        fullName: form.fullName.trim(),
        email: form.email.trim(),

        phone: nullable(form.phone),
        nrc: nullable(form.nrc),

        password: form.password,

        dateOfBirth:
          form.dateOfBirth || null,

        role: form.role,

        branch: nullable(form.branch),

        status: form.status,

        startDate:
          form.startDate || null,

        salary:
          form.salary.trim() === ""
            ? null
            : Number(form.salary),

        address:
          nullable(form.address),

        emergencyContact:
          nullable(form.emergencyContact),

        emergencyPhone:
          nullable(form.emergencyPhone),

        note:
          nullable(form.note),
      };

      /* =================================
         MULTIPART FORM DATA
      ================================= */

      const fd = new FormData();

      fd.append(
        "data",
        new Blob(
          [JSON.stringify(payload)],
          {
            type: "application/json",
          }
        )
      );

      if (imageFile) {
        fd.append("file", imageFile);
      }

      /* =================================
         NEXT.JS STAFF API
      ================================= */

      const response = await fetch(
        "/api/staff/with-image",
        {
          method: "POST",

          credentials: "same-origin",

          body: fd,
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      if (response.status === 401) {
        router.replace("/sign-in");

        throw new Error(
          "Session သက်တမ်းကုန်ဆုံးပါပြီ။"
        );
      }

      if (!response.ok) {
        const message =
          typeof result?.message === "string"
            ? result.message
            : `Staff API Error (${response.status})`;

        throw new Error(message);
      }

      const saved = result?.staff ?? result;

      if (
        !saved ||
        !Number.isSafeInteger(saved.id) ||
        saved.id <= 0
      ) {
        throw new Error(
          "Staff သိမ်းဆည်းမှု Response မပြည့်စုံပါ။ ထပ်မသိမ်းမီ Staff List ကို စစ်ဆေးပါ။"
        );
      }

      /* =================================
         SUCCESS
      ================================= */

      completedRef.current = true;

      setSuccess(
        `${form.fullName} ကို ဝန်ထမ်းစာရင်းတွင် ထည့်သွင်းပြီးပါပြီ။`
      );

      setForm((previous) => ({
        ...previous,
        password: "",
      }));

      router.replace("/dashboard/staff");
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "ဝန်ထမ်းအချက်အလက် သိမ်းဆည်း၍ မရပါ။"
      );
    } finally {
      savingRef.current = false;

      if (!completedRef.current) {
        setBusy(false);
      }
    }
  }

  /* ========================================
     PREVIEW HELPERS
  ======================================== */

  const roleLabel =
    roles.find(
      (item) => item.value === form.role
    )?.label ?? form.role;

  const isActive =
    form.status === "ACTIVE";

  const initials =
    form.fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase();

  /* ========================================
     RENDER
  ======================================== */

  return (
    <main
      className="
        mx-auto flex w-full min-w-0
        flex-col gap-3
        px-2 pb-28 pt-2
        sm:px-4
      "
    >
      {/* =================================
          PAGE HEADER
      ================================= */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-3
        "
      >
        <div className="flex items-center gap-3">

          <Link
            href="/dashboard/staff"
            aria-label="Back to staff"
            className="
              flex size-9 shrink-0
              items-center justify-center
              rounded-lg bg-neutral-500/10
              hover:bg-neutral-500/20
            "
          >
            <ArrowLeft size={17} />
          </Link>

          <div>
            <h1
              className="
                flex items-center gap-2
                text-sm font-semibold
                tracking-tight
              "
            >
              <UserRoundPlus
                size={18}
                className="text-blue-500"
              />

              Create Staff
            </h1>

            <p className="mt-1 text-[11px] text-neutral-500">
              Binhlaig Shop · ဝန်ထမ်းအသစ် ထည့်သွင်းရန်
            </p>
          </div>

        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            formRef.current?.requestSubmit()
          }
          className={primaryButton}
        >
          {busy ? (
            <LoaderCircle
              size={16}
              className="animate-spin"
            />
          ) : (
            <Save size={16} />
          )}

          {busy
            ? "Saving..."
            : "Save Staff"}
        </button>
      </header>

      {/* =================================
          ERROR
      ================================= */}

      {error && (
        <div
          ref={errorRef}
          role="alert"
          className="
            flex items-start gap-2
            rounded-xl bg-red-500/10
            p-3 text-xs text-red-600
            dark:text-red-400
          "
        >
          <AlertCircle
            size={17}
            className="shrink-0"
          />

          <p className="flex-1 leading-5">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* =================================
          SUCCESS
      ================================= */}

      {success && (
        <div
          role="status"
          className="
            flex items-center gap-2
            rounded-xl bg-emerald-500/10
            p-3 text-xs
            text-emerald-600
            dark:text-emerald-400
          "
        >
          <CheckCircle2 size={17} />

          {success}
        </div>
      )}

      {/* =================================
          MAIN FORM
      ================================= */}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="min-w-0"
      >
        <fieldset
          disabled={busy}
          className="min-w-0"
        >
          <div
            className="
              grid min-w-0 gap-3
              lg:grid-cols-[minmax(0,1fr)_320px]
              xl:grid-cols-[minmax(0,1fr)_360px]
            "
          >

            {/* =================================
                LEFT SIDE - STAFF INFORMATION
            ================================= */}

            <div className="min-w-0 space-y-3">

              {/* =================================
                  PERSONAL INFORMATION
              ================================= */}

              <section className={panel}>

                <SectionHeader
                  icon={
                    <UserRound
                      size={17}
                      className="text-blue-500"
                    />
                  }
                  title="Personal Information"
                  description="ဝန်ထမ်း၏ ကိုယ်ရေးအချက်အလက်များ ဖြည့်သွင်းပါ။"
                />

                <div className="grid min-w-0 gap-4 sm:grid-cols-2">

                  {/* FULL NAME */}

                  <div className="min-w-0 sm:col-span-2">
                    <label
                      htmlFor="fullName"
                      className={labelClass}
                    >
                      <UserRound size={13} />

                      Full Name

                      <span className="text-red-500">
                        *
                      </span>
                    </label>

                    <input
                      id="fullName"
                      type="text"
                      required
                      maxLength={255}
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) =>
                        update(
                          "fullName",
                          e.target.value
                        )
                      }
                      placeholder="ဝန်ထမ်းအမည်"
                      className={inputClass}
                    />
                  </div>

                  {/* EMAIL */}

                  <div className="min-w-0">
                    <label
                      htmlFor="email"
                      className={labelClass}
                    >
                      <Mail size={13} />
                      Email

                      <span className="text-red-500">
                        *
                      </span>
                    </label>

                    <input
                      id="email"
                      type="email"
                      required
                      maxLength={255}
                      value={form.email}
                      onChange={(e) =>
                        update(
                          "email",
                          e.target.value
                        )
                      }
                      placeholder="staff@example.com"
                      className={inputClass}
                    />
                  </div>

                  {/* PHONE */}

                  <div className="min-w-0">
                    <label
                      htmlFor="phone"
                      className={labelClass}
                    >
                      <Phone size={13} />
                      Phone Number
                    </label>

                    <input
                      id="phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) =>
                        update(
                          "phone",
                          e.target.value
                        )
                      }
                      placeholder="09xxxxxxxxx"
                      maxLength={50}
                      className={inputClass}
                    />
                  </div>

                  {/* STAFF ID */}

                  <div className="min-w-0">
                    <label
                      htmlFor="staffId"
                      className={labelClass}
                    >
                      <FileText size={13} />
                      Staff ID
                    </label>

                    <div className="flex gap-2">

                      <input
                        id="staffId"
                        type="text"
                        value={form.staffId}
                        readOnly
                        className={`
                          ${inputClass}
                          font-mono
                          text-blue-600
                          dark:text-blue-400
                        `}
                      />

                      <button
                        type="button"
                        onClick={regenerateId}
                        aria-label="Generate staff ID"
                        title="Generate new Staff ID"
                        className="
                          flex size-10 shrink-0
                          items-center justify-center
                          rounded-lg bg-blue-500/10
                          text-blue-500
                          hover:bg-blue-500/20
                        "
                      >
                        <RefreshCw size={16} />
                      </button>

                    </div>

                    <p className="mt-1 text-[10px] text-neutral-500">
                      Automatically generated
                    </p>
                  </div>

                  {/* DATE OF BIRTH */}

                  <div className="min-w-0">
                    <label
                      htmlFor="dateOfBirth"
                      className={labelClass}
                    >
                      <CalendarDays size={13} />
                      Date of Birth
                    </label>

                    <input
                      id="dateOfBirth"
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) =>
                        update(
                          "dateOfBirth",
                          e.target.value
                        )
                      }
                      className={`
                        ${inputClass}
                        dark:[color-scheme:dark]
                      `}
                    />
                  </div>

                  {/* NRC */}

                  <div className="min-w-0">
                    <label
                      htmlFor="nrc"
                      className={labelClass}
                    >
                      <FileText size={13} />
                      NRC / ID
                    </label>

                    <input
                      id="nrc"
                      type="text"
                      maxLength={255}
                      value={form.nrc}
                      onChange={(e) =>
                        update(
                          "nrc",
                          e.target.value
                        )
                      }
                      placeholder="မှတ်ပုံတင်အမှတ်"
                      className={inputClass}
                    />
                  </div>

                  {/* PASSWORD */}

                  <div className="min-w-0">
                    <label
                      htmlFor="password"
                      className={labelClass}
                    >
                      <KeyRound size={13} />
                      Login Password

                      <span className="text-red-500">
                        *
                      </span>
                    </label>

                    <input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) =>
                        update(
                          "password",
                          e.target.value
                        )
                      }
                      placeholder="Minimum 8 characters"
                      className={inputClass}
                    />
                  </div>

                  {/* ADDRESS */}

                  <div className="min-w-0 sm:col-span-2">
                    <label
                      htmlFor="address"
                      className={labelClass}
                    >
                      <MapPin size={13} />
                      Address
                    </label>

                    <textarea
                      id="address"
                      rows={3}
                      maxLength={1000}
                      value={form.address}
                      onChange={(e) =>
                        update(
                          "address",
                          e.target.value
                        )
                      }
                      placeholder="နေရပ်လိပ်စာ"
                      className={`
                        ${inputClass}
                        h-auto min-h-20
                        resize-y py-3
                      `}
                    />
                  </div>

                </div>
              </section>

              {/* =================================
                  WORK INFORMATION
              ================================= */}

              <section className={panel}>

                <SectionHeader
                  icon={
                    <BriefcaseBusiness
                      size={17}
                      className="text-violet-500"
                    />
                  }
                  title="Work Information"
                  description="ရာထူး၊ လစာနှင့် အလုပ်အကိုင် အချက်အလက်များ"
                />

                <div className="grid min-w-0 gap-4 sm:grid-cols-2">

                  {/* ROLE */}

                  <div className="min-w-0">
                    <label
                      htmlFor="role"
                      className={labelClass}
                    >
                      <ShieldCheck size={13} />
                      Staff Role
                    </label>

                    <select
                      id="role"
                      value={form.role}
                      onChange={(e) =>
                        update(
                          "role",
                          e.target.value
                        )
                      }
                      className={`
                        ${inputClass}
                        dark:[color-scheme:dark]
                      `}
                      required
                    >
                      {roles.map((item) => (
                        <option
                          key={item.value}
                          value={item.value}
                        >
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* STATUS */}

                  <div className="min-w-0">
                    <label
                      htmlFor="status"
                      className={labelClass}
                    >
                      Account Status
                    </label>

                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) =>
                        update(
                          "status",
                          e.target.value
                        )
                      }
                      className={`
                        ${inputClass}
                        dark:[color-scheme:dark]
                      `}
                    >
                      <option value="ACTIVE">
                        Active
                      </option>

                      <option value="INACTIVE">
                        Inactive
                      </option>
                    </select>
                  </div>

                  {/* BRANCH */}

                  <div className="min-w-0">
                    <label
                      htmlFor="branch"
                      className={labelClass}
                    >
                      <Building2 size={13} />
                      Branch
                    </label>

                    <input
                      id="branch"
                      type="text"
                      required
                      maxLength={255}
                      value={form.branch}
                      onChange={(e) =>
                        update(
                          "branch",
                          e.target.value
                        )
                      }
                      placeholder="Main Branch"
                      className={inputClass}
                    />
                  </div>

                  {/* START DATE */}

                  <div className="min-w-0">
                    <label
                      htmlFor="startDate"
                      className={labelClass}
                    >
                      <CalendarDays size={13} />
                      Start Date
                    </label>

                    <input
                      id="startDate"
                      type="date"
                      value={form.startDate}
                      onChange={(e) =>
                        update(
                          "startDate",
                          e.target.value
                        )
                      }
                      className={`
                        ${inputClass}
                        dark:[color-scheme:dark]
                      `}
                    />
                  </div>

                  {/* SALARY */}

                  <div className="min-w-0 sm:col-span-2">
                    <label
                      htmlFor="salary"
                      className={labelClass}
                    >
                      <Wallet size={13} />
                      Base Salary
                    </label>

                    <div className="relative">
                      <input
                        id="salary"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={form.salary}
                        onChange={(e) =>
                          update(
                            "salary",
                            e.target.value
                          )
                        }
                        placeholder="0"
                        className={`
                          ${inputClass}
                          pr-16 text-right
                          tabular-nums
                        `}
                      />

                      <span
                        className="
                          pointer-events-none
                          absolute right-3
                          top-1/2 -translate-y-1/2
                          text-xs text-neutral-500
                        "
                      >
                        MMK
                      </span>
                    </div>
                  </div>

                </div>
              </section>

              {/* =================================
                  EMERGENCY INFORMATION
              ================================= */}

              <section className={panel}>

                <SectionHeader
                  icon={
                    <Phone
                      size={17}
                      className="text-amber-500"
                    />
                  }
                  title="Emergency & Notes"
                  description="အရေးပေါ်ဆက်သွယ်ရန်နှင့် အခြားမှတ်ချက်များ"
                />

                <div className="grid min-w-0 gap-4 sm:grid-cols-2">

                  <div className="min-w-0">
                    <label
                      htmlFor="emergencyContact"
                      className={labelClass}
                    >
                      Emergency Contact
                    </label>

                    <input
                      id="emergencyContact"
                      type="text"
                      maxLength={255}
                      value={form.emergencyContact}
                      onChange={(e) =>
                        update(
                          "emergencyContact",
                          e.target.value
                        )
                      }
                      placeholder="Contact person"
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="emergencyPhone"
                      className={labelClass}
                    >
                      Emergency Phone
                    </label>

                    <input
                      id="emergencyPhone"
                      type="tel"
                      maxLength={50}
                      value={form.emergencyPhone}
                      onChange={(e) =>
                        update(
                          "emergencyPhone",
                          e.target.value
                        )
                      }
                      placeholder="Phone number"
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0 sm:col-span-2">
                    <label
                      htmlFor="note"
                      className={labelClass}
                    >
                      <FileText size={13} />
                      Notes
                    </label>

                    <textarea
                      id="note"
                      rows={3}
                      maxLength={2000}
                      value={form.note}
                      onChange={(e) =>
                        update(
                          "note",
                          e.target.value
                        )
                      }
                      placeholder="Additional notes..."
                      className={`
                        ${inputClass}
                        h-auto min-h-24
                        resize-y py-3
                      `}
                    />
                  </div>

                </div>
              </section>

            </div>

            {/* =================================
                RIGHT SIDE - STAFF PREVIEW
            ================================= */}

            <aside className="min-w-0">

              <div className="space-y-3 lg:sticky lg:top-4">

                {/* =================================
                    STAFF PROFILE PREVIEW
                ================================= */}

                <section className={panel}>

                  <SectionHeader
                    icon={
                      <Users
                        size={17}
                        className="text-blue-500"
                      />
                    }
                    title="Staff Preview"
                    description="ဖြည့်သွင်းထားသော အချက်အလက်"
                  />

                  <div
                    className="
                      relative overflow-hidden
                      rounded-xl
                      bg-gradient-to-br
                      from-blue-500/15
                      via-indigo-500/5
                      to-cyan-500/10
                      p-4
                    "
                  >
                    <div
                      className="
                        pointer-events-none
                        absolute -right-12 -top-12
                        size-40 rounded-full
                        bg-blue-500/20
                        blur-3xl
                      "
                    />

                    <div
                      className="
                        relative flex flex-col
                        items-center text-center
                      "
                    >

                      {/* PROFILE PHOTO */}

                      <div className="relative">

                        <div
                          className="
                            flex size-24
                            items-center justify-center
                            overflow-hidden rounded-full
                            bg-blue-500/10
                            text-blue-500
                            ring-4 ring-blue-500/10
                          "
                        >
                          {imagePreview ? (
                            <img
                              src={imagePreview}
                              alt="Staff photo preview"
                              className="
                                h-full w-full
                                object-cover
                              "
                            />
                          ) : initials ? (
                            <span className="text-2xl font-semibold">
                              {initials}
                            </span>
                          ) : (
                            <UserRound size={44} />
                          )}
                        </div>

                        {/* ACTIVE STATUS */}

                        <span
                          className={`
                            absolute bottom-1 right-1
                            size-4 rounded-full
                            border-2 border-white
                            dark:border-neutral-900
                            ${
                              isActive
                                ? "bg-emerald-500"
                                : "bg-red-500"
                            }
                          `}
                        />

                      </div>

                      <h3
                        className="
                          mt-4 max-w-full
                          break-words
                          text-base font-semibold
                        "
                      >
                        {form.fullName ||
                          "New Staff Member"}
                      </h3>

                      <p className="mt-1 max-w-full break-all text-xs text-neutral-500">
                        {form.email ||
                          "staff@example.com"}
                      </p>

                      <div className="mt-3 flex flex-wrap justify-center gap-2">

                        <span
                          className="
                            rounded-md
                            bg-blue-500/10
                            px-2 py-1
                            font-mono text-[11px]
                            text-blue-600
                            dark:text-blue-400
                          "
                        >
                          ID: {form.staffId || "—"}
                        </span>

                        <span
                          className="
                            rounded-md
                            bg-violet-500/10
                            px-2 py-1
                            text-[11px]
                            text-violet-600
                            dark:text-violet-400
                          "
                        >
                          {roleLabel}
                        </span>

                        <span
                          className={`
                            rounded-md px-2 py-1
                            text-[11px]
                            ${
                              isActive
                                ? `
                                  bg-emerald-500/10
                                  text-emerald-600
                                  dark:text-emerald-400
                                `
                                : `
                                  bg-red-500/10
                                  text-red-500
                                `
                            }
                          `}
                        >
                          {isActive
                            ? "Active"
                            : "Inactive"}
                        </span>

                      </div>
                    </div>
                  </div>

                  {/* PREVIEW INFORMATION */}

                  <div className="mt-3 space-y-1">

                    {[
                      {
                        label: "Shop ID",
                        value: String(shopId),
                      },
                      {
                        label: "Staff ID",
                        value: form.staffId || "—",
                      },
                      {
                        label: "Phone",
                        value: form.phone || "—",
                      },
                      {
                        label: "Branch",
                        value: form.branch || "—",
                      },
                      {
                        label: "Start Date",
                        value: form.startDate || "—",
                      },
                      {
                        label: "Salary",
                        value: formatMoney(form.salary),
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="
                          flex items-start
                          justify-between gap-3
                          border-b
                          border-neutral-500/10
                          py-2.5 text-xs
                          last:border-0
                        "
                      >
                        <span className="shrink-0 text-neutral-500">
                          {item.label}
                        </span>

                        <span className="min-w-0 break-words text-right font-medium">
                          {item.value}
                        </span>
                      </div>
                    ))}

                  </div>

                </section>

                {/* =================================
                    STAFF PHOTO UPLOAD
                ================================= */}

                <section className={panel}>

                  <SectionHeader
                    icon={
                      <ImagePlus
                        size={17}
                        className="text-blue-500"
                      />
                    }
                    title="Staff Photo"
                    description="ဝန်ထမ်း၏ Profile Image"
                  />

                  {/* NATIVE FILE INPUT */}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                    aria-label="Select staff photo"
                  />

                  {/* NATIVE CAMERA INPUT */}

                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleImageChange}
                    className="hidden"
                    aria-label="Take staff photo"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    className="
                      flex w-full flex-col
                      items-center justify-center
                      gap-2 rounded-xl
                      border border-dashed
                      border-blue-500/30
                      bg-blue-500/5
                      p-5
                      transition-colors
                      hover:bg-blue-500/10
                    "
                  >
                    <ImagePlus
                      size={28}
                      className="text-blue-500"
                    />

                    <span className="text-xs font-medium">
                      Upload Staff Photo
                    </span>

                    <span className="text-[10px] text-neutral-500">
                      JPEG, PNG, WebP · Max 2 MB
                    </span>
                  </button>

                  {/* PHOTO FILE INFORMATION */}

                  {imageFile && (
                    <div
                      className="
                        mt-3 flex items-center
                        gap-2 rounded-lg
                        bg-neutral-500/5 p-2
                      "
                    >
                      {imagePreview && (
                        <img
                          src={imagePreview}
                          alt="Selected staff photo"
                          className="
                            size-10 shrink-0
                            rounded-lg object-cover
                          "
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-medium">
                          {imageFile.name}
                        </p>

                        <p className="mt-1 text-[10px] text-neutral-500">
                          {(
                            imageFile.size / 1024
                          ).toFixed(1)}{" "}
                          KB
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={removePhoto}
                        aria-label="Remove photo"
                        className="
                          flex size-8 shrink-0
                          items-center justify-center
                          rounded-lg
                          bg-red-500/10
                          text-red-500
                        "
                      >
                        <X size={15} />
                      </button>
                    </div>
                  )}

                  {/* CAMERA ACTIONS */}

                  <div className="mt-3 grid grid-cols-2 gap-2">

                    <button
                      type="button"
                      onClick={openCamera}
                      className={secondaryButton}
                    >
                      <Camera
                        size={15}
                        className="text-blue-500"
                      />

                      Camera
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        cameraInputRef.current?.click()
                      }
                      className={secondaryButton}
                    >
                      <ImagePlus
                        size={15}
                        className="text-blue-500"
                      />

                      Take Photo
                    </button>

                  </div>

                </section>

                {/* =================================
                    SECURITY INFORMATION
                ================================= */}

                <section
                  className="
                    flex items-start gap-3
                    rounded-xl
                    bg-emerald-500/5
                    p-3
                  "
                >
                  <ShieldCheck
                    size={20}
                    className="
                      mt-0.5 shrink-0
                      text-emerald-500
                    "
                  />

                  <div>
                    <p className="text-xs font-semibold">
                      Secure Staff Account
                    </p>

                    <p className="mt-1 text-[11px] leading-5 text-neutral-500">
                      ဝန်ထမ်း၏ Login Password ကို
                      Spring Boot မှ Hash ပြုလုပ်၍
                      သိမ်းဆည်းပေးပါမည်။
                    </p>
                  </div>
                </section>

                {/* =================================
                    FORM ACTIONS
                ================================= */}

                <div className="grid grid-cols-2 gap-2">

                  <Link
                    href="/dashboard/staff"
                    className={secondaryButton}
                  >
                    <ArrowLeft size={15} />

                    Cancel
                  </Link>

                  <button
                    type="submit"
                    disabled={busy}
                    className={primaryButton}
                  >
                    {busy ? (
                      <LoaderCircle
                        size={15}
                        className="animate-spin"
                      />
                    ) : (
                      <Save size={15} />
                    )}

                    {busy
                      ? "Saving..."
                      : "Create Staff"}
                  </button>

                </div>

              </div>
            </aside>

          </div>
        </fieldset>
      </form>

      {/* =================================
          CAMERA DIALOG

          Native HTML Dialog
      ================================= */}

      <dialog
        ref={cameraDialogRef}
        aria-label="Staff photo camera"
        onCancel={(event) => {
          event.preventDefault();
          closeCamera();
        }}
        className="
          fixed inset-0 m-auto
          w-[94vw] max-w-lg
          max-h-[90dvh] overflow-y-auto
          rounded-2xl bg-white p-0
          text-neutral-900 shadow-2xl
          backdrop:bg-black/60
          backdrop:backdrop-blur-sm
          dark:bg-neutral-900
          dark:text-neutral-100
        "
      >
        {cameraOpen && (
          <>
            <header
              className="
                flex items-center
                justify-between gap-2
                border-b
                border-neutral-500/10
                px-4 py-3
              "
            >
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Camera
                  size={18}
                  className="text-blue-500"
                />

                Staff Photo
              </h2>

              <button
                type="button"
                onClick={closeCamera}
                aria-label="Close camera"
                className="
                  flex size-8 items-center
                  justify-center rounded-lg
                  hover:bg-neutral-500/10
                "
              >
                <X size={18} />
              </button>
            </header>

            <div className="space-y-3 p-4">

              {cameraError && (
                <p
                  role="alert"
                  className="
                    rounded-lg bg-red-500/10
                    p-3 text-xs text-red-500
                  "
                >
                  {cameraError}
                </p>
              )}

              <div
                className="
                  relative aspect-[4/3]
                  overflow-hidden
                  rounded-xl bg-black
                "
              >
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="
                    h-full w-full
                    object-contain
                  "
                />

                {!cameraReady &&
                  !cameraError && (
                    <div
                      className="
                        absolute inset-0
                        flex flex-col
                        items-center
                        justify-center gap-3
                        text-white
                      "
                    >
                      <LoaderCircle
                        size={26}
                        className="animate-spin"
                      />

                      <span className="text-xs">
                        Opening camera...
                      </span>
                    </div>
                  )}
              </div>

              <div className="grid grid-cols-2 gap-2">

                <button
                  type="button"
                  onClick={closeCamera}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={!cameraReady}
                  onClick={capturePhoto}
                  className={primaryButton}
                >
                  <Camera size={16} />

                  Capture Photo
                </button>

              </div>

              {cameraError && (
                <button
                  type="button"
                  onClick={() => {
                    closeCamera();
                    fileInputRef.current?.click();
                  }}
                  className={`${secondaryButton} w-full`}
                >
                  <ImagePlus size={15} />

                  Upload Instead
                </button>
              )}

            </div>
          </>
        )}
      </dialog>

      {/* =================================
          PAGE FOOTER
      ================================= */}

      <p className="text-right text-[10px] text-neutral-500">
        Binhlaig Shop · Staff Management
      </p>

    </main>
  );
}