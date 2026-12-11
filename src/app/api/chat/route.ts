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
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

const MODELS_PRIORITY = ["gemini-2.5-flash", "gemini-2.0-flash"];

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

  if (Array.isArray(body.messages) && body.messages.length > 0) {
    for (const msg of body.messages) {
      if (!msg.content?.trim()) continue;
      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content.trim() }],
      });
    }
  } else if (typeof body.prompt === "string" && body.prompt.trim()) {
    contents.push({
      role: "user",
      parts: [{ text: body.prompt.trim() }],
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
          "Khi người dùng hỏi về lịch trống, ca chụp, trạng thái đơn hàng/booking, công nợ thanh toán hoặc tiến độ chọn ảnh của khách, hãy chủ động gọi các hàm backend (tools) được cung cấp để lấy dữ liệu thật trước khi trả lời.",
          "Trả lời bằng tiếng Việt rõ ràng, súc tích, định dạng tiền tệ VNĐ dễ đọc và không tự bịa số liệu nếu hệ thống trả về trống.",
        ].join(" "),
      },
    ],
  };

  const toolsUsed = new Set<string>();
  let activeModel = MODELS_PRIORITY[0];

  for (let step = 0; step < 4; step++) {
    let responseJson: {
      candidates?: Array<{
        content?: { parts?: GeminiPart[] };
      }>;
      error?: { message?: string };
    } | null = null;

    for (const modelName of MODELS_PRIORITY) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction,
          contents,
          tools: [{ functionDeclarations: STUDIO_TOOL_DECLARATIONS }],
        }),
      });

      const data = await res.json();
      if (res.ok) {
        activeModel = modelName;
        responseJson = data;
        break;
      }
      responseJson = data;
    }

    const parts = responseJson?.candidates?.[0]?.content?.parts;
    if (!parts || parts.length === 0) {
      return NextResponse.json(
        {
          error:
            responseJson?.error?.message ||
            "Không nhận được phản hồi từ dịch vụ AI.",
        },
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