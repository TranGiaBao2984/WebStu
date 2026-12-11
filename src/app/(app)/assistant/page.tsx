import { AssistantClient } from "@/components/assistant/assistant-client";

export default function AssistantPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Trợ lý AI
        </h1>
        <p className="text-sm text-muted-foreground">
          Tra cứu nhanh lịch trống, đơn hàng và tiến độ chọn ảnh bằng ngôn ngữ tự nhiên.
        </p>
      </div>
      <AssistantClient />
    </div>
  );
}