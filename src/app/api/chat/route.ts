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

interface DetectedIntent {
  toolName: string;
  args: Record<string, unknown>;
  formatFallback: (res: Record<string, unknown>) => string;
}

// Danh sách xoay vòng cân bằng giữa cụm Gemma 4 (60M token) và các biến thể Gemini Flash (36M token)
const ROUTER_MODEL_POOL = [
  "gemma-4-31b-it",
  "gemini-3.8-flash-lite",
  "gemma-4-26b-it",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-robotics-er-2-preview",
];

// Bộ nhớ tạm đánh dấu model/key đang hết quota (429) hoặc ngừng hỗ trợ (404) để bỏ qua tức thì
const cooldownUntil = new Map<string, number>();
let roundRobinCursor = 0;

function getConfiguredApiKeys(): string[] {
  const multi = (process.env.GEMINI_API_KEYS ?? "")
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  const single = (process.env.GEMINI_API_KEY ?? "").trim();
  if (single && !multi.includes(single)) {
    multi.unshift(single);
  }
  return multi;
}

function shiftMonth(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split("-");
  const totalMonths = Number(yStr) * 12 + (Number(mStr) - 1) + delta;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}`;
}

function shiftDate(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return getDateKeyHCM(d);
}

function extractKeywordAfter(text: string, markers: string[]): string {
  const lower = text.toLowerCase();
  for (const marker of markers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1) {
      const tail = text
        .slice(idx + marker.length)
        .replace(/[?.!,;:]+$/g, "")
        .trim();
      if (
        tail &&
        tail.length <= 40 &&
        !["gần đây", "mới nhất", "giúp tôi", "hôm nay"].includes(
          tail.toLowerCase()
        )
      ) {
        return tail;
      }
    }
  }
  return "";
}

function detectStudioIntent(userPrompt: string, todayIso: string): DetectedIntent | null {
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
    let targetMonth = monthMatch ? monthMatch[0] : todayIso.slice(0, 7);
    if (!monthMatch && lower.includes("tháng trước")) {
      targetMonth = shiftMonth(targetMonth, -1);
    }

    return {
      toolName: "get_monthly_revenue_and_debt",
      args: { month: targetMonth },
      formatFallback: (res) => {
        const debtors = Array.isArray(res.topDebtors)
          ? (res.topDebtors as Array<Record<string, unknown>>)
          : [];

        const lines = [
          `Thống kê tài chính tháng ${targetMonth}:`,
          `• Doanh thu thực thu trong tháng: ${Number(res.collectedRevenue ?? 0).toLocaleString("vi-VN")}đ (${res.paymentCountInMonth ?? 0} giao dịch)`,
          `• Giá trị booking phát sinh trong tháng: ${Number(res.contractedValueInMonth ?? 0).toLocaleString("vi-VN")}đ (${res.bookingCountInMonth ?? 0} booking)`,
          `• Chi phí đã thanh toán trong tháng: ${Number(res.paidExpenses ?? 0).toLocaleString("vi-VN")}đ`,
          `• Tổng công nợ khách hàng đang còn lại: ${Number(res.totalOutstandingDebt ?? 0).toLocaleString("vi-VN")}đ (${res.debtorCount ?? 0} booking chưa thanh toán hết)`,
        ];

        if (debtors.length > 0) {
          lines.push("", "Danh sách booking còn công nợ:");
          for (const d of debtors) {
            lines.push(
              `• ${d.shortCode} — ${d.title} (${d.clientName}): còn nợ ${Number(d.remaining ?? 0).toLocaleString("vi-VN")}đ / ${Number(d.totalPrice ?? 0).toLocaleString("vi-VN")}đ (${d.statusLabel})`
            );
          }
        }
        return lines.join("\n");
      },
    };
  }

  // 2. Tiến độ chọn ảnh album
  if (lower.includes("album") || lower.includes("chọn ảnh") || lower.includes("retouch")) {
    const query = extractKeywordAfter(userPrompt, ["album"]);
    return {
      toolName: "check_album_selection_status",
      args: { query },
      formatFallback: (res) => {
        const albums = Array.isArray(res.albums)
          ? (res.albums as Array<Record<string, unknown>>)
          : [];

        if (albums.length === 0) {
          return "Hiện chưa có album nào phù hợp trong hệ thống.";
        }
        return albums
          .map((a) => {
            const quota = a.maxSelectable ? `/${a.maxSelectable} ảnh` : " ảnh";
            const client = a.clientName ? ` — Khách: ${a.clientName}` : "";
            return `• ${a.title}${client}: đã chọn ${a.selectedCount}${quota} (${a.statusLabel})`;
          })
          .join("\n");
      },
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
    const query = codeMatch
      ? codeMatch[0]
      : extractKeywordAfter(userPrompt, [
          "khách hàng",
          "khách",
          "booking của",
          "booking",
          "đơn của",
          "đơn",
        ]);

    return {
      toolName: "lookup_booking_status",
      args: { query },
      formatFallback: (res) => {
        const bookings = Array.isArray(res.bookings)
          ? (res.bookings as Array<Record<string, unknown>>)
          : [];

        if (bookings.length === 0) {
          return "Không tìm thấy booking nào phù hợp trong hệ thống.";
        }
        return bookings
          .map(
            (b) =>
              `• ${b.shortCode} — ${b.title} (${b.clientName}): ${b.statusLabel} | Tổng: ${Number(b.totalPrice ?? 0).toLocaleString("vi-VN")}đ, còn lại: ${Number(b.remaining ?? 0).toLocaleString("vi-VN")}đ`
          )
          .join("\n");
      },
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
    let targetDate = dateMatch ? dateMatch[0] : todayIso;
    if (!dateMatch) {
      if (lower.includes("ngày mai")) targetDate = shiftDate(todayIso, 1);
      else if (lower.includes("hôm qua")) targetDate = shiftDate(todayIso, -1);
    }

    return {
      toolName: "check_available_schedule",
      args: { date: targetDate },
      formatFallback: (res) => {
        const sessions = Array.isArray(res.bookedSessions)
          ? (res.bookedSessions as Array<Record<string, unknown>>)
          : [];

        if (sessions.length === 0) {
          return `Ngày ${targetDate} hiện chưa có ca chụp nào được đặt (trống cả ngày).`;
        }
        return [
          `Ngày ${targetDate} có ${sessions.length} ca chụp đã đặt:`,
          ...sessions.map(
            (s) =>
              `• ${s.startTime} – ${s.endTime}: ${s.bookingTitle ?? "Ca chụp"} (${s.clientName ?? "Khách"})${s.location ? ` tại ${s.location}` : ""}`
          ),
        ].join("\n");
      },
    };
  }

  return null;
}

function resolveIntentWithHistory(
  userMessages: string[],
  todayIso: string
): DetectedIntent | null {
  const latest = userMessages[userMessages.length - 1] ?? "";
  const direct = detectStudioIntent(latest, todayIso);
  if (direct) return direct;

  if (latest.length <= 70 && userMessages.length >= 2) {
    const startIdx = Math.max(0, userMessages.length - 6);
    for (let i = userMessages.length - 2; i >= startIdx; i--) {
      const prev = userMessages[i];
      if (!detectStudioIntent(prev, todayIso)) continue;
      const inherited = detectStudioIntent(`${prev} ${latest}`, todayIso);
      if (inherited) return inherited;
    }
  }

  return null;
}

function buildPayloadForModel(
  modelName: string,
  systemText: string,
  contents: GeminiContent[],
  tools?: unknown[],
  maxOutputTokens = 600
): Record<string, unknown> {
  const isGemma = modelName.toLowerCase().startsWith("gemma-");

  // Cụm model Gemma 4 không nhận trường systemInstruction hay tools riêng -> gộp chỉ dẫn vào tin nhắn user đầu tiên
  if (isGemma) {
    const mergedContents: GeminiContent[] = contents.map((c, idx) => {
      if (idx === 0 && c.role === "user") {
        const firstText = c.parts.map((p) => p.text ?? "").join("\n");
        return {
          role: "user",
          parts: [{ text: `${systemText}\n\n${firstText}`.trim() }],
        };
      }
      return c;
    });

    if (mergedContents.length === 0 || mergedContents[0].role !== "user") {
      mergedContents.unshift({
        role: "user",
        parts: [{ text: systemText }],
      });
    }

    return {
      contents: mergedContents,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens,
      },
    };
  }

  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens,
    },
  };

  if (tools && tools.length > 0) {
    payload.tools = tools;
  }

  return payload;
}

async function callRotatedModels(
  apiKeys: string[],
  systemText: string,
  contents: GeminiContent[],
  options: {
    requireNativeTools?: boolean;
    maxAttempts?: number;
    timeoutMs?: number;
  } = {}
): Promise<{
  ok: boolean;
  model: string;
  status: number;
  sawQuotaExceeded: boolean;
  data?: GeminiApiResponse;
  error?: string;
}> {
  const { requireNativeTools = false, maxAttempts = 5, timeoutMs = 4500 } = options;

  const eligibleModels = requireNativeTools
    ? ROUTER_MODEL_POOL.filter((m) => !m.toLowerCase().startsWith("gemma-"))
    : ROUTER_MODEL_POOL;

  const candidates: Array<{ keyIdx: number; apiKey: string; modelName: string }> = [];
  for (const modelName of eligibleModels) {
    for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
      candidates.push({ keyIdx, apiKey: apiKeys[keyIdx], modelName });
    }
  }

  if (candidates.length === 0) {
    return {
      ok: false,
      model: ROUTER_MODEL_POOL[0],
      status: 500,
      sawQuotaExceeded: false,
      error: "Không có model khả dụng.",
    };
  }

  // Xoay vòng Round-Robin để chia đều tải qua Gemma 4 và các model Gemini
  const startOffset = roundRobinCursor % candidates.length;
  roundRobinCursor = (roundRobinCursor + 1) % candidates.length;

  const ordered = [
    ...candidates.slice(startOffset),
    ...candidates.slice(0, startOffset),
  ];

  const now = Date.now();
  const activeCandidates = ordered.filter((c) => {
    const until = cooldownUntil.get(`${c.keyIdx}:${c.modelName}`) ?? 0;
    return now >= until;
  });

  const poolToTry = (activeCandidates.length > 0 ? activeCandidates : ordered).slice(
    0,
    maxAttempts
  );

  let lastError = "";
  let lastStatus = 502;
  let sawQuotaExceeded = false;

  for (const candidate of poolToTry) {
    const { keyIdx, apiKey, modelName } = candidate;
    const cacheKey = `${keyIdx}:${modelName}`;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    const payload = buildPayloadForModel(
      modelName,
      systemText,
      contents,
      requireNativeTools ? [{ functionDeclarations: STUDIO_TOOL_DECLARATIONS }] : undefined,
      600
    );

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const data = (await res.json()) as GeminiApiResponse;
      if (res.ok) {
        const displayModel =
          apiKeys.length > 1 ? `${modelName} (Key #${keyIdx + 1})` : modelName;
        return {
          ok: true,
          model: displayModel,
          status: res.status,
          sawQuotaExceeded,
          data,
        };
      }

      if (res.status === 429) {
        sawQuotaExceeded = true;
        // Tạm bỏ qua cặp key+model này trong 10 phút
        cooldownUntil.set(cacheKey, Date.now() + 10 * 60 * 1000);
      } else if (res.status === 404 || res.status === 400) {
        // Tạm bỏ qua model không tồn tại/không hỗ trợ trong 1 giờ
        cooldownUntil.set(cacheKey, Date.now() + 60 * 60 * 1000);
      }

      lastStatus = res.status;
      lastError = `${modelName} (${res.status}): ${data.error?.message || res.statusText}`;
    } catch (err) {
      lastStatus = 504;
      lastError = `${modelName}: ${err instanceof Error ? err.message : "Timeout"}`;
    }
  }

  return {
    ok: false,
    model: poolToTry[0]?.modelName ?? ROUTER_MODEL_POOL[0],
    status: sawQuotaExceeded ? 429 : lastStatus,
    sawQuotaExceeded,
    error: lastError,
  };
}

export async function POST(req: Request) {
  let body: { prompt?: string; messages?: IncomingMessage[]; directOnly?: boolean };
  try {
    body = (await req.json()) as {
      prompt?: string;
      messages?: IncomingMessage[];
      directOnly?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const contents: GeminiContent[] = [];
  const userTexts: string[] = [];

  if (Array.isArray(body.messages) && body.messages.length > 0) {
    const recentMessages = body.messages.slice(-10);
    for (const msg of recentMessages) {
      const text = msg.content?.trim();
      if (!text) continue;
      const role = msg.role === "assistant" ? "model" : "user";
      if (role === "user") userTexts.push(text);
      contents.push({
        role,
        parts: [{ text }],
      });
    }
  } else if (typeof body.prompt === "string" && body.prompt.trim()) {
    const text = body.prompt.trim();
    userTexts.push(text);
    contents.push({
      role: "user",
      parts: [{ text }],
    });
  }

  if (contents.length === 0) {
    return NextResponse.json({ error: "Nội dung tin nhắn trống." }, { status: 400 });
  }

  const todayIso = getDateKeyHCM();
  const detected = userTexts.length > 0 ? resolveIntentWithHistory(userTexts, todayIso) : null;

  if (body.directOnly) {
    if (!detected) {
      return NextResponse.json({
        reply:
          "Chế độ tra cứu trực tiếp (0 lượt AI) hỗ trợ 4 nhóm câu hỏi:\n• Lịch chụp: \"Lịch trống hôm nay\" hoặc \"Lịch ngày 2026-12-20\"\n• Doanh thu & công nợ: \"Doanh thu tháng này\" hoặc \"Doanh thu 2026-11\"\n• Booking: \"Booking #A1B2C3\" hoặc \"Booking khách Minh Anh\"\n• Album: \"Tiến độ chọn ảnh album\"",
        routedVia: "Tra cứu trực tiếp (0 lượt AI)",
        toolsUsed: [],
      });
    }

    const toolResult = await executeStudioTool(detected.toolName, detected.args);
    const toolLabel = TOOL_DISPLAY_LABELS[detected.toolName] ?? detected.toolName;

    return NextResponse.json({
      reply: detected.formatFallback(toolResult),
      routedVia: "Tra cứu trực tiếp (0 lượt AI)",
      toolsUsed: [toolLabel],
    });
  }

  const apiKeys = getConfiguredApiKeys();
  if (apiKeys.length === 0) {
    return NextResponse.json(
      { error: "Chưa cấu hình biến môi trường GEMINI_API_KEY trên máy chủ." },
      { status: 500 }
    );
  }

  const baseSystemText = [
    "Bạn là Trợ lý AI vận hành nội bộ của studio nhiếp ảnh Framevis.",
    `Hôm nay là ngày ${todayIso} (múi giờ Việt Nam GMT+7).`,
    "Trả lời bằng tiếng Việt ngắn gọn, súc tích, định dạng tiền tệ VNĐ dễ đọc và tuyệt đối bám sát số liệu hệ thống cung cấp.",
  ].join(" ");

  // 1. Luồng truy vấn dữ liệu Studio (Single-Pass): dùng được cả 16 model (Gemma 4 + Gemini)
  if (detected) {
    const toolResult = await executeStudioTool(detected.toolName, detected.args);
    const toolLabel = TOOL_DISPLAY_LABELS[detected.toolName] ?? detected.toolName;

    const singlePassContents: GeminiContent[] = [
      ...contents,
      {
        role: "user",
        parts: [
          {
            text: `Dữ liệu mới nhất vừa truy xuất từ hàm ${detected.toolName}:\n${JSON.stringify(toolResult)}\n\nHãy tổng hợp ngắn gọn, rõ ràng để trả lời yêu cầu trên.`,
          },
        ],
      },
    ];

    const aiRes = await callRotatedModels(apiKeys, baseSystemText, singlePassContents, {
      requireNativeTools: false,
      maxAttempts: 5,
      timeoutMs: 4500,
    });

    if (aiRes.ok && aiRes.data) {
      const replyText = (aiRes.data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim();

      if (replyText) {
        return NextResponse.json({
          reply: replyText,
          routedVia: aiRes.model,
          toolsUsed: [toolLabel],
        });
      }
    }

    const reasonPrefix = aiRes.sawQuotaExceeded
      ? "Các model AI đang tạm chạm giới hạn, dưới đây là dữ liệu mới nhất từ hệ thống:"
      : "Máy chủ AI đang phản hồi chậm, dưới đây là dữ liệu trực tiếp từ hệ thống:";

    return NextResponse.json({
      reply: `${reasonPrefix}\n\n${detected.formatFallback(toolResult)}`,
      routedVia: "Truy vấn trực tiếp",
      toolsUsed: [toolLabel],
    });
  }

  // 2. Luồng câu hỏi tự do: thử Tool Calling trên cụm Gemini trước, nếu hết quota thì chuyển sang Gemma 4
  const toolsUsed = new Set<string>();
  let activeModel = ROUTER_MODEL_POOL[0];

  for (let step = 0; step < 3; step++) {
    const toolSystemText = `${baseSystemText} Khi cần số liệu lịch chụp, booking, doanh thu, công nợ hoặc album, hãy gọi các hàm backend được cung cấp.`;
    const result = await callRotatedModels(apiKeys, toolSystemText, contents, {
      requireNativeTools: true,
      maxAttempts: 4,
      timeoutMs: 4500,
    });

    if (!result.ok || !result.data) {
      // Nếu cụm Gemini hết quota, chuyển sang cụm Gemma 4 (60M token) để trả lời câu hỏi tự do
      if (step === 0) {
        const gemmaRes = await callRotatedModels(apiKeys, baseSystemText, contents, {
          requireNativeTools: false,
          maxAttempts: 3,
          timeoutMs: 4500,
        });

        if (gemmaRes.ok && gemmaRes.data) {
          const replyText = (gemmaRes.data.candidates?.[0]?.content?.parts ?? [])
            .map((p) => p.text ?? "")
            .join("")
            .trim();
          if (replyText) {
            return NextResponse.json({
              reply: replyText,
              routedVia: gemmaRes.model,
              toolsUsed: [],
            });
          }
        }
      }

      return NextResponse.json(
        {
          error:
            result.error ||
            "Các model AI đang bận. Hãy bật chế độ \"Chỉ tra cứu trực tiếp (0 lượt AI)\" để xem số liệu ngay.",
        },
        { status: result.status }
      );
    }

    activeModel = result.model;
    const parts = result.data.candidates?.[0]?.content?.parts;
    if (!parts || parts.length === 0) {
      return NextResponse.json({ error: "AI trả về nội dung rỗng." }, { status: 502 });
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

    contents.push({ role: "model", parts });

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

    contents.push({ role: "user", parts: functionResponseParts });
  }

  return NextResponse.json(
    { error: "AI vượt quá giới hạn số lần gọi hàm liên tiếp." },
    { status: 500 }
  );
}