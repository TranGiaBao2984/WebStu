"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import { getBookingDetail } from "@/features/bookings/queries";
import { getStudioSettings } from "@/features/settings/queries";
import type { Json } from "@/types/database";
import type { DocumentSnapshot } from "./queries";
import { vi } from "@/i18n/vi";

async function buildSnapshotPayload(bookingId: string): Promise<DocumentSnapshot | null> {
  const [detail, studio] = await Promise.all([
    getBookingDetail(bookingId),
    getStudioSettings(),
  ]);

  if (!detail) return null;

  return {
    studio: {
      name: studio?.studio_name ?? vi.common.appName,
      phone: studio?.phone ?? null,
      doc_footer: studio?.doc_footer ?? null,
    },
    booking: {
      id: detail.booking.id,
      code: detail.booking.code,
      shortCode: detail.shortCode,
      title: detail.booking.title,
      status: detail.booking.status,
      note: detail.booking.note,
    },
    client: {
      name: detail.client?.name ?? vi.clients.walkInClient,
      phone: detail.client?.phone ?? null,
    },
    items: detail.items.map((it) => ({
      kind: it.kind,
      name: it.name,
      amount: Number(it.amount),
    })),
    sessions: detail.sessions.map((s) => ({
      startIso: s.startIso,
      endIso: s.endIso,
      location: s.location,
      crew_note: s.crew_note,
    })),
    financials: {
      total: detail.financials.total,
      paid: detail.financials.paid,
      remaining: detail.financials.remaining,
    },
    generated_at: new Date().toISOString(),
  };
}

export async function createBookingDocumentAction(
  bookingId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : vi.errors.unauthorized
    );
  }

  const parsedBookingId = uuidSchema.safeParse(bookingId);
  if (!parsedBookingId.success) {
    return fail("VALIDATION_ERROR", vi.documents.validation.selectBooking);
  }

  const snapshot = await buildSnapshotPayload(parsedBookingId.data);
  if (!snapshot) {
    return fail("NOT_FOUND", vi.documents.validation.bookingNotFound);
  }

  const docCode = `PXN-${snapshot.booking.code.slice(-6)}-${Date.now().toString().slice(-4)}`;

  const { error } = await ctx.supabase.from("booking_documents").insert({
    code: docCode,
    booking_id: parsedBookingId.data,
    snapshot: snapshot as unknown as Json,
    synced_at: new Date().toISOString(),
  });

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/bookings/documents");
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${parsedBookingId.data}`);
  return ok();
}

export async function syncBookingDocumentAction(
  docId: string,
  bookingId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : vi.errors.unauthorized
    );
  }

  const parsedDocId = uuidSchema.safeParse(docId);
  const parsedBookingId = uuidSchema.safeParse(bookingId);
  if (!parsedDocId.success || !parsedBookingId.success) {
    return fail("VALIDATION_ERROR", vi.documents.validation.invalidDocOrBooking);
  }

  const snapshot = await buildSnapshotPayload(parsedBookingId.data);
  if (!snapshot) {
    return fail("NOT_FOUND", vi.documents.validation.bookingDeletedCannotSync);
  }

  const { error } = await ctx.supabase
    .from("booking_documents")
    .update({
      snapshot: snapshot as unknown as Json,
      synced_at: new Date().toISOString(),
    })
    .eq("id", parsedDocId.data)
    .eq("booking_id", parsedBookingId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/bookings/documents");
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${parsedBookingId.data}`);
  return ok();
}

export async function deleteBookingDocumentAction(
  docId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : vi.errors.unauthorized
    );
  }

  const parsedDocId = uuidSchema.safeParse(docId);
  if (!parsedDocId.success) {
    return fail("VALIDATION_ERROR", vi.documents.validation.invalidDocId);
  }

  const { error } = await ctx.supabase
    .from("booking_documents")
    .delete()
    .eq("id", parsedDocId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/bookings/documents");
  revalidatePath("/bookings");
  return ok();
}