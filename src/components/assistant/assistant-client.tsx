"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Bot,
  Send,
  Sparkles,
  Wrench,
  CalendarSearch,
  PackageSearch,
  Images,
  Wallet,
  UserRound,
  History,
  Trash2,
  MessageSquare,
  Plus,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  routedVia?: string;
  toolsUsed?: string[];
  isError?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const STORAGE_KEY = "framevis_assistant_sessions_v1";
const STORAGE_EVENT = "framevis-assistant-sessions-change";
const MAX_SESSIONS = 30;
let idSeq = 0;
function nextUniqueId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
}

const QUICK_PROMPTS = [
  {
    label: "Kiểm tra lịch trống hôm nay",
    icon: CalendarSearch,
    prompt: "Kiểm tra giúp tôi lịch chụp hôm nay của studio còn trống khung giờ nào?",
  },
  {
    label: "Doanh thu & công nợ tháng này",
    icon: Wallet,
    prompt: "Thống kê doanh thu và danh sách khách hàng còn công nợ trong tháng này giúp tôi.",
  },
  {
    label: "Tiến độ khách chọn ảnh",
    icon: Images,
    prompt: "Kiểm tra tiến độ chọn ảnh của các album gần nhất giúp tôi.",
  },
  {
    label: "Tra cứu trạng thái booking",
    icon: PackageSearch,
    prompt: "Tra cứu giúp tôi trạng thái các booking đang xử lý gần đây.",
  },
];

function subscribeSessions(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getSessionsSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function getServerSessionsSnapshot(): string {
  return "[]";
}

function readSessionsFromStorage(): ChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatSession[]) : [];
  } catch {
    return [];
  }
}

function updateStoredSessions(updater: (prev: ChatSession[]) => ChatSession[]) {
  if (typeof window === "undefined") return;
  try {
    const next = updater(readSessionsFromStorage()).slice(0, MAX_SESSIONS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Bỏ qua nếu trình duyệt chặn lưu trữ
  }
}

function formatNowVN(): string {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    hour12: false,
  }).format(new Date());
}

export function AssistantClient() {
  const rawSessionsJson = useSyncExternalStore(
    subscribeSessions,
    getSessionsSnapshot,
    getServerSessionsSnapshot
  );

  const sessions = useMemo<ChatSession[]>(() => {
    try {
      const parsed = JSON.parse(rawSessionsJson);
      return Array.isArray(parsed) ? (parsed as ChatSession[]) : [];
    } catch {
      return [];
    }
  }, [rawSessionsJson]);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [directOnly, setDirectOnly] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  const currentSession = useMemo<ChatSession | null>(() => {
    if (isCreatingNew) return null;
    if (activeSessionId) {
      return sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null;
    }
    return sessions[0] ?? null;
  }, [activeSessionId, isCreatingNew, sessions]);

  const messages = useMemo(
    () => currentSession?.messages ?? [],
    [currentSession]
  );

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleNewChat = () => {
    if (loading) return;
    setIsCreatingNew(true);
    setActiveSessionId(null);
    setInput("");
  };

  const handleSelectSession = (sessionId: string) => {
    if (loading) return;
    setActiveSessionId(sessionId);
    setIsCreatingNew(false);
    setShowHistory(false);
  };

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (loading) return;
    updateStoredSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (currentSession?.id === sessionId) {
      setActiveSessionId(null);
    }
  };

  const handleClearAllHistory = () => {
    if (loading) return;
    updateStoredSessions(() => []);
    setActiveSessionId(null);
    setIsCreatingNew(false);
    setShowHistory(false);
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: nextUniqueId("u"),
      role: "user",
      content: trimmed,
    };

    const timestampLabel = formatNowVN();
    let targetSessionId = currentSession?.id ?? "";
    const nextHistory = [...messages, userMsg];

    if (!targetSessionId) {
      targetSessionId = nextUniqueId("s");
      const newSession: ChatSession = {
        id: targetSessionId,
        title: trimmed.length > 55 ? `${trimmed.slice(0, 55)}...` : trimmed,
        updatedAt: timestampLabel,
        messages: nextHistory,
      };
      updateStoredSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
      setIsCreatingNew(false);
    } else {
      updateStoredSessions((prev) => {
        const existing = prev.find((s) => s.id === targetSessionId);
        const updated: ChatSession = existing
          ? {
              ...existing,
              updatedAt: timestampLabel,
              messages: [...existing.messages, userMsg],
            }
          : {
              id: targetSessionId,
              title: trimmed.slice(0, 55),
              updatedAt: timestampLabel,
              messages: nextHistory,
            };
        return [updated, ...prev.filter((s) => s.id !== targetSessionId)];
      });
    }

    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          directOnly,
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      const replyId = nextUniqueId("a");

      const assistantMsg: ChatMessage = !res.ok
        ? {
            id: replyId,
            role: "assistant",
            content: data.error || "Có lỗi xảy ra khi xử lý yêu cầu.",
            isError: true,
          }
        : {
            id: replyId,
            role: "assistant",
            content: data.reply,
            routedVia: data.routedVia,
            toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : [],
          };

      updateStoredSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: formatNowVN(),
                messages: [...s.messages, assistantMsg],
              }
            : s
        )
      );
    } catch {
      const errorMsg: ChatMessage = {
        id: nextUniqueId("e"),
        role: "assistant",
        content: "Không thể kết nối tới máy chủ.",
        isError: true,
      };
      updateStoredSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: formatNowVN(),
                messages: [...s.messages, errorMsg],
              }
            : s
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border-border bg-card shadow-2xs">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0297DE] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <CardTitle className="text-base font-bold">
                Trợ lý vận hành Studio (Tool Calling)
              </CardTitle>
              <Badge variant="secondary" className="gap-1 rounded-lg text-xs">
                <Sparkles className="h-3 w-3 text-[#0297DE]" />
                Tự động truy xuất dữ liệu
              </Badge>
            </div>
            <CardDescription>
              {directOnly
                ? "Đang bật chế độ tra cứu trực tiếp từ cơ sở dữ liệu: phản hồi tức thì và không trừ lượt gọi Gemini."
                : "AI tự động gọi hàm backend để kiểm tra lịch trống, tra cứu booking, doanh thu, công nợ và tiến độ chọn ảnh."}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={directOnly ? "default" : "outline"}
              size="sm"
              className={cn(
                "h-9 shrink-0 rounded-xl text-xs font-semibold",
                directOnly && "bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
              )}
              onClick={() => setDirectOnly((v) => !v)}
              disabled={loading}
              title="Bật để lấy số liệu trực tiếp từ database mà không tốn quota Gemini"
            >
              <Database className="mr-1.5 h-3.5 w-3.5" />
              {directOnly
                ? "Đang tra cứu trực tiếp (0 lượt AI)"
                : "Chỉ tra cứu trực tiếp (0 lượt AI)"}
            </Button>

            {sessions.length > 0 && (
              <Button
                type="button"
                variant={showHistory ? "secondary" : "outline"}
                size="sm"
                className="h-9 shrink-0 rounded-xl text-xs font-semibold"
                onClick={() => setShowHistory((v) => !v)}
                disabled={loading}
              >
                <History className="mr-1.5 h-3.5 w-3.5" />
                Lịch sử ({sessions.length})
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-xl text-xs font-semibold"
              onClick={handleNewChat}
              disabled={loading || messages.length === 0}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Cuộc trò chuyện mới
            </Button>
          </div>
        </CardHeader>

        {showHistory && sessions.length > 0 && (
          <CardContent className="border-t border-border bg-muted/20 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                Các cuộc trò chuyện đã lưu ({sessions.length})
              </span>
              <button
                type="button"
                onClick={handleClearAllHistory}
                className="cursor-pointer text-xs font-medium text-destructive hover:underline"
              >
                Xóa tất cả
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sessions.map((session) => {
                const isSelected = currentSession?.id === session.id;
                return (
                  <div
                    key={session.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectSession(session.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectSession(session.id);
                      }
                    }}
                    className={cn(
                      "group flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors",
                      isSelected
                        ? "border-[#0297DE] bg-[#0297DE]/5"
                        : "border-border bg-card hover:border-[#0297DE]/40"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#0297DE]" />
                        <p className="truncate text-xs font-semibold text-foreground">
                          {session.title}
                        </p>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {session.updatedAt} • {session.messages.length} tin nhắn
                      </p>
                    </div>

                    <button
                      type="button"
                      title="Xóa cuộc trò chuyện này"
                      onClick={(e) => handleDeleteSession(e, session.id)}
                      className="cursor-pointer rounded-lg p-1 text-muted-foreground opacity-70 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        )}
      </Card>

      <Card className="flex min-h-[520px] flex-col justify-between overflow-hidden rounded-2xl border-border bg-card shadow-2xs">
        <CardContent className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center gap-5 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0297DE]/10 text-[#0297DE]">
                <Bot className="h-6 w-6" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-bold text-foreground">
                  Bạn cần kiểm tra dữ liệu gì của studio?
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Hỏi tự nhiên bằng tiếng Việt (kèm ngày chụp, tháng doanh thu, mã booking hoặc tên khách hàng) — AI sẽ tự gọi đúng hàm tra cứu và tổng hợp kết quả.
                </p>
              </div>

              <div className="grid w-full max-w-3xl gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {QUICK_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void sendMessage(item.prompt)}
                      className="flex cursor-pointer flex-col items-start gap-2 rounded-xl border border-border bg-muted/40 p-3 text-left transition-colors hover:border-[#0297DE]/50 hover:bg-accent/60"
                    >
                      <Icon className="h-4 w-4 text-[#0297DE]" />
                      <span className="text-xs font-semibold text-foreground">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex items-start gap-3",
                      isUser ? "flex-row-reverse" : "flex-row"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
                        isUser
                          ? "border-[#0297DE] bg-[#0297DE] text-white"
                          : "border-border bg-muted text-foreground"
                      )}
                    >
                      {isUser ? (
                        <UserRound className="h-4 w-4" />
                      ) : (
                        <Bot className="h-4 w-4 text-[#0297DE]" />
                      )}
                    </div>

                    <div
                      className={cn(
                        "max-w-[85%] space-y-2 rounded-2xl px-4 py-3 text-sm sm:max-w-[75%]",
                        isUser
                          ? "bg-[#0297DE] text-white"
                          : msg.isError
                            ? "border border-destructive/40 bg-destructive/10 text-destructive"
                            : "border border-border bg-muted/40 text-foreground"
                      )}
                    >
                      {!isUser && msg.toolsUsed && msg.toolsUsed.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-2">
                          <Wrench className="h-3.5 w-3.5 text-[#0297DE]" />
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            Đã gọi hàm:
                          </span>
                          {msg.toolsUsed.map((toolLabel) => (
                            <Badge
                              key={toolLabel}
                              variant="outline"
                              className="rounded-md bg-card px-2 py-0.5 text-[11px] font-medium"
                            >
                              {toolLabel}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <p className="whitespace-pre-wrap leading-relaxed">
                        {msg.content}
                      </p>

                      {!isUser && msg.routedVia && (
                        <p className="text-[11px] text-muted-foreground">
                          Mô hình: {msg.routedVia}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-muted">
                    <Bot className="h-4 w-4 animate-pulse text-[#0297DE]" />
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
                    {directOnly
                      ? "Đang truy xuất trực tiếp dữ liệu từ hệ thống..."
                      : "AI đang kiểm tra công cụ và tổng hợp dữ liệu..."}
                  </div>
                </div>
              )}

              <div ref={scrollBottomRef} />
            </div>
          )}
        </CardContent>

        <div className="border-t border-border bg-muted/20 p-3 sm:p-4">
          <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
            <Textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ví dụ: Thống kê doanh thu tháng 2026-12 hoặc khách nào đang còn công nợ..."
              className="min-h-[44px] resize-none rounded-xl bg-card text-sm"
            />
            <Button
              type="submit"
              disabled={!input.trim() || loading}
              className="h-11 shrink-0 rounded-xl bg-[#0297DE] px-4 font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90"
            >
              <Send className="mr-1.5 h-4 w-4" />
              Gửi
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}