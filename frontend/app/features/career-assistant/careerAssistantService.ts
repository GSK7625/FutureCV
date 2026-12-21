import { API_BASE, ApiError, fetcher } from "~/lib/fetcher";
import { translateErrorMessage } from "~/lib/errorMapper";
import { useAuthStore } from "~/stores/useAuthStore";
import {
  prepareChat,
  type CareerIntent,
  type CareerMessage,
  type CareerChatResponse,
  type CareerConversationSummary,
  type CareerConversationDetail,
  type PagedCareerConversations,
} from "./chat";
import type { SavedConversation } from "./history";

async function parseErrorFromResponse(response: Response): Promise<string> {
  let rawMessage: string | null = null;
  try {
    const data = await response.json();
    if (typeof data?.message === "string") rawMessage = data.message;
    else if (typeof data?.detail === "string") rawMessage = data.detail;
    else if (typeof data?.title === "string") rawMessage = data.title;
  } catch {
    // Non-JSON error body
  }
  return translateErrorMessage(rawMessage, response.status);
}

async function fetchStreamWithAuth(
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const send = (token: string | null) =>
    fetch(`${API_BASE}/api/candidate/career-assistant/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal,
    });

  const currentToken = useAuthStore.getState().accessToken;
  const response = await send(currentToken);
  if (response.status !== 401) return response;

  const { refreshToken, updateTokens, logout } = useAuthStore.getState();
  if (!refreshToken) return response;

  try {
    const refreshResp = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      signal,
    });
    if (!refreshResp.ok) {
      logout();
      return response;
    }
    const tokens = (await refreshResp.json()) as { accessToken: string; refreshToken: string };
    updateTokens(tokens);
    return await send(tokens.accessToken);
  } catch {
    logout();
    return response;
  }
}

export const careerAssistantService = {
  chat: (
    message: string,
    history: CareerMessage[],
    cvId?: string,
    jobId?: string,
    conversationId?: string | null,
    signal?: AbortSignal,
    intent?: CareerIntent | null,
  ) =>
    fetcher<CareerChatResponse>("/api/candidate/career-assistant/chat", {
      method: "POST",
      auth: true,
      body: prepareChat(message, history, cvId, jobId, conversationId, intent),
      timeoutMs: 100_000,
      signal,
    }),

  chatStream: async (
    message: string,
    history: CareerMessage[],
    cvId: string | undefined,
    jobId: string | undefined,
    conversationId: string | null | undefined,
    onDelta: (delta: string) => void,
    signal?: AbortSignal,
    intent?: CareerIntent | null,
  ): Promise<CareerChatResponse> => {
    const payload = prepareChat(message, history, cvId, jobId, conversationId, intent);
    const timeoutSignal = AbortSignal.timeout(100_000);
    const compositeSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

    let response: Response;
    try {
      response = await fetchStreamWithAuth(payload, compositeSignal);
    } catch (err: unknown) {
      if (signal?.aborted) throw err;
      if (err instanceof DOMException && err.name === "TimeoutError") {
        throw new ApiError("Hết thời gian chờ phản hồi từ trợ lý AI.", 408, true);
      }
      if (err instanceof ApiError) throw err;
      throw new ApiError("Không thể kết nối đến máy chủ. Kiểm tra mạng của bạn.", 0, true);
    }

    if (!response.ok) {
      throw new ApiError(await parseErrorFromResponse(response), response.status);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const json = (await response.json()) as CareerChatResponse;
      if (json?.reply) onDelta(json.reply);
      return json;
    }

    if (!response.body) {
      throw new ApiError("Trình duyệt không hỗ trợ đọc luồng phản hồi (SSE).", 500);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let finalResponse: CareerChatResponse | null = null;

    const processFrame = (frame: string) => {
      const lines = frame.split(/\r?\n/);
      let eventName = "message";
      const dataLines: string[] = [];
      for (const line of lines) {
        if (!line || line.startsWith(":")) continue;
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).replace(/^ /, ""));
        }
      }
      if (!dataLines.length) return;
      const rawData = dataLines.join("\n").trim();
      if (!rawData) return;

      if (eventName === "delta") {
        const parsed = JSON.parse(rawData) as { delta?: string };
        if (typeof parsed?.delta === "string" && parsed.delta) {
          onDelta(parsed.delta);
        }
        return;
      }
      if (eventName === "done") {
        finalResponse = JSON.parse(rawData) as CareerChatResponse;
        return;
      }
      if (eventName === "error") {
        const parsed = JSON.parse(rawData) as { message?: string };
        throw new ApiError(
          translateErrorMessage(parsed?.message ?? null, 502) ||
            "Không nhận được phản hồi từ trợ lý AI.",
          502,
        );
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          processFrame(frame);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        processFrame(buffer);
      }
    } finally {
      reader.releaseLock();
    }

    if (!finalResponse) {
      throw new ApiError("Luồng phản hồi từ trợ lý AI kết thúc sớm. Vui lòng thử lại.", 502);
    }
    return finalResponse;
  },

  listConversations: (pageIndex = 1, pageSize = 10, signal?: AbortSignal) =>
    fetcher<PagedCareerConversations>(
      `/api/candidate/career-assistant/conversations?pageIndex=${pageIndex}&pageSize=${pageSize}`,
      { method: "GET", auth: true, signal },
    ),

  createConversation: (title?: string, cvId?: string, jobId?: string, signal?: AbortSignal) =>
    fetcher<CareerConversationSummary>("/api/candidate/career-assistant/conversations", {
      method: "POST",
      auth: true,
      body: { title: title?.trim() || null, cvId: cvId || null, jobId: jobId || null },
      signal,
    }),

  getConversationDetail: (conversationId: string, signal?: AbortSignal) =>
    fetcher<CareerConversationDetail>(`/api/candidate/career-assistant/conversations/${conversationId}`, {
      method: "GET",
      auth: true,
      signal,
    }),

  renameConversation: (conversationId: string, title: string, signal?: AbortSignal) =>
    fetcher<CareerConversationSummary>(`/api/candidate/career-assistant/conversations/${conversationId}`, {
      method: "PATCH",
      auth: true,
      body: { title: title.trim() },
      signal,
    }),

  deleteConversation: (conversationId: string, signal?: AbortSignal) =>
    fetcher<boolean>(`/api/candidate/career-assistant/conversations/${conversationId}`, {
      method: "DELETE",
      auth: true,
      signal,
    }),

  importConversations: (conversations: SavedConversation[], signal?: AbortSignal) =>
    fetcher<CareerConversationSummary[]>("/api/candidate/career-assistant/conversations/import", {
      method: "POST",
      auth: true,
      body: {
        conversations: conversations.map((c) => ({
          title: c.title,
          cvId: c.cvId || null,
          jobId: c.jobId || null,
          updatedAt: c.updatedAt,
          messages: c.messages,
        })),
      },
      signal,
    }),
};
