"use client";

/* eslint-disable @next/next/no-img-element */

import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import ReactMarkdown from "react-markdown";

import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

import {
  Check,
  Copy,
  Code2,
  ImageOff,
  LoaderCircle,
  Maximize2,
  Download,
  ExternalLink,
} from "lucide-react";

import NoteImageViewer from "./NoteImageViewer";

import "highlight.js/styles/github-dark.css";

/* =========================================
   TYPES
========================================= */

type Props = {
  content: string;
  noteId: string;
};

type SelectedImage = {
  src: string;
  alt: string;
};

type CodeBlockProps = {
  children?: React.ReactNode;
};

type MarkdownImageProps = {
  src: string;
  alt: string;
  onPreview: (image: SelectedImage) => void;
};

/* =========================================
   VALIDATE PRIVATE NOTE IMAGE
========================================= */

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function isAllowedImage(
  src: string,
  noteId: string
) {
  if (!UUID_PATTERN.test(noteId)) {
    return false;
  }

  const prefix =
    `/api/notes/${noteId}/images/`;

  if (!src.startsWith(prefix)) {
    return false;
  }

  const imageId = src.slice(prefix.length);

  return UUID_PATTERN.test(imageId);
}

/* =========================================
   CODE BLOCK
========================================= */

function CodeBlock({
  children,
}: CodeBlockProps) {
  const preRef =
    useRef<HTMLPreElement>(null);

  const timerRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null
    );

  const [copied, setCopied] =
    useState(false);

  const [failed, setFailed] =
    useState(false);

  /* DETECT CODE LANGUAGE */

  let language = "Code";

  if (
    React.isValidElement<{
      className?: string;
    }>(children)
  ) {
    const className =
      children.props.className ?? "";

    const match =
      /language-([\w+#.-]+)/.exec(className);

    if (match) {
      language = match[1];
    }
  }

  /* CLEANUP */

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  /* COPY CODE */

  async function copyCode() {
    const text =
      preRef.current?.textContent ?? "";

    if (!text) return;

    try {
      await navigator.clipboard.writeText(
        text
      );

      setCopied(true);
      setFailed(false);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  }

  return (
    <div
      className="
        group my-6
        min-w-0 overflow-hidden
        rounded-2xl
        border border-zinc-800
        bg-[#0d1117]
        shadow-sm
      "
    >
      {/* CODE HEADER */}

      <div
        className="
          flex items-center
          justify-between gap-3
          border-b border-white/10
          bg-white/[0.04]
          px-4 py-3
        "
      >
        <div className="flex items-center gap-2">
          <Code2
            size={16}
            className="text-blue-400"
          />

          <span
            className="
              font-mono text-xs
              font-medium text-zinc-400
            "
          >
            {language}
          </span>
        </div>

        <button
          type="button"
          onClick={copyCode}
          title="Copy code"
          className="
            flex items-center gap-2
            rounded-lg px-2.5 py-1.5
            text-xs text-zinc-300
            transition-all
            hover:bg-white/10
            hover:text-white
          "
        >
          {copied ? (
            <>
              <Check
                size={15}
                className="text-emerald-400"
              />

              <span className="text-emerald-400">
                Copied
              </span>
            </>
          ) : (
            <>
              <Copy size={15} />

              <span>
                {failed
                  ? "Copy failed"
                  : "Copy code"}
              </span>
            </>
          )}
        </button>
      </div>

      {/* CODE CONTENT */}

      <pre
        ref={preRef}
        className="
          m-0 max-w-full
          overflow-x-auto
          bg-[#0d1117]
          p-4 md:p-5
          font-mono
          text-[13px] leading-7
          text-zinc-100
          [tab-size:2]
          [&>code]:block
          [&>code]:bg-transparent
          [&>code]:p-0
          [&>code]:text-inherit
        "
      >
        {children}
      </pre>
    </div>
  );
}

/* =========================================
   MARKDOWN IMAGE
========================================= */

function MarkdownImage({
  src,
  alt,
  onPreview,
}: MarkdownImageProps) {
  const [loading, setLoading] =
    useState(true);

  const [failed, setFailed] =
    useState(false);

  const [retry, setRetry] =
    useState(0);

  function retryImage() {
    setLoading(true);
    setFailed(false);

    setRetry((previous) => previous + 1);
  }

  return (
    <span
      className="
        group relative
        my-5 block w-fit max-w-full
        overflow-hidden rounded-2xl
        border border-zinc-200/80
        bg-zinc-50
        shadow-sm transition-all
        duration-300
        hover:shadow-lg
        dark:border-white/10
        dark:bg-zinc-900
      "
    >
      {/* LOADING */}

      {loading && !failed && (
        <span
          className="
            flex h-44 w-64
            max-w-full
            flex-col items-center
            justify-center gap-3
          "
        >
          <LoaderCircle
            size={26}
            className="
              animate-spin text-blue-500
            "
          />

          <span className="text-xs text-zinc-400">
            Loading image...
          </span>
        </span>
      )}

      {/* ERROR */}

      {failed && (
        <span
          className="
            flex min-h-44 w-64
            max-w-full flex-col
            items-center justify-center
            gap-3 p-5
          "
        >
          <span
            className="
              flex size-12
              items-center justify-center
              rounded-2xl bg-red-500/10
            "
          >
            <ImageOff
              size={23}
              className="text-red-500"
            />
          </span>

          <span className="text-sm text-zinc-500">
            ပုံဖွင့်၍ မရပါ။
          </span>

          <button
            type="button"
            onClick={retryImage}
            className="
              rounded-xl
              bg-blue-500/10
              px-4 py-2 text-xs
              font-medium text-blue-500
              transition
              hover:bg-blue-500/20
            "
          >
            Retry
          </button>
        </span>
      )}

      {/* IMAGE */}

      {!failed && (
        <button
          type="button"
          aria-label="Open full screen image"
          onClick={() =>
            onPreview({
              src,
              alt,
            })
          }
          className="
            block max-w-full
            cursor-zoom-in overflow-hidden
          "
        >
          <img
            key={retry}
            src={src}
            alt={alt || "Note Image"}
            loading="lazy"
            decoding="async"
            onLoad={() => {
              setLoading(false);
              setFailed(false);
            }}
            onError={() => {
              setLoading(false);
              setFailed(true);
            }}
            className={`
              block h-auto
              max-h-[520px]
              max-w-full
              object-contain
              transition-transform
              duration-300
              group-hover:scale-[1.02]
              ${
                loading
                  ? "absolute inset-0 opacity-0"
                  : "relative opacity-100"
              }
            `}
          />
        </button>
      )}

      {/* IMAGE ACTIONS */}

      {!loading && !failed && (
        <span
          className="
            absolute right-3 top-3
            flex items-center gap-2
            opacity-100 transition-opacity
            md:opacity-0
            md:group-hover:opacity-100
            md:group-focus-within:opacity-100
          "
        >
          <button
            type="button"
            onClick={() =>
              onPreview({
                src,
                alt,
              })
            }
            title="Full screen"
            className="
              flex size-9
              items-center justify-center
              rounded-full
              bg-black/60 text-white
              backdrop-blur-md
              transition
              hover:bg-black/80
            "
          >
            <Maximize2 size={16} />
          </button>

          <a
            href={src}
            download
            title="Download image"
            className="
              flex size-9
              items-center justify-center
              rounded-full
              bg-black/60 text-white
              backdrop-blur-md
              transition
              hover:bg-black/80
            "
          >
            <Download size={16} />
          </a>
        </span>
      )}

      {/* IMAGE CAPTION */}

      {!loading &&
        !failed &&
        alt &&
        alt !== "Image" &&
        alt !== "Note Image" && (
          <span
            className="
              block border-t
              border-zinc-200/70
              px-4 py-2.5
              text-center text-xs
              text-zinc-500
              dark:border-white/10
              dark:text-zinc-400
            "
          >
            {alt}
          </span>
        )}
    </span>
  );
}

/* =========================================
   MAIN MARKDOWN COMPONENT
========================================= */

export default function NoteMarkdown({
  content,
  noteId,
}: Props) {
  const [selectedImage, setSelectedImage] =
    useState<SelectedImage | null>(null);

  return (
    <>
      <article
        className="
          min-w-0 max-w-full
          break-words
          text-[15px]
          leading-8
          text-zinc-800
          dark:text-zinc-200
          md:text-base
          md:leading-9
          [overflow-wrap:anywhere]
        "
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeHighlight]}
          skipHtml
          components={{
            /* ================================
               HEADINGS
            ================================ */

            h1: ({ children }) => (
              <h1
                className="
                  mb-5 mt-8
                  text-2xl font-bold
                  leading-relaxed
                  tracking-tight
                  text-zinc-950
                  first:mt-0
                  dark:text-white
                  md:text-3xl
                "
              >
                {children}
              </h1>
            ),

            h2: ({ children }) => (
              <h2
                className="
                  mb-4 mt-7
                  text-xl font-semibold
                  leading-relaxed
                  text-zinc-900
                  first:mt-0
                  dark:text-zinc-100
                  md:text-2xl
                "
              >
                {children}
              </h2>
            ),

            h3: ({ children }) => (
              <h3
                className="
                  mb-3 mt-6
                  text-lg font-semibold
                  leading-relaxed
                  text-zinc-900
                  dark:text-zinc-100
                  md:text-xl
                "
              >
                {children}
              </h3>
            ),

            h4: ({ children }) => (
              <h4
                className="
                  mb-3 mt-5
                  text-base font-semibold
                  text-zinc-900
                  dark:text-zinc-100
                "
              >
                {children}
              </h4>
            ),

            h5: ({ children }) => (
              <h5 className="mb-2 mt-4 text-sm font-semibold">
                {children}
              </h5>
            ),

            h6: ({ children }) => (
              <h6 className="mb-2 mt-4 text-sm font-medium text-zinc-500">
                {children}
              </h6>
            ),

            /* ================================
               PARAGRAPH
            ================================ */

            p: ({ children }) => (
              <p
                className="
                  mb-4
                  whitespace-pre-wrap
                  leading-8
                  last:mb-0
                  md:leading-9
                "
              >
                {children}
              </p>
            ),

            /* ================================
               BOLD TEXT
            ================================ */

            strong: ({ children }) => (
              <strong
                className="
                  font-semibold
                  text-zinc-950
                  dark:text-white
                "
              >
                {children}
              </strong>
            ),

            /* ================================
               ITALIC
            ================================ */

            em: ({ children }) => (
              <em className="italic">
                {children}
              </em>
            ),

            /* ================================
               STRIKETHROUGH
            ================================ */

            del: ({ children }) => (
              <del
                className="
                  text-zinc-400
                  line-through
                "
              >
                {children}
              </del>
            ),

            /* ================================
               UNORDERED LIST
            ================================ */

            ul: ({ children, className }) => (
              <ul
                className={`
                  my-4 space-y-2
                  marker:text-blue-500
                  ${
                    className?.includes(
                      "contains-task-list"
                    )
                      ? "list-none pl-1"
                      : "list-disc pl-6"
                  }
                `}
              >
                {children}
              </ul>
            ),

            /* ================================
               ORDERED LIST
            ================================ */

            ol: ({ children, start }) => (
              <ol
                start={start}
                className="
                  my-4 list-decimal
                  space-y-2 pl-7
                  marker:font-medium
                  marker:text-blue-500
                "
              >
                {children}
              </ol>
            ),

            /* ================================
               LIST ITEM
            ================================ */

            li: ({ children, className }) => (
              <li
                className={`
                  pl-1 leading-8
                  ${
                    className?.includes(
                      "task-list-item"
                    )
                      ? "list-none"
                      : ""
                  }
                `}
              >
                {children}
              </li>
            ),

            /* ================================
               TASK CHECKBOX
            ================================ */

            input: ({ checked, type }) => {
              if (type !== "checkbox") {
                return null;
              }

              return (
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  readOnly
                  disabled
                  className="
                    mr-2 size-4
                    rounded-md
                    accent-blue-600
                    align-middle
                  "
                />
              );
            },

            /* ================================
               BLOCKQUOTE
            ================================ */

            blockquote: ({ children }) => (
              <blockquote
                className="
                  my-5 rounded-r-2xl
                  border-l-4
                  border-blue-500
                  bg-blue-500/[0.06]
                  px-5 py-4
                  text-zinc-700
                  dark:bg-blue-500/10
                  dark:text-zinc-300
                "
              >
                {children}
              </blockquote>
            ),

            /* ================================
               LINKS
            ================================ */

            a: ({ href, children }) => {
              if (!href) {
                return <>{children}</>;
              }

              // Avoid placing image buttons
              // inside an enclosing link.
              const containsImage =
                React.Children.toArray(
                  children
                ).some(
                  (child) =>
                    React.isValidElement<{
                      src?: string;
                    }>(child) &&
                    typeof child.props.src ===
                      "string"
                );

              if (containsImage) {
                return <>{children}</>;
              }

              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="
                    inline-flex max-w-full
                    items-center gap-1
                    break-all
                    font-medium
                    text-blue-600
                    underline
                    decoration-blue-500/30
                    underline-offset-4
                    transition
                    hover:decoration-blue-500
                    dark:text-blue-400
                  "
                >
                  {children}

                  <ExternalLink
                    size={13}
                    className="shrink-0 opacity-70"
                  />
                </a>
              );
            },

            /* ================================
               PRIVATE IMAGES
            ================================ */

            img: ({ src, alt }) => {
              if (
                typeof src !== "string" ||
                !isAllowedImage(src, noteId)
              ) {
                return (
                  <span
                    className="
                      inline-flex items-center
                      gap-2 rounded-lg
                      bg-amber-500/10
                      px-3 py-2
                      text-xs text-amber-600
                      dark:text-amber-400
                    "
                  >
                    <ImageOff size={15} />

                    Image URL ခွင့်မပြုထားပါ။
                  </span>
                );
              }

              return (
                <MarkdownImage
                  key={src}
                  src={src}
                  alt={alt ?? "Note Image"}
                  onPreview={setSelectedImage}
                />
              );
            },

            /* ================================
               CODE BLOCK
            ================================ */

            pre: ({ children }) => (
              <CodeBlock>
                {children}
              </CodeBlock>
            ),

            /* ================================
               INLINE CODE
            ================================ */

            code: ({
              className,
              children,
            }) => {
              const isCodeBlock =
                className?.includes(
                  "language-"
                ) ||
                className?.includes(
                  "hljs"
                );

              if (isCodeBlock) {
                return (
                  <code className={className}>
                    {children}
                  </code>
                );
              }

              return (
                <code
                  className="
                    rounded-md
                    bg-zinc-100
                    px-1.5 py-0.5
                    font-mono text-[13px]
                    text-pink-600
                    dark:bg-white/10
                    dark:text-pink-400
                  "
                >
                  {children}
                </code>
              );
            },

            /* ================================
               TABLE
            ================================ */

            table: ({ children }) => (
              <div
                className="
                  my-6 max-w-full
                  overflow-x-auto
                  rounded-2xl
                  border border-zinc-200
                  shadow-sm
                  dark:border-white/10
                "
              >
                <table
                  className="
                    w-full border-collapse
                    text-sm leading-7
                  "
                >
                  {children}
                </table>
              </div>
            ),

            thead: ({ children }) => (
              <thead
                className="
                  bg-zinc-100
                  dark:bg-white/[0.06]
                "
              >
                {children}
              </thead>
            ),

            tbody: ({ children }) => (
              <tbody
                className="
                  divide-y
                  divide-zinc-200
                  dark:divide-white/10
                "
              >
                {children}
              </tbody>
            ),

            tr: ({ children }) => (
              <tr
                className="
                  transition-colors
                  hover:bg-blue-500/[0.04]
                "
              >
                {children}
              </tr>
            ),

            th: ({ children, style }) => (
              <th
                style={style}
                className="
                  whitespace-nowrap
                  border-b border-r
                  border-zinc-200
                  px-4 py-3
                  text-left font-semibold
                  text-zinc-900
                  last:border-r-0
                  dark:border-white/10
                  dark:text-zinc-100
                "
              >
                {children}
              </th>
            ),

            td: ({ children, style }) => (
              <td
                style={style}
                className="
                  min-w-24
                  border-r
                  border-zinc-200
                  px-4 py-3 align-top
                  last:border-r-0
                  dark:border-white/10
                "
              >
                {children}
              </td>
            ),

            /* ================================
               HORIZONTAL LINE
            ================================ */

            hr: () => (
              <hr
                className="
                  my-8 border-0
                  border-t
                  border-zinc-200
                  dark:border-white/10
                "
              />
            ),
          }}
        >
          {content}
        </ReactMarkdown>
      </article>

      {/* =====================================
          FULL SCREEN IMAGE VIEWER
      ===================================== */}

      {selectedImage &&
        isAllowedImage(
          selectedImage.src,
          noteId
        ) && (
          <NoteImageViewer
            src={selectedImage.src}
            alt={selectedImage.alt}
            onClose={() =>
              setSelectedImage(null)
            }
          />
        )}
    </>
  );
}