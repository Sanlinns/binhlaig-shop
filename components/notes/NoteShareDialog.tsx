"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  X,
  Copy,
  Check,
  Link2,
  LoaderCircle,
  Ban,
  RefreshCw,
  Share2,
  Plus,
} from "lucide-react";

import type {
  NoteShareLink,
} from "@/lib/notes/share-types";

type Props = {
  open: boolean;
  onClose: () => void;
};

const inputStyle = `
  h-12 w-full rounded-xl
  border border-zinc-200
  bg-transparent px-4
  text-sm outline-none
  focus:border-blue-500
  dark:border-white/10
  dark:bg-zinc-900
`;

export default function NoteShareDialog({
  open,
  onClose,
}: Props) {
  const [links, setLinks] =
    useState<NoteShareLink[]>([]);

  const [name, setName] =
    useState("");

  const [days, setDays] =
    useState(7);

  const [allowImages, setAllowImages] =
    useState(true);

  const [maxImages, setMaxImages] =
    useState(5);

  const [limit, setLimit] =
    useState(100);

  const [shareUrl, setShareUrl] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [copied, setCopied] =
    useState(false);

  const [error, setError] =
    useState("");

  const [createdId, setCreatedId] =
    useState("");

  useEffect(() => {
    if (!open) return;

    const controller =
      new AbortController();

    async function load() {
      try {
        const response = await fetch(
          "/api/notes/shares",
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ??
              "Share Links ရယူ၍မရပါ။"
          );
        }

        if (Array.isArray(data)) {
          setLinks(data);
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Load failed"
        );
      }
    }

    void load();

    return () => {
      controller.abort();
    };
  }, [open]);

  async function createLink() {
    if (!name.trim() || busy) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        "/api/notes/shares",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            linkName: name.trim(),
            allowImages,
            maxImages,
            maxSubmissions: limit,
            expiresInDays: days,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.token) {
        throw new Error(
          data.message ??
            "Share Link ထုတ်၍မရပါ။"
        );
      }

      const url =
        `${window.location.origin}` +
        `/share/notes#token=${encodeURIComponent(
          data.token
        )}`;

      setShareUrl(url);
      setCreatedId(data.id);

      setCopied(false);

      const link: NoteShareLink = {
        id: data.id,
        linkName: data.linkName,
        active: data.active,
        allowImages: data.allowImages,
        maxImages: data.maxImages,
        maxSubmissions:
          data.maxSubmissions,
        submissionCount:
          data.submissionCount,
        expiresAt: data.expiresAt,
        createdAt: data.createdAt,
        status: "ACTIVE",
      };

      setLinks((previous) => [
        link,
        ...previous,
      ]);

      setName("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Create failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!shareUrl) return;

    try {
      await navigator.clipboard.writeText(
        shareUrl
      );

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setError(
        "Link ကို ရွေးပြီး ကိုယ်တိုင် Copy ယူပါ။"
      );
    }
  }

  async function manageLink(
    id: string,
    action: "revoke" | "rotate"
  ) {
    if (busy) return;

    const confirmed = window.confirm(
      action === "revoke"
        ? "Share Link ကို ပိတ်မည်လား။"
        : "မူလ Link အလုပ်မလုပ်တော့ပါ။ Link အသစ်ထုတ်မည်လား။"
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `/api/notes/shares/${id}/${action}`,
        {
          method:
            action === "revoke"
              ? "PATCH"
              : "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ??
            "Action failed"
        );
      }

      if (action === "revoke") {
        setLinks((previous) =>
          previous.map((link) =>
            link.id === id
              ? {
                  ...link,
                  active: false,
                  status: "REVOKED",
                }
              : link
          )
        );

        if (createdId === id) {
          setShareUrl("");
          setCreatedId("");
        }
      } else {
        if (!data.token) {
          throw new Error(
            "Link အသစ် မရရှိပါ။"
          );
        }

        setCreatedId(id);

        setShareUrl(
          `${window.location.origin}` +
            `/share/notes#token=${encodeURIComponent(
              data.token
            )}`
        );

        setCopied(false);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Action failed"
      );
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="
        fixed inset-0 z-[150]
        flex items-center justify-center
        bg-black/45 p-4
        backdrop-blur-sm
      "
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share Notes"
        className="
          max-h-[92dvh] w-full
          max-w-xl overflow-y-auto
          rounded-3xl
          border border-zinc-200
          bg-white p-5 shadow-2xl
          dark:border-white/10
          dark:bg-zinc-900
          md:p-7
        "
      >
        {/* HEADER */}

        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="
                flex size-12
                items-center justify-center
                rounded-2xl bg-blue-500/10
              "
            >
              <Share2
                size={23}
                className="text-blue-500"
              />
            </div>

            <div>
              <h2 className="text-lg font-semibold">
                Share Notes
              </h2>

              <p className="text-xs text-zinc-400">
                Public submission link
              </p>
            </div>
          </div>

          <button
            disabled={busy}
            onClick={onClose}
            className="rounded-xl p-2"
          >
            <X size={20} />
          </button>
        </div>

        {/* CREATE FORM */}

        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm">
              Share Link Name
            </label>

            <input
              value={name}
              maxLength={160}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="နေ့စဉ် ကုန်ဝယ်ဘောက်ချာ"
              className={inputStyle}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-2 block text-sm">
                Link Expiration
              </label>

              <select
                value={days}
                onChange={(event) =>
                  setDays(
                    Number(event.target.value)
                  )
                }
                className={inputStyle}
              >
                <option value={1}>
                  1 Day
                </option>

                <option value={7}>
                  7 Days
                </option>

                <option value={30}>
                  30 Days
                </option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm">
                Submission Limit
              </label>

              <input
                type="number"
                min={1}
                max={10000}
                value={limit}
                onChange={(event) =>
                  setLimit(
                    Number(event.target.value)
                  )
                }
                className={inputStyle}
              />
            </div>
          </div>

          <label
            className="
              flex items-center
              justify-between
              rounded-2xl
              bg-zinc-100 p-4
              dark:bg-white/5
            "
          >
            <span className="text-sm font-medium">
              Allow Camera & Images
            </span>

            <input
              type="checkbox"
              checked={allowImages}
              onChange={(event) =>
                setAllowImages(
                  event.target.checked
                )
              }
              className="size-5 accent-blue-600"
            />
          </label>

          {allowImages && (
            <div>
              <label className="mb-2 block text-sm">
                Images per Note
              </label>

              <select
                value={maxImages}
                onChange={(event) =>
                  setMaxImages(
                    Number(event.target.value)
                  )
                }
                className={inputStyle}
              >
                {[1, 2, 3, 5, 10].map(
                  (value) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {value} Images
                    </option>
                  )
                )}
              </select>
            </div>
          )}

          <button
            onClick={() => void createLink()}
            disabled={
              busy ||
              !name.trim() ||
              limit < 1 ||
              limit > 10000
            }
            className="
              flex h-12 w-full
              items-center justify-center
              gap-2 rounded-xl
              bg-blue-600 text-sm
              font-medium text-white
              hover:bg-blue-700
              disabled:opacity-40
            "
          >
            {busy ? (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            ) : (
              <Plus size={18} />
            )}

            Create Share Link
          </button>
        </div>

        {/* GENERATED LINK */}

        {shareUrl && (
          <div
            className="
              mt-5 rounded-2xl
              border border-emerald-500/20
              bg-emerald-500/5 p-4
            "
          >
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-emerald-500">
              <Check size={17} />

              Share Link Ready
            </div>

            <input
              readOnly
              value={shareUrl}
              onFocus={(event) =>
                event.target.select()
              }
              className="
                mb-3 h-11 w-full
                rounded-xl border
                border-emerald-500/20
                bg-transparent px-3
                text-xs outline-none
              "
            />

            <button
              onClick={() => void copyLink()}
              className="
                flex w-full items-center
                justify-center gap-2
                rounded-xl bg-emerald-600
                py-3 text-sm text-white
              "
            >
              {copied ? (
                <Check size={17} />
              ) : (
                <Copy size={17} />
              )}

              {copied
                ? "Copied"
                : "Copy Share Link"}
            </button>

            <p className="mt-3 text-xs leading-6 text-zinc-500">
              Link ကို အခု Copy ယူထားပါ။
              Page Reload လုပ်ပြီးပါက
              မူလ Token ကို ပြန်ယူ၍မရပါ။
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </p>
        )}

        {/* EXISTING LINKS */}

        <div className="mt-7">
          <h3 className="mb-4 text-sm font-semibold">
            Share Links ({links.length})
          </h3>

          <div className="space-y-3">
            {links.map((link) => {
              const active =
                link.active &&
                (!link.status ||
                  link.status === "ACTIVE");

              return (
                <div
                  key={link.id}
                  className="
                    rounded-2xl border
                    border-zinc-200 p-4
                    dark:border-white/10
                  "
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Link2
                        size={17}
                        className="shrink-0 text-blue-500"
                      />

                      <span className="truncate text-sm font-medium">
                        {link.linkName}
                      </span>
                    </div>

                    <span
                      className={`
                        rounded-full px-2.5 py-1
                        text-[10px] font-medium
                        ${
                          active
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-red-500/10 text-red-500"
                        }
                      `}
                    >
                      {link.status ??
                        (active
                          ? "ACTIVE"
                          : "REVOKED")}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-zinc-400">
                    <p>
                      Submitted{" "}
                      {link.submissionCount}
                      {" / "}
                      {link.maxSubmissions}
                    </p>

                    <p>
                      Expires{" "}
                      {new Date(
                        link.expiresAt
                      ).toLocaleString()}
                    </p>
                  </div>

                  {active && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {createdId === link.id &&
                        shareUrl && (
                          <button
                            onClick={() =>
                              void copyLink()
                            }
                            className="flex items-center gap-1.5 text-xs text-emerald-500"
                          >
                            <Copy size={14} />
                            Copy
                          </button>
                        )}

                      <button
                        disabled={busy}
                        onClick={() =>
                          void manageLink(
                            link.id,
                            "rotate"
                          )
                        }
                        className="flex items-center gap-1.5 text-xs text-blue-500"
                      >
                        <RefreshCw size={14} />

                        New Link
                      </button>

                      <button
                        disabled={busy}
                        onClick={() =>
                          void manageLink(
                            link.id,
                            "revoke"
                          )
                        }
                        className="flex items-center gap-1.5 text-xs text-red-500"
                      >
                        <Ban size={14} />

                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {!links.length && (
              <p className="py-5 text-center text-sm text-zinc-400">
                No share links yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}