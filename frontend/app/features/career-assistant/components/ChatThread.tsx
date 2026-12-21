import { useEffect, useRef, useState } from "react";
import {
  IconAlertCircle,
  IconBriefcase,
  IconCheck,
  IconCopy,
  IconFileText,
  IconMail,
  IconRefresh,
  IconRoad,
  IconSparkles,
  IconTargetArrow,
  IconUser,
} from "@tabler/icons-react";
import { Badge, Button } from "~/components/ui";
import type { CareerIntent, CareerMessage } from "../chat";
import { extractCoverLetter } from "../markdown";
import { MVP_SAMPLE_PROMPTS, type MvpSamplePrompt } from "../prompts";
import { MarkdownContent } from "./MarkdownContent";

interface ChatThreadProps {
  messages: CareerMessage[];
  activeId: string | null;
  detailLoading: boolean;
  chatPending: boolean;
  busy?: boolean;
  pendingQuestion: string | null;
  streamingReply?: string;
  chatError: Error | null;
  failedQuestion: string | null;
  suggestedFollowups: string[];
  selectedCvTitle?: string | null;
  selectedJobTitle?: string | null;
  onSendPrompt: (prompt: string, intent?: CareerIntent | null) => void;
  onRetryFailed: () => void;
  onCopySuccess: (label: string) => void;
}

const PROMPT_ICONS: Record<MvpSamplePrompt["id"], typeof IconSparkles> = {
  match: IconTargetArrow,
  skills: IconAlertCircle,
  summary: IconFileText,
  "cover-letter": IconMail,
  roadmap: IconRoad,
};

function CopyButton({
  text,
  label,
  toastLabel,
  variant = "ghost",
  onCopied,
}: {
  text: string;
  label: string;
  toastLabel: string;
  variant?: "ghost" | "secondary";
  onCopied: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied(toastLabel);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable.
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={() => void handleCopy()}
      className="h-7 px-2.5 text-[12px]"
    >
      {copied ? <IconCheck size={13} className="text-success" /> : <IconCopy size={13} />}
      <span>{copied ? "Đã sao chép" : label}</span>
    </Button>
  );
}

export function ChatThread({
  messages,
  activeId,
  detailLoading,
  chatPending,
  busy = false,
  pendingQuestion,
  streamingReply = "",
  chatError,
  failedQuestion,
  suggestedFollowups,
  selectedCvTitle,
  selectedJobTitle,
  onSendPrompt,
  onRetryFailed,
  onCopySuccess,
}: ChatThreadProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const smooth =
      !streamingReply &&
      typeof window !== "undefined" &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  }, [messages.length, chatPending, streamingReply, activeId, chatError]);

  if (detailLoading) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
        aria-label="Đang tải nội dung cuộc trò chuyện"
      >
        <div
          className="h-8 w-8 rounded-full border-[3px] border-navy/15 border-t-gold animate-spin"
          aria-hidden="true"
        />
        <p className="text-xs font-semibold text-navy">Đang tải nội dung cuộc trò chuyện...</p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-label="Nội dung cuộc trò chuyện"
      aria-live="polite"
      aria-busy={chatPending}
      className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6"
    >
      <div className="mx-auto w-full max-w-3xl space-y-5">
        {!messages.length && !chatPending && !failedQuestion ? (
          <div className="py-2 sm:py-4 space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-gold shadow-xs">
                <IconSparkles size={22} />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-navy tracking-tight">
                Tôi có thể giúp gì cho hồ sơ của bạn?
              </h2>
              {selectedCvTitle || selectedJobTitle ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-xs">
                  {selectedCvTitle && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-navy/15 bg-white px-2.5 py-1 font-medium text-navy">
                      <IconFileText size={13} className="text-gold" />
                      <span className="max-w-[200px] truncate">{selectedCvTitle}</span>
                    </span>
                  )}
                  {selectedJobTitle && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-2.5 py-1 font-medium text-navy">
                      <IconBriefcase size={13} className="text-gold" />
                      <span className="max-w-[240px] truncate">{selectedJobTitle}</span>
                    </span>
                  )}
                </div>
              ) : (
                <p className="mx-auto max-w-lg text-xs text-ink-muted leading-relaxed">
                  Chọn CV và việc làm ở thanh phía trên để đối chiếu sát JD, hoặc chọn nhanh một gợi ý bên dưới để gửi ngay.
                </p>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {MVP_SAMPLE_PROMPTS.map((item, idx) => {
                const Icon = PROMPT_ICONS[item.id];
                const isLastOdd = MVP_SAMPLE_PROMPTS.length % 2 === 1 && idx === MVP_SAMPLE_PROMPTS.length - 1;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-xl border border-border-subtle bg-white p-3.5 transition-all hover:border-gold/70 hover:shadow-xs ${
                      isLastOdd ? "sm:col-span-2" : ""
                    }`}
                  >
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSendPrompt(item.prompt, item.intent)}
                      className="text-left space-y-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-navy/8 text-navy">
                            <Icon size={14} />
                          </span>
                          <p className="text-xs sm:text-label font-bold text-navy">{item.title}</p>
                        </div>
                        <Badge variant="gold">{item.badge}</Badge>
                      </div>
                      <p className="text-[12px] leading-relaxed text-ink-muted">{item.description}</p>
                    </button>

                    {item.alternatePrompt && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onSendPrompt(item.prompt, item.intent)}
                          className="rounded-md bg-navy/6 px-2 py-0.5 text-[11px] font-semibold text-navy hover:bg-gold/20 cursor-pointer disabled:opacity-50"
                        >
                          Viết tiếng Việt
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onSendPrompt(item.alternatePrompt!.prompt, item.intent)}
                          className="rounded-md bg-navy/6 px-2 py-0.5 text-[11px] font-semibold text-navy hover:bg-gold/20 cursor-pointer disabled:opacity-50"
                        >
                          {item.alternatePrompt.label}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {messages.map((message, index) => {
          if (message.role === "user") {
            return (
              <article key={index} className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl rounded-br-sm bg-navy px-4 py-3 text-white shadow-xs">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-gold/90">
                    <IconUser size={12} />
                    <span>Bạn</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white">
                    {message.content}
                  </p>
                </div>
              </article>
            );
          }

          const coverLetter = extractCoverLetter(message.content);
          const isLastAssistant = index === messages.length - 1;

          return (
            <article key={index} className="flex items-start gap-3">
              <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold/10 text-gold sm:flex">
                <IconSparkles size={16} />
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="rounded-2xl rounded-tl-sm border border-border-subtle bg-white p-4 sm:p-5 shadow-xs">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                      <IconSparkles size={14} className="text-gold sm:hidden" />
                      Trợ lý nghề nghiệp FutureCV
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {coverLetter && (
                        <CopyButton
                          text={coverLetter}
                          label="Sao chép Cover Letter"
                          toastLabel="Đã sao chép nội dung Cover Letter."
                          variant="secondary"
                          onCopied={onCopySuccess}
                        />
                      )}
                      <CopyButton
                        text={message.content}
                        label="Sao chép"
                        toastLabel="Đã sao chép câu trả lời."
                        onCopied={onCopySuccess}
                      />
                    </div>
                  </div>

                  <MarkdownContent content={message.content} />
                </div>

                {isLastAssistant && !chatPending && suggestedFollowups.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5" aria-label="Câu hỏi gợi ý tiếp theo">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Gợi ý tiếp theo:
                    </span>
                    {suggestedFollowups.map((followup, fIdx) => (
                      <button
                        key={fIdx}
                        type="button"
                        disabled={busy}
                        onClick={() => onSendPrompt(followup, null)}
                        className="rounded-full border border-navy/15 bg-white px-3 py-1.5 text-left text-[12px] font-medium text-navy transition-colors hover:border-gold hover:bg-gold/10 cursor-pointer disabled:opacity-50"
                      >
                        {followup}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {chatPending && pendingQuestion && (
          <>
            <article className="flex justify-end">
              <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl rounded-br-sm bg-navy/90 px-4 py-3 text-white shadow-xs">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-gold/90">
                  <IconUser size={12} />
                  <span>Bạn</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white">
                  {pendingQuestion}
                </p>
              </div>
            </article>

            {streamingReply ? (
              <div role="status" className="flex items-start gap-3">
                <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold/10 text-gold sm:flex">
                  <IconSparkles size={16} className="animate-pulse" />
                </div>
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-gold/35 bg-white p-4 sm:p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                      <IconSparkles size={14} className="text-gold sm:hidden" />
                      Trợ lý nghề nghiệp FutureCV
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/12 px-2 py-0.5 text-[11px] font-semibold text-navy">
                      <span className="h-2 w-2 rounded-full bg-gold animate-pulse" aria-hidden="true" />
                      Đang trả lời...
                    </span>
                  </div>
                  <MarkdownContent content={streamingReply} />
                </div>
              </div>
            ) : (
              <div role="status" className="flex items-start gap-3">
                <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold/10 text-gold sm:flex">
                  <IconSparkles size={16} className="animate-pulse" />
                </div>
                <div className="flex-1 rounded-2xl rounded-tl-sm border border-gold/30 bg-white px-4 py-3.5 shadow-xs">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-5 w-5 shrink-0 rounded-full border-2 border-navy/15 border-t-gold animate-spin"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-bold text-navy">
                        Trợ lý AI đang phân tích ngữ cảnh và soạn phản hồi...
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Đang tổng hợp dữ liệu CV, yêu cầu công việc và đưa ra gợi ý phù hợp nhất.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {chatError && failedQuestion && !chatPending && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/5 p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <IconAlertCircle size={18} className="mt-0.5 shrink-0 text-danger" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-danger">
                  Không gửi được câu hỏi: {chatError.message}
                </p>
                <p className="rounded-lg bg-white px-2.5 py-1.5 text-[12px] text-ink-variant line-clamp-3">
                  “{failedQuestion}”
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={onRetryFailed}>
                <IconRefresh size={14} />
                Gửi lại câu hỏi
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
