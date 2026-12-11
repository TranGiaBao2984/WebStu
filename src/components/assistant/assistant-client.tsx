"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  Sparkles,
  Wrench,
  RotateCcw,
  CalendarSearch,
  PackageSearch,
  Images,
  Wallet,
  UserRound,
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

export function AssistantClient() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(0);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    msgSeqRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${msgSeqRef.current}`,
      role: "user",
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      msgSeqRef.current += 1;
      const replyId = `a-${msgSeqRef.current}`;

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "assistant",
            content: data.error || "Có lỗi xảy ra khi xử lý yêu cầu.",
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "assistant",
            content: data.reply,
            routedVia: data.routedVia,
            toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : [],
          },
        ]);
      }
    } catch {
      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${msgSeqRef.current}`,
          role: "assistant",
          content: "Không thể kết nối tới máy chủ.",
          isError: true,
        },
      ]);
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
              AI tự động gọi hàm backend để kiểm tra lịch trống, tra cứu booking, doanh thu, công nợ và tiến độ chọn ảnh từ cơ sở dữ liệu thật của studio.
            </CardDescription>
          </div>

          {messages.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-xl text-xs font-semibold"
              onClick={() => setMessages([])}
              disabled={loading}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Cuộc trò chuyện mới
            </Button>
          )}
        </CardHeader>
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
                    AI đang kiểm tra công cụ và tổng hợp dữ liệu...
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