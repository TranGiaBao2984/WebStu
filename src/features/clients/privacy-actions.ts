"use server";

import { revalidatePath } from "next/cache";
import { fail, ok } from "@/lib/action-result";
import { defineAction } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";

export interface ExportedClientData {
  compliance_standard: string;
  exported_at_utc: string;
  data_controller: string;
  personal_profile: Record<string, unknown>;
  service_history: Record<string, unknown>[];
}

export const exportClientPersonalDataAction = defineAction<string, ExportedClientData>(
  uuidSchema,
  async (clientId, { supabase, user }) => {
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("*")
      .eq("id", clientId)
      .single();

    if (clientError || !client) {
      return fail("NOT_FOUND", vi.clients.validation.notFound);
    }

    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select("id, code, title, status, total_price, created_at, albums(id, title, status, selected_files)")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });

    if (bookingsError) {
      return fail("DB_ERROR", mapDbError(bookingsError));
    }

    const { error: auditError } = await supabase.from("privacy_audit_logs").insert({
      actor_user_id: user.id,
      action_type: "EXPORT_CLIENT_DATA",
      target_client_id: clientId,
    });

    if (auditError) {
      console.error("[PRIVACY_AUDIT_LOG_ERROR]", auditError);
    }

    return ok({
      compliance_standard: vi.clients.privacyExport.complianceStandard,
      exported_at_utc: new Date().toISOString(),
      data_controller: vi.clients.privacyExport.dataController,
      personal_profile: client as Record<string, unknown>,
      service_history: (bookings ?? []) as unknown as Record<string, unknown>[],
    });
  }
);

export const anonymizeClientDataAction = defineAction<string, void>(
  uuidSchema,
  async (clientId, { supabase, user }) => {
    const anonymizedPhone = `DEL-${clientId.replace(/-/g, "").slice(0, 10)}`;
    const complianceStamp = vi.clients.privacyExport.anonymizedStamp(
      new Date().toLocaleDateString("vi-VN")
    );

    const { data: updated, error } = await supabase
      .from("clients")
      .update({
        name: vi.clients.anonymizedName,
        phone: anonymizedPhone,
        link: null,
        note: complianceStamp,
      })
      .eq("id", clientId)
      .select("id")
      .maybeSingle();

    if (error) {
      const { data: retryData, error: retryError } = await supabase
        .from("clients")
        .update({
          name: vi.clients.anonymizedName,
          phone: anonymizedPhone,
          link: "",
          note: complianceStamp,
        })
        .eq("id", clientId)
        .select("id")
        .maybeSingle();

      if (retryError) {
        return fail("DB_ERROR", mapDbError(retryError));
      }
      if (!retryData) {
        return fail("NOT_FOUND", vi.clients.validation.notFound);
      }
    } else if (!updated) {
      return fail("NOT_FOUND", vi.clients.validation.notFound);
    }

    const { error: auditError } = await supabase.from("privacy_audit_logs").insert({
      actor_user_id: user.id,
      action_type: "ANONYMIZE_CLIENT_DATA",
      target_client_id: clientId,
    });

    if (auditError) {
      console.error("[PRIVACY_AUDIT_LOG_ERROR]", auditError);
    }

    revalidatePath("/clients");
    revalidatePath("/bookings");
    revalidatePath("/dashboard");
    return ok();
  }
);