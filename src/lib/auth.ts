import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { fail, type ActionResult } from "./action-result";

export type AppSupabaseClient = SupabaseClient<Database>;

export interface ActionContext {
  supabase: AppSupabaseClient;
  user: User;
}

interface SafeParseSchema<TOutput> {
  safeParse(
    input: unknown
  ):
    | { success: true; data: TOutput }
    | { success: false; error: { issues: Array<{ message: string }> } };
}

export class UnauthorizedActionError extends Error {
  constructor(message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.") {
    super(message);
    this.name = "UnauthorizedActionError";
  }
}

export async function requireUser(): Promise<ActionContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new UnauthorizedActionError();
  }

  return { supabase, user };
}

export function defineAction<TInput, TOutput>(
  schema: SafeParseSchema<TInput>,
  handler: (input: TInput, ctx: ActionContext) => Promise<ActionResult<TOutput>>
): (rawInput: TInput) => Promise<ActionResult<TOutput>> {
  return async (rawInput: TInput) => {
    let ctx: ActionContext;
    try {
      ctx = await requireUser();
    } catch (err) {
      return fail(
        "UNAUTHORIZED",
        err instanceof UnauthorizedActionError
          ? err.message
          : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
      );
    }

    const parsed = schema.safeParse(rawInput);
    if (!parsed.success) {
      return fail(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Dữ liệu nhập vào không hợp lệ."
      );
    }

    try {
      return await handler(parsed.data, ctx);
    } catch (err) {
      console.error("[ACTION_UNEXPECTED_ERROR]", err);
      return fail("INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống. Vui lòng thử lại.");
    }
  };
}

export function defineAuthedAction<TOutput>(
  handler: (ctx: ActionContext) => Promise<ActionResult<TOutput>>
): () => Promise<ActionResult<TOutput>> {
  return async () => {
    let ctx: ActionContext;
    try {
      ctx = await requireUser();
    } catch (err) {
      return fail(
        "UNAUTHORIZED",
        err instanceof UnauthorizedActionError
          ? err.message
          : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
      );
    }

    try {
      return await handler(ctx);
    } catch (err) {
      console.error("[ACTION_UNEXPECTED_ERROR]", err);
      return fail("INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống. Vui lòng thử lại.");
    }
  };
}