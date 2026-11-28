"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { vi } from "@/i18n/vi";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[APP_ROUTE_ERROR]", error);
  }, [error]);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
      <p className="text-sm font-medium text-destructive">{vi.common.errorGeneric}</p>
      <Button variant="outline" onClick={reset}>
        {vi.common.retry}
      </Button>
    </div>
  );
}