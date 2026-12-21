import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconAlertCircle,
  IconArrowUp,
  IconRefresh,
} from "@tabler/icons-react";
import { Button, Modal } from "~/components/ui";
import { useCandidateCvs } from "~/features/candidate/hooks/useCandidateCvs";
import { useJobDetail } from "~/features/candidate/hooks/useJobDetail";
import { usePreviewJobMatch } from "~/features/candidate/hooks/usePreviewJobMatch";
import type { Job } from "~/features/candidate/types";
import { extractUserIdFromJwt, useAuthStore } from "~/stores/useAuthStore";
import { useUIStore } from "~/stores/useUIStore";
import { careerAssistantService } from "./careerAssistantService";
import type { CareerConversationSummary, CareerIntent, CareerMessage } from "./chat";
import { clearHistory, loadHistory, type SavedConversation } from "./history";
import { ChatThread } from "./components/ChatThread";
import { ContextTopBar } from "./components/ContextTopBar";
import { ConversationSidebar } from "./components/ConversationSidebar";
import { JobPickerModal } from "./components/JobPickerModal";
import { MatchInspectorPanel } from "./components/MatchInspectorPanel";

export function CareerAssistantPage() {
  const userId = useAuthStore((state) => state.user?.id || extractUserIdFromJwt(state.accessToken));
  const isAuthenticated = useAuthStore((state) => Boolean(state.user && state.accessToken));
  const showToast = useUIStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const [params] = useSearchParams();

  const [cvId, setCvId] = useState("");
  const [jobId, setJobId] = useState(params.get("jobId") ?? "");
  const [pickedJob, setPickedJob] = useState<Job | null>(null);
  const [question, setQuestion] = useState("");
  const [selectedIntent, setSelectedIntent] = useState<CareerIntent | null>(null);
  const [messages, setMessages] = useState<CareerMessage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCvTitle, setActiveCvTitle] = useState<string | null>(null);
  const [activeJobTitle, setActiveJobTitle] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(1);
  const [actionError, setActionError] = useState("");
  const [suggestedFollowups, setSuggestedFollowups] = useState<string[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [streamingReply, setStreamingReply] = useState("");
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const [failedIntent, setFailedIntent] = useState<CareerIntent | null>(null);

  const [localLegacy, setLocalLegacy] = useState<SavedConversation[]>([]);
  const [dismissedLegacyBanner, setDismissedLegacyBanner] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CareerConversationSummary | null>(null);
  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const abort = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cvInitialized = useRef(false);

  const cvs = useCandidateCvs();
  const jobDetail = useJobDetail(jobId || undefined);

  const selectedCv = cvs.data?.find((cv) => cv.id === cvId);
  const canShowMatch = Boolean(cvId && jobId && selectedCv?.parseStatus === "Parsed");
  const matchPreview = usePreviewJobMatch(jobId, cvId, canShowMatch);

  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    const legacy = loadHistory(userId);
    setLocalLegacy(legacy ?? []);
    setDismissedLegacyBanner(false);
    setActiveId(null);
    setMessages([]);
    setSuggestedFollowups([]);
    setSelectedIntent(null);
    setPendingQuestion(null);
    setStreamingReply("");
    setFailedQuestion(null);
    setFailedIntent(null);
    setPageIndex(1);
    cvInitialized.current = false;
  }, [userId]);

  // Pre-select candidate's primary analyzed CV once on initial load if no conversation is open.
  useEffect(() => {
    if (cvInitialized.current || activeId || cvId || !cvs.data?.length) return;
    const parsedCvs = cvs.data.filter((cv) => cv.parseStatus === "Parsed");
    if (!parsedCvs.length) return;
    const preferred = parsedCvs.find((cv) => cv.isPrimary) ?? parsedCvs[0];
    cvInitialized.current = true;
    setCvId(preferred.id);
  }, [cvs.data, activeId, cvId]);

  // Auto-resize composer textarea cleanly between 1 line and max 144px.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [question]);

  // Close mobile drawers on Escape
  useEffect(() => {
    if (!mobileHistoryOpen && !mobileInspectorOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileHistoryOpen(false);
        setMobileInspectorOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileHistoryOpen, mobileInspectorOpen]);

  const conversationsQuery = useQuery({
    queryKey: ["career-assistant", "conversations", userId, pageIndex],
    queryFn: ({ signal }) => careerAssistantService.listConversations(pageIndex, 10, signal),
    enabled: isAuthenticated,
  });

  const invalidateConversations = () => {
    void queryClient.invalidateQueries({ queryKey: ["career-assistant", "conversations", userId] });
  };

  const resetToDraftSession = () => {
    setMessages([]);
    setActiveId(null);
    setActiveCvTitle(null);
    setActiveJobTitle(null);
    setSuggestedFollowups([]);
    setSelectedIntent(null);
    setPendingQuestion(null);
    setStreamingReply("");
    setFailedQuestion(null);
    setFailedIntent(null);
    setActionError("");
    chat.reset();
  };

  const chat = useMutation({
    mutationFn: async ({ text, intent }: { text: string; intent: CareerIntent | null }) => {
      abort.current?.abort();
      abort.current = new AbortController();
      setPendingQuestion(text);
      setStreamingReply("");
      setFailedQuestion(null);
      setFailedIntent(null);
      return careerAssistantService.chatStream(
        text,
        [],
        cvId,
        jobId,
        activeId,
        (delta) => {
          if (!abort.current?.signal.aborted) {
            setStreamingReply((prev) => prev + delta);
          }
        },
        abort.current.signal,
        intent,
      );
    },
    onSuccess: (response, { text }) => {
      const authState = useAuthStore.getState();
      const currentUserId = authState.user?.id || extractUserIdFromJwt(authState.accessToken);
      if (abort.current?.signal.aborted || (userId && currentUserId !== userId)) return;
      const wasNewConversation = !activeId;
      setPendingQuestion(null);
      setStreamingReply("");
      setFailedQuestion(null);
      setFailedIntent(null);
      setSelectedIntent(null);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: text },
        { role: "assistant", content: response.reply },
      ]);
      setSuggestedFollowups(response.suggestedFollowups ?? []);
      if (response.conversationId) setActiveId(response.conversationId);
      if (wasNewConversation) setPageIndex(1);
      setActionError("");
      setQuestion("");
      invalidateConversations();
    },
    onError: (_, { text, intent }) => {
      setPendingQuestion(null);
      setStreamingReply("");
      setFailedQuestion(text);
      setFailedIntent(intent);
    },
    retry: false,
  });

  const createConversation = useMutation({
    mutationFn: () => careerAssistantService.createConversation(undefined, cvId, jobId),
    onSuccess: (created) => {
      cvInitialized.current = true;
      setActiveId(created.id);
      setActiveCvTitle(created.cvTitle ?? null);
      setActiveJobTitle(created.jobTitle ?? null);
      setMessages([]);
      setSuggestedFollowups([]);
      setSelectedIntent(null);
      setPendingQuestion(null);
      setFailedQuestion(null);
      setFailedIntent(null);
      setQuestion("");
      setActionError("");
      setPageIndex(1);
      setMobileHistoryOpen(false);
      chat.reset();
      invalidateConversations();
    },
    onError: (err) => setActionError(err.message),
  });

  const openConversation = useMutation({
    mutationFn: (conversationId: string) => careerAssistantService.getConversationDetail(conversationId),
    onSuccess: (detail) => {
      cvInitialized.current = true;
      setActiveId(detail.id);
      setCvId(detail.cvId ?? "");
      setJobId(detail.jobId ?? "");
      setPickedJob(null);
      setActiveCvTitle(detail.cvTitle ?? null);
      setActiveJobTitle(detail.jobTitle ?? null);
      setMessages(detail.messages.map((m) => ({ role: m.role, content: m.content })));
      setSuggestedFollowups([]);
      setSelectedIntent(null);
      setPendingQuestion(null);
      setFailedQuestion(null);
      setFailedIntent(null);
      setQuestion("");
      setActionError("");
      setMobileHistoryOpen(false);
      chat.reset();
    },
    onError: (err) => setActionError(err.message),
  });

  const renameConversation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      careerAssistantService.renameConversation(id, title),
    onSuccess: () => {
      setActionError("");
      invalidateConversations();
      showToast("Đã đổi tên cuộc trò chuyện.", "success");
    },
    onError: (err) => setActionError(err.message),
  });

  const deleteConversation = useMutation({
    mutationFn: (id: string) => careerAssistantService.deleteConversation(id),
    onSuccess: (_, deletedId) => {
      if (activeId === deletedId) resetToDraftSession();
      setDeleteTarget(null);
      setActionError("");
      if ((conversationsQuery.data?.items.length ?? 0) <= 1 && pageIndex > 1) {
        setPageIndex((p) => Math.max(1, p - 1));
      }
      invalidateConversations();
      showToast("Đã xóa cuộc trò chuyện.", "success");
    },
    onError: (err) => {
      setDeleteTarget(null);
      setActionError(err.message);
    },
  });

  const importLegacy = useMutation({
    mutationFn: (items: SavedConversation[]) => careerAssistantService.importConversations(items),
    onSuccess: (imported) => {
      clearHistory(userId);
      setLocalLegacy([]);
      setImportModalOpen(false);
      setActionError("");
      setPageIndex(1);
      invalidateConversations();
      showToast(`Đã chuyển ${imported.length} cuộc trò chuyện lên tài khoản.`, "success");
    },
    onError: (err) => {
      setImportModalOpen(false);
      setActionError(err.message);
    },
  });

  const handleSelectCv = (nextCvId: string) => {
    cvInitialized.current = true;
    if (nextCvId === cvId) return;
    setCvId(nextCvId);
    if (activeId) {
      const hadMessages = messages.length > 0;
      resetToDraftSession();
      if (hadMessages) {
        showToast("Đã bắt đầu phiên hội thoại mới theo CV vừa chọn.", "info");
      }
    }
  };

  const handleSelectJob = (job: Job | null) => {
    const nextJobId = job?.id ?? "";
    if (nextJobId === jobId) return;
    setJobId(nextJobId);
    setPickedJob(job);
    setActiveJobTitle(job?.title ?? null);
    if (!nextJobId) {
      setMobileInspectorOpen(false);
    }
    if (activeId) {
      const hadMessages = messages.length > 0;
      resetToDraftSession();
      if (hadMessages) {
        showToast("Đã bắt đầu phiên hội thoại mới theo việc làm vừa chọn.", "info");
      }
    }
  };

  const handleToggleInspector = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1280) {
      setInspectorOpen((prev) => !prev);
    } else {
      setMobileInspectorOpen((prev) => !prev);
    }
  };

  const busy =
    chat.isPending ||
    openConversation.isPending ||
    createConversation.isPending ||
    renameConversation.isPending ||
    deleteConversation.isPending;

  const handleSendPrompt = (prompt: string, intent?: CareerIntent | null) => {
    const trimmed = prompt.trim();
    if (!trimmed || busy) return;
    chat.mutate({ text: trimmed, intent: intent ?? null });
  };

  const submitQuestion = () => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    chat.mutate({ text: trimmed, intent: selectedIntent });
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitQuestion();
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitQuestion();
    }
  };

  const resolvedJob =
    pickedJob && pickedJob.id === jobId
      ? pickedJob
      : jobDetail.data && jobDetail.data.id === jobId
        ? jobDetail.data
        : null;

  const resolvedCvTitle = selectedCv?.title || activeCvTitle || null;
  const resolvedJobTitle = resolvedJob?.title || activeJobTitle || null;

  const sidebarProps = {
    conversationsData: conversationsQuery.data,
    isLoading: conversationsQuery.isLoading,
    error: conversationsQuery.error,
    activeId,
    busy,
    creating: createConversation.isPending,
    renamingPending: renameConversation.isPending,
    pageIndex,
    localLegacyCount: localLegacy.length,
    showLegacyBanner: !dismissedLegacyBanner,
    importingLegacy: importLegacy.isPending,
    onPageChange: setPageIndex,
    onRetryList: () => void conversationsQuery.refetch(),
    onCreateNew: () => createConversation.mutate(),
    onOpenConversation: (id: string) => openConversation.mutate(id),
    onRenameConversation: async (id: string, title: string) => {
      await renameConversation.mutateAsync({ id, title });
    },
    onRequestDelete: (conversation: CareerConversationSummary) => setDeleteTarget(conversation),
    onRequestImportLegacy: () => setImportModalOpen(true),
    onDismissLegacyBanner: () => setDismissedLegacyBanner(true),
  };

  return (
    <section
      className="flex flex-1 min-h-0 flex-col gap-2.5 h-[calc(100vh-5.5rem)] lg:h-full"
      aria-labelledby="career-title"
    >
      {actionError && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger/5 px-4 py-2.5 text-xs text-danger"
        >
          <span className="inline-flex items-center gap-2">
            <IconAlertCircle size={16} className="shrink-0" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="font-semibold underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Main 3-Pane AI Workbench */}
      <div className="flex flex-1 min-h-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm">
        {/* Left Pane: Collapsible History Sidebar */}
        {sidebarOpen && (
          <aside
            aria-labelledby="career-history-title"
            className="hidden w-64 shrink-0 border-r border-border-subtle lg:block"
          >
            <ConversationSidebar {...sidebarProps} />
          </aside>
        )}

        {/* Center Pane: Slim Context Top Bar + Expansive Chat Thread + Auto-Growing Composer */}
        <div className="flex min-w-0 flex-1 flex-col bg-surface-low/35">
          <ContextTopBar
            cvs={cvs.data ?? []}
            cvsLoading={cvs.isLoading}
            cvsError={cvs.error}
            selectedCvId={cvId}
            selectedCvTitleFallback={activeCvTitle}
            onSelectCv={handleSelectCv}
            onRetryCvs={() => void cvs.refetch()}
            selectedJobId={jobId}
            selectedJob={resolvedJob}
            selectedJobTitleFallback={activeJobTitle}
            jobLoading={jobDetail.isLoading}
            onOpenJobPicker={() => setJobPickerOpen(true)}
            onClearJob={() => handleSelectJob(null)}
            matchPreview={matchPreview.data}
            matchLoading={matchPreview.isLoading || matchPreview.isFetching}
            matchError={matchPreview.error}
            canShowMatch={canShowMatch}
            inspectorOpen={inspectorOpen}
            onToggleInspector={handleToggleInspector}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
            onOpenMobileHistory={() => setMobileHistoryOpen(true)}
            conversationCount={conversationsQuery.data?.totalCount}
            busy={busy}
          />

          <ChatThread
            messages={messages}
            activeId={activeId}
            detailLoading={openConversation.isPending}
            chatPending={chat.isPending}
            busy={busy}
            pendingQuestion={pendingQuestion}
            streamingReply={streamingReply}
            chatError={chat.error}
            failedQuestion={failedQuestion}
            suggestedFollowups={suggestedFollowups}
            selectedCvTitle={resolvedCvTitle}
            selectedJobTitle={resolvedJobTitle}
            onSendPrompt={handleSendPrompt}
            onRetryFailed={() => {
              if (failedQuestion && !busy) chat.mutate({ text: failedQuestion, intent: failedIntent });
            }}
            onCopySuccess={(label) => showToast(label, "success")}
          />

          {/* Compact Auto-Resizing Chat Composer */}
          <form
            onSubmit={handleFormSubmit}
            className="shrink-0 border-t border-border-subtle bg-surface px-3 py-2.5 sm:px-6 sm:py-3"
          >
            <div className="mx-auto w-full max-w-3xl space-y-1.5">
              <label htmlFor="career-question" className="sr-only">
                Câu hỏi của bạn
              </label>
              <div className="flex items-end gap-2 rounded-2xl border border-border-strong bg-white px-3 py-2 shadow-2xs transition-colors focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/15">
                <textarea
                  ref={textareaRef}
                  id="career-question"
                  rows={1}
                  maxLength={4000}
                  value={question}
                  disabled={chat.isPending}
                  onChange={(event) => {
                    setQuestion(event.target.value);
                    setSelectedIntent(null);
                  }}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder="Hỏi trợ lý AI về CV, điểm phù hợp, Cover Letter hoặc lộ trình phát triển..."
                  aria-describedby="career-question-help"
                  className="max-h-36 min-h-[24px] flex-1 resize-none overflow-y-auto bg-transparent py-1 text-sm text-ink placeholder:text-ink-muted/80 focus:outline-none disabled:opacity-60"
                />

                <div className="flex shrink-0 items-center gap-1.5">
                  {(messages.length > 0 || activeId) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={resetToDraftSession}
                      title="Bắt đầu phiên trò chuyện mới"
                      className="inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-ink-muted hover:bg-surface-low hover:text-navy transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <IconRefresh size={13} />
                      <span className="hidden sm:inline">Phiên mới</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !question.trim()}
                    aria-label={chat.isPending ? "Đang gửi câu hỏi" : "Gửi câu hỏi"}
                    title="Gửi câu hỏi (Enter)"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-navy text-white transition-all hover:bg-navy-secondary active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {chat.isPending ? (
                      <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <IconArrowUp size={16} />
                    )}
                  </button>
                </div>
              </div>

              <div id="career-question-help" className="flex items-center justify-between px-1 text-[11px] text-ink-muted">
                <span>Enter để gửi · Shift+Enter xuống dòng · AI có thể sai sót, hãy kiểm tra lại.</span>
                <span className="hidden sm:inline tabular-nums">{question.length}/4000</span>
              </div>
            </div>
          </form>
        </div>

        {/* Right Pane (xl+): Dedicated Match & Evidence Inspector */}
        {canShowMatch && inspectorOpen && (
          <aside
            aria-label="Bảng đối chiếu CV và JD"
            className="hidden xl:flex xl:w-[370px] shrink-0 border-l border-border-subtle flex-col"
          >
            <MatchInspectorPanel
              matchPreview={matchPreview.data}
              matchLoading={matchPreview.isLoading || matchPreview.isFetching}
              matchError={matchPreview.error}
              onRetryMatch={() => void matchPreview.refetch()}
              onClose={() => setInspectorOpen(false)}
            />
          </aside>
        )}
      </div>

      {/* Mobile Slide-Over History Drawer */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-overlay flex lg:hidden bg-navy/40 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileHistoryOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Lịch sử hội thoại"
            className="h-full w-80 max-w-[85vw] bg-surface shadow-overlay"
          >
            <ConversationSidebar
              {...sidebarProps}
              onCloseMobileDrawer={() => setMobileHistoryOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Tablet/Mobile Slide-Over Match & Evidence Drawer */}
      {canShowMatch && mobileInspectorOpen && (
        <div
          className="fixed inset-0 z-overlay flex justify-end xl:hidden bg-navy/40 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileInspectorOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Đối chiếu CV và JD"
            className="h-full w-full max-w-md bg-surface shadow-overlay"
          >
            <MatchInspectorPanel
              matchPreview={matchPreview.data}
              matchLoading={matchPreview.isLoading || matchPreview.isFetching}
              matchError={matchPreview.error}
              onRetryMatch={() => void matchPreview.refetch()}
              onClose={() => setMobileInspectorOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Searchable Paginated Job Picker Modal */}
      <JobPickerModal
        open={jobPickerOpen}
        selectedJobId={jobId}
        onClose={() => setJobPickerOpen(false)}
        onSelectJob={handleSelectJob}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Xóa cuộc trò chuyện"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleteConversation.isPending}
              onClick={() => deleteTarget && deleteConversation.mutate(deleteTarget.id)}
            >
              {deleteConversation.isPending ? "Đang xóa…" : "Xác nhận xóa"}
            </Button>
          </>
        }
      >
        <p className="text-label text-ink-variant">
          Bạn có chắc chắn muốn xóa cuộc trò chuyện{" "}
          <strong className="text-navy">“{deleteTarget?.title}”</strong>? Thao tác này sẽ ẩn toàn bộ lịch sử tin nhắn của cuộc trò chuyện này.
        </p>
      </Modal>

      {/* Optional Browser History Import Confirmation Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Đồng bộ lịch sử lên tài khoản"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setImportModalOpen(false)}>
              Để sau
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={importLegacy.isPending}
              onClick={() => importLegacy.mutate(localLegacy)}
            >
              {importLegacy.isPending ? "Đang chuyển…" : "Đồng ý chuyển lên tài khoản"}
            </Button>
          </>
        }
      >
        <p className="text-label text-ink-variant">
          Bạn đang có <strong className="text-navy">{localLegacy.length}</strong> cuộc trò chuyện lưu cục bộ trên trình duyệt này. Khi xác nhận đồng ý, các cuộc trò chuyện sẽ được tải lên tài khoản của bạn và xóa khỏi bộ nhớ trình duyệt.
        </p>
      </Modal>
    </section>
  );
}
