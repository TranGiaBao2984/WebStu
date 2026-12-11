import { NextResponse } from "next/server";
import { getDateKeyHCM } from "@/lib/date";
import {
  STUDIO_TOOL_DECLARATIONS,
  TOOL_DISPLAY_LABELS,
  executeStudioTool,
} from "@/features/assistant/tools";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface GeminiPart {
  text?: string;
  functionCall?: {
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
  [key: string]: unknown;
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
  }>;
  error?: { code?: number; message?: string; status?: string };
}

const PREFERRED_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.8-flash-lite",
  "gemini-3.5-flash",
];

async function discoverExtraFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      { method: "GET", signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const excluded = [
      "2.0",
      "2.5",
      "embedding",
      "imagen",
      "veo",
      "tts",
      "audio",
      "robotics",
      "computer-use",
      "deep-research",
    ];

    return (data.models ?? [])
      .filter((m) => {
        const raw = (m.name ?? "").replace(/^models\//, "").toLowerCase();
        const methods = m.supportedGenerationMethods ?? [];
        if (!methods.includes("generateContent")) return false;
        if (!raw.includes("gemini") || !raw.includes("flash")) return false;
        return !excluded.some((kw) => raw.includes(kw));
      })
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter(Boolean)
      .reverse()
      .slice(0, 2);
  } catch {
    return [];
  }
}

async function callGeminiFast(
  apiKey: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  model: string;
  data?: GeminiApiResponse;
  errors: string[];
}> {
  const tried = new Set<string>();
  const errors: string[] = [];

  const tryCandidates = async (candidates: string[]) => {
    for (const modelName of candidates) {
      if (tried.has(modelName)) continue;
      tried.add(modelName);

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
        });

        const data = (await res.json()) as GeminiApiResponse;
        if (res.ok) {
          return { ok: true, model: modelName, data, errors };
        }
        errors.push(`${modelName} (${res.status}): ${data.error?.message || res.statusText}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Timeout";
        errors.push(`${modelName}: ${msg}`);
      }
    }
    return null;
  };

  const firstPass = await tryCandidates(PREFERRED_MODELS);
  if (firstPass) return firstPass;

  const extraModels = await discoverExtraFlashModels(apiKey);
  const secondPass = await tryCandidates(extraModels);
  if (secondPass) return secondPass;

  return { ok: false, model: PREFERRED_MODELS[0], errors };
}

async function runDirectFallback(
  userPrompt: string,
  todayIso: string
): Promise<{ reply: string; toolsUsed: string[] } | null> {
  const lower = userPrompt.toLowerCase();

  // 1. Thống kê doanh thu & công nợ
  if (
    lower.includes("doanh thu") ||
    lower.includes("công nợ") ||
    lower.includes("nợ") ||
    lower.includes("thu chi") ||
    lower.includes("tài chính")
  ) {
    const monthMatch = userPrompt.match(/\d{4}-(0[1-9]|1[0-2])/);
    const targetMonth = monthMatch ? monthMatch[0] : todayIso.slice(0, 7);
    const res = await executeStudioTool("get_monthly_revenue_and_debt", {
      month: targetMonth,
    });

    const debtors = Array.isArray(res.topDebtors)
      ? (res.topDebtors as Array<Record<string, unknown>>)
      : [];

    const summaryLines = [
      `Thống kê tài chính tháng ${targetMonth}:`,
      `• Doanh thu thực thu trong tháng: ${Number(res.collectedRevenue ?? 0).toLocaleString("vi-VN")}đ (${res.paymentCountInMonth ?? 0} giao dịch)`,
      `• Giá trị booking phát sinh trong tháng: ${Number(res.contractedValueInMonth ?? 0).toLocaleString("vi-VN")}đ (${res.bookingCountInMonth ?? 0} booking)`,
      `• Chi phí đã thanh toán trong tháng: ${Number(res.paidExpenses ?? 0).toLocaleString("vi-VN")}đ`,
      `• Tổng công nợ khách hàng đang còn lại: ${Number(res.totalOutstandingDebt ?? 0).toLocaleString("vi-VN")}đ (${res.debtorCount ?? 0} booking chưa thanh toán hết)`,
    ];

    if (debtors.length > 0) {
      summaryLines.push("", "Danh sách booking còn công nợ:");
      for (const d of debtors) {
        summaryLines.push(
          `• ${d.shortCode} — ${d.title} (${d.clientName}): còn nợ ${Number(d.remaining ?? 0).toLocaleString("vi-VN")}đ / ${Number(d.totalPrice ?? 0).toLocaleString("vi-VN")}đ (${d.statusLabel})`
        );
      }
    }

    return {
      reply: `Máy chủ AI đang quá tải tạm thời, dưới đây là báo cáo trực tiếp từ hệ thống:\n\n${summaryLines.join("\n")}`,
      toolsUsed: [TOOL_DISPLAY_LABELS.get_monthly_revenue_and_debt],
    };
  }

  // 2. Kiểm tra tiến độ chọn ảnh album
  if (lower.includes("album") || lower.includes("chọn ảnh") || lower.includes("retouch")) {
    const res = await executeStudioTool("check_album_selection_status", { query: "" });
    const albums = Array.isArray(res.albums)
      ? (res.albums as Array<Record<string, unknown>>)
      : [];

    const lines =
      albums.length === 0
        ? ["Hiện chưa có album nào trong hệ thống."]
        : albums.map((a) => {
            const quota = a.maxSelectable ? `/${a.maxSelectable} ảnh` : " ảnh";
            const client = a.clientName ? ` — Khách: ${a.clientName}` : "";
            return `• ${a.title}${client}: đã chọn ${a.selectedCount}${quota} (${a.statusLabel})`;
          });

    return {
      reply: `Máy chủ AI đang quá tải tạm thời, dưới đây là dữ liệu trực tiếp từ hệ thống:\n\n${lines.join("\n")}`,
      toolsUsed: [TOOL_DISPLAY_LABELS.check_album_selection_status],
    };
  }

  // 3. Tra cứu booking / đơn hàng
  if (
    lower.includes("booking") ||
    lower.includes("đơn") ||
    lower.includes("khách") ||
    /#[a-z0-9]+/i.test(userPrompt)
  ) {
    const codeMatch = userPrompt.match(/#[a-z0-9]+/i);
    const query = codeMatch ? codeMatch[0] : "";
    const res = await executeStudioTool("lookup_booking_status", { query });
    const bookings = Array.isArray(res.bookings)
      ? (res.bookings as Array<Record<string, unknown>>)
      : [];

    const lines =
      bookings.length === 0
        ? ["Không tìm thấy booking nào phù hợp trong hệ thống."]
        : bookings.map(
            (b) =>
              `• ${b.shortCode} — ${b.title} (${b.clientName}): ${b.statusLabel} | Tổng: ${Number(b.totalPrice ?? 0).toLocaleString("vi-VN")}đ, còn lại: ${Number(b.remaining ?? 0).toLocaleString("vi-VN")}đ`
          );

    return {
      reply: `Máy chủ AI đang quá tải tạm thời, dưới đây là danh sách booking trực tiếp từ hệ thống:\n\n${lines.join("\n")}`,
      toolsUsed: [TOOL_DISPLAY_LABELS.lookup_booking_status],
    };
  }

  // 4. Kiểm tra lịch chụp
  if (
    lower.includes("lịch") ||
    lower.includes("trống") ||
    lower.includes("ca chụp") ||
    /\d{4}-\d{2}-\d{2}/.test(userPrompt)
  ) {
    const dateMatch = userPrompt.match(/\d{4}-\d{2}-\d{2}/);
    const targetDate = dateMatch ? dateMatch[0] : todayIso;
    const res = await executeStudioTool("check_available_schedule", { date: targetDate });
    const sessions = Array.isArray(res.bookedSessions)
      ? (res.bookedSessions as Array<Record<string, unknown>>)
      : [];

    const lines =
      sessions.length === 0
        ? [`Ngày ${targetDate} hiện chưa có ca chụp nào được đặt (trống cả ngày).`]
        : [
            `Ngày ${targetDate} có ${sessions.length} ca chụp đã đặt:`,
            ...sessions.map(
              (s) =>
                `• ${s.startTime} – ${s.endTime}: ${s.bookingTitle ?? "Ca chụp"} (${s.clientName ?? "Khách"})${s.location ? ` tại ${s.location}` : ""}`
            ),
          ];

    return {
      reply: `Máy chủ AI đang quá tải tạm thời, dưới đây là lịch chụp trực tiếp từ hệ thống:\n\n${lines.join("\n")}`,
      toolsUsed: [TOOL_DISPLAY_LABELS.check_available_schedule],
    };
  }

  return null;
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Chưa cấu hình biến môi trường GEMINI_API_KEY trên máy chủ." },
      { status: 500 }
    );
  }

  let body: { prompt?: string; messages?: IncomingMessage[] };
  try {
    body = (await req.json()) as { prompt?: string; messages?: IncomingMessage[] };
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const contents: GeminiContent[] = [];
  let latestUserText = "";

  if (Array.isArray(body.messages) && body.messages.length > 0) {
    for (const msg of body.messages) {
      if (!msg.content?.trim()) continue;
      if (msg.role === "user") latestUserText = msg.content.trim();
      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content.trim() }],
      });
    }
  } else if (typeof body.prompt === "string" && body.prompt.trim()) {
    latestUserText = body.prompt.trim();
    contents.push({
      role: "user",
      parts: [{ text: latestUserText }],
    });
  }

  if (contents.length === 0) {
    return NextResponse.json({ error: "Nội dung tin nhắn trống." }, { status: 400 });
  }

  const todayIso = getDateKeyHCM();
  const systemInstruction = {
    parts: [
      {
        text: [
          "Bạn là Trợ lý AI vận hành nội bộ của studio nhiếp ảnh Framevis.",
          `Hôm nay là ngày ${todayIso} (múi giờ Việt Nam GMT+7).`,
          "Khi người dùng hỏi về lịch trống, ca chụp, trạng thái đơn hàng/booking, doanh thu tháng, công nợ thanh toán hoặc tiến độ chọn ảnh của khách, hãy chủ động gọi các hàm backend (tools) được cung cấp để lấy dữ liệu thật trước khi trả lời.",
          "Trả lời bằng tiếng Việt rõ ràng, súc tích, định dạng tiền tệ VNĐ dễ đọc và không tự bịa số liệu nếu hệ thống trả về trống.",
        ].join(" "),
      },
    ],
  };

  const toolsUsed = new Set<string>();
  let activeModel = PREFERRED_MODELS[0];

  for (let step = 0; step < 3; step++) {
    const result = await callGeminiFast(apiKey, {
      systemInstruction,
      contents,
      tools: [{ functionDeclarations: STUDIO_TOOL_DECLARATIONS }],
    });

    if (!result.ok || !result.data) {
      if (step === 0 && latestUserText) {
        const direct = await runDirectFallback(latestUserText, todayIso);
        if (direct) {
          return NextResponse.json({
            reply: direct.reply,
            routedVia: "Truy vấn trực tiếp (AI tạm bận)",
            toolsUsed: direct.toolsUsed,
          });
        }
      }

      return NextResponse.json(
        {
          error:
            result.errors[0] ||
            "Máy chủ AI đang quá tải tạm thời. Vui lòng thử lại sau ít giây.",
        },
        { status: 502 }
      );
    }

    activeModel = result.model;
    const parts = result.data.candidates?.[0]?.content?.parts;
    if (!parts || parts.length === 0) {
      return NextResponse.json(
        { error: "AI trả về nội dung rỗng." },
        { status: 502 }
      );
    }

    const functionCalls = parts.filter((p) => Boolean(p.functionCall));

    if (functionCalls.length === 0) {
      const replyText = parts
        .map((p) => p.text ?? "")
        .join("")
        .trim();

      return NextResponse.json({
        reply: replyText || "Đã hoàn tất xử lý nhưng không có nội dung hiển thị.",
        routedVia: activeModel,
        toolsUsed: Array.from(toolsUsed),
      });
    }

    contents.push({
      role: "model",
      parts,
    });

    const functionResponseParts: GeminiPart[] = [];
    for (const part of functionCalls) {
      const call = part.functionCall!;
      const toolResult = await executeStudioTool(call.name, call.args ?? {});
      toolsUsed.add(TOOL_DISPLAY_LABELS[call.name] ?? call.name);

      functionResponseParts.push({
        functionResponse: {
          name: call.name,
          response: toolResult,
        },
      });
    }

    contents.push({
      role: "user",
      parts: functionResponseParts,
    });
  }

  return NextResponse.json(
    { error: "AI vượt quá giới hạn số lần gọi hàm liên tiếp." },
    { status: 500 }
  );
}