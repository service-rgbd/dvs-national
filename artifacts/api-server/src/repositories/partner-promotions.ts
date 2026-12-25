import { and, asc, count, desc, eq, gte, isNull, lte, ne, or, type SQL } from "drizzle-orm";

import { db, partnerPromotions } from "@workspace/db";

import { writeAuditLog } from "../lib/audit";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { KIND_MIME, sniffFileKind, unsafeUploadReason } from "../lib/file-signature";
import { decodeFileBuffer } from "../lib/file-storage";
import { PHOTO_MIME_TYPES } from "../lib/media-workflow";
import type { AuthenticatedUser } from "./auth";
import { getUserScope, isNationalRole } from "./user-scope";

export type PartnerPromotionPlacement = "home_mid" | "galerie_top";
export type PartnerPromotionStatus = "draft" | "published" | "archived";
export type PartnerPromotionTransitionAction = "publish" | "archive";

const PLACEMENTS = new Set<PartnerPromotionPlacement>(["home_mid", "galerie_top"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type PartnerPromotionRecord = {
  id: string;
  partnerName: string;
  title: string;
  description: string | null;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl: string;
  imageAlt: string;
  placement: PartnerPromotionPlacement;
  sortOrder: number;
  status: PartnerPromotionStatus;
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

async function assertDvsManage(user: AuthenticatedUser): Promise<void> {
  const scope = await getUserScope(user);
  if (!isNationalRole(scope.roleCodes)) {
    throw forbidden("Réservé aux profils DVS.");
  }
}

function buildImageDownloadUrl(id: string): string {
  return `/api/partner-promotions/files/${id}/download`;
}

function mapRow(row: typeof partnerPromotions.$inferSelect): PartnerPromotionRecord {
  return {
    id: row.id,
    partnerName: row.partnerName,
    title: row.title,
    description: row.description,
    ctaLabel: row.ctaLabel,
    ctaUrl: row.ctaUrl,
    imageUrl: buildImageDownloadUrl(row.id),
    imageAlt: row.imageAlt,
    placement: row.placement as PartnerPromotionPlacement,
    sortOrder: row.sortOrder,
    status: row.status as PartnerPromotionStatus,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function assertHttpsUrl(value: string): string {
  const trimmed = value.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw badRequest("L’URL du lien partenaire est invalide.");
  }
  if (parsed.protocol !== "https:") {
    throw badRequest("L’URL du lien partenaire doit commencer par https://");
  }
  return trimmed;
}

function assertPlacement(value: string): PartnerPromotionPlacement {
  if (!PLACEMENTS.has(value as PartnerPromotionPlacement)) {
    throw badRequest("Emplacement invalide.");
  }
  return value as PartnerPromotionPlacement;
}

function normalizeImageMime(fileName: string, mimeType: string): string {
  const raw = mimeType.trim().toLowerCase();
  if (raw === "image/jpg" || raw === "image/pjpeg") return "image/jpeg";
  if (PHOTO_MIME_TYPES.has(raw)) return raw;
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const fromExt: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
  };
  const mapped = fromExt[ext];
  if (mapped && PHOTO_MIME_TYPES.has(mapped)) return mapped;
  throw badRequest("Format d’image non accepté (JPG, PNG, WebP, GIF).");
}

function assertPartnerImage(buffer: Buffer, fileName: string, claimedMime: string): string {
  const reason = unsafeUploadReason(buffer, fileName, claimedMime, PHOTO_MIME_TYPES);
  if (reason) throw badRequest(reason);
  const kind = sniffFileKind(buffer);
  if (!kind) throw badRequest("Format d’image non accepté (JPG, PNG, WebP, GIF).");
  return KIND_MIME[kind];
}

function parseOptionalDate(value: string | Date | undefined | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw badRequest("Date invalide.");
    return value;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw badRequest("Date invalide.");
  }
  return date;
}

/** Même fenêtre que le filtre SQL public : début absent ou déjà atteint, fin absente ou pas encore passée. */
export function publicPartnerPromotionWindowIssue(
  row: { status: string; startsAt: Date | null; endsAt: Date | null },
  now: Date,
): "unpublished" | "not_started" | "expired" | null {
  if (row.status !== "published") return "unpublished";
  if (row.startsAt && row.startsAt > now) return "not_started";
  if (row.endsAt && row.endsAt < now) return "expired";
  return null;
}

export function assertPublicPartnerPromotionReadable(
  row: { status: string; startsAt: Date | null; endsAt: Date | null },
  now: Date,
): void {
  const issue = publicPartnerPromotionWindowIssue(row, now);
  if (issue === "unpublished") {
    throw forbidden("Ce contenu partenaire n’est pas publié.");
  }
  if (issue === "not_started") throw forbidden("Campagne pas encore active.");
  if (issue === "expired") throw forbidden("Campagne expirée.");
}

export function isListedPublicPartnerPromotion(
  row: {
    status: string;
    placement: string;
    startsAt: Date | null;
    endsAt: Date | null;
  },
  placement: PartnerPromotionPlacement,
  now: Date,
): boolean {
  if (row.placement !== placement) return false;
  return publicPartnerPromotionWindowIssue(row, now) === null;
}

function activeWindowCondition(now: Date): SQL {
  return and(
    or(isNull(partnerPromotions.startsAt), lte(partnerPromotions.startsAt, now)),
    or(isNull(partnerPromotions.endsAt), gte(partnerPromotions.endsAt, now)),
  )!;
}

async function assertNoActiveConflict(
  placement: PartnerPromotionPlacement,
  excludeId?: string,
): Promise<void> {
  const now = new Date();
  const conditions: SQL[] = [
    eq(partnerPromotions.placement, placement),
    eq(partnerPromotions.status, "published"),
    activeWindowCondition(now),
  ];
  if (excludeId) {
    conditions.push(ne(partnerPromotions.id, excludeId));
  }

  const [row] = await db
    .select({ id: partnerPromotions.id })
    .from(partnerPromotions)
    .where(and(...conditions))
    .limit(1);

  if (row) {
    throw badRequest(
      "Une campagne partenaire est déjà publiée sur cet emplacement. Archivez-la avant d’en publier une autre.",
    );
  }
}

export async function listPublicPartnerPromotions(input: {
  placement: PartnerPromotionPlacement;
  page: number;
  pageSize: number;
}) {
  const now = new Date();
  const where = and(
    eq(partnerPromotions.placement, input.placement),
    eq(partnerPromotions.status, "published"),
    activeWindowCondition(now),
  );

  const offset = (input.page - 1) * input.pageSize;

  const [rows, totalRow] = await Promise.all([
    db
      .select()
      .from(partnerPromotions)
      .where(where)
      .orderBy(asc(partnerPromotions.sortOrder), desc(partnerPromotions.publishedAt))
      .limit(input.pageSize)
      .offset(offset),
    db.select({ total: count() }).from(partnerPromotions).where(where),
  ]);

  const total = Number(totalRow[0]?.total ?? 0);

  return {
    data: rows.map(mapRow),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}

export async function listPartnerPromotions(
  user: AuthenticatedUser,
  input: {
    page: number;
    pageSize: number;
    status?: PartnerPromotionStatus;
    placement?: PartnerPromotionPlacement;
  },
) {
  await assertDvsManage(user);

  const conditions: SQL[] = [];
  if (input.status) conditions.push(eq(partnerPromotions.status, input.status));
  if (input.placement) conditions.push(eq(partnerPromotions.placement, input.placement));

  const where = conditions.length ? and(...conditions) : undefined;
  const offset = (input.page - 1) * input.pageSize;

  const [rows, totalRow] = await Promise.all([
    db
      .select()
      .from(partnerPromotions)
      .where(where)
      .orderBy(desc(partnerPromotions.updatedAt))
      .limit(input.pageSize)
      .offset(offset),
    db.select({ total: count() }).from(partnerPromotions).where(where),
  ]);

  const total = Number(totalRow[0]?.total ?? 0);

  return {
    data: rows.map(mapRow),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}

export async function getPartnerPromotionById(user: AuthenticatedUser, id: string) {
  await assertDvsManage(user);
  const [row] = await db.select().from(partnerPromotions).where(eq(partnerPromotions.id, id)).limit(1);
  if (!row) throw notFound("Campagne introuvable.");
  return mapRow(row);
}

export async function createPartnerPromotion(
  user: AuthenticatedUser,
  input: {
    partnerName: string;
    title: string;
    description?: string;
    ctaLabel: string;
    ctaUrl: string;
    placement: string;
    sortOrder?: number;
    startsAt?: string | Date;
    endsAt?: string | Date;
    imageAlt: string;
    fileName: string;
    mimeType: string;
    imageContentBase64: string;
  },
) {
  await assertDvsManage(user);

  const partnerName = input.partnerName.trim();
  const title = input.title.trim();
  if (!partnerName || !title) throw badRequest("Nom partenaire et titre requis.");
  const ctaLabel = input.ctaLabel.trim();
  if (!ctaLabel) throw badRequest("Libellé du bouton requis.");
  const imageAlt = input.imageAlt.trim();
  if (!imageAlt) throw badRequest("Texte alternatif de l’image requis.");

  const placement = assertPlacement(input.placement);
  const ctaUrl = assertHttpsUrl(input.ctaUrl);
  const claimedMime = normalizeImageMime(input.fileName, input.mimeType);
  const buffer = decodeFileBuffer(input.imageContentBase64);
  if (!buffer.length) throw badRequest("Image vide.");
  const mimeType = assertPartnerImage(buffer, input.fileName, claimedMime);

  const { saveBinaryFile } = await import("../lib/file-storage");
  const saved = await saveBinaryFile(buffer, input.fileName, { maxBytes: MAX_IMAGE_BYTES });

  const startsAt = parseOptionalDate(input.startsAt);
  const endsAt = parseOptionalDate(input.endsAt);
  if (startsAt && endsAt && endsAt < startsAt) {
    throw badRequest("La date de fin doit être après la date de début.");
  }

  const [created] = await db
    .insert(partnerPromotions)
    .values({
      partnerName,
      title,
      description: input.description?.trim() || null,
      ctaLabel,
      ctaUrl,
      imageStorageKey: saved.storageKey,
      imageAlt,
      imageMimeType: mimeType,
      placement,
      sortOrder: input.sortOrder ?? 0,
      status: "draft",
      startsAt,
      endsAt,
      createdBy: user.id,
    })
    .returning();

  if (!created) throw badRequest("Impossible de créer la campagne.");
  return mapRow(created);
}

export async function updatePartnerPromotion(
  user: AuthenticatedUser,
  id: string,
  input: {
    partnerName?: string;
    title?: string;
    description?: string | null;
    ctaLabel?: string;
    ctaUrl?: string;
    placement?: string;
    sortOrder?: number;
    startsAt?: string | Date | null;
    endsAt?: string | Date | null;
    imageAlt?: string;
    fileName?: string;
    mimeType?: string;
    imageContentBase64?: string;
  },
) {
  await assertDvsManage(user);
  const [existing] = await db.select().from(partnerPromotions).where(eq(partnerPromotions.id, id)).limit(1);
  if (!existing) throw notFound("Campagne introuvable.");
  if (existing.status === "archived") {
    throw badRequest("Une campagne archivée ne peut plus être modifiée.");
  }

  const patch: Partial<typeof partnerPromotions.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (input.partnerName !== undefined) patch.partnerName = input.partnerName.trim();
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.description !== undefined) patch.description = input.description?.trim() || null;
  if (input.ctaLabel !== undefined) patch.ctaLabel = input.ctaLabel.trim();
  if (input.ctaUrl !== undefined) patch.ctaUrl = assertHttpsUrl(input.ctaUrl);
  if (input.placement !== undefined) patch.placement = assertPlacement(input.placement);
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (input.startsAt !== undefined) patch.startsAt = parseOptionalDate(input.startsAt ?? undefined);
  if (input.endsAt !== undefined) patch.endsAt = parseOptionalDate(input.endsAt ?? undefined);
  if (input.imageAlt !== undefined) patch.imageAlt = input.imageAlt.trim();

  if (input.imageContentBase64 && input.fileName && input.mimeType) {
    const claimedMime = normalizeImageMime(input.fileName, input.mimeType);
    const buffer = decodeFileBuffer(input.imageContentBase64);
    if (!buffer.length) throw badRequest("Image vide.");
    const mimeType = assertPartnerImage(buffer, input.fileName, claimedMime);
    const { saveBinaryFile, removeBinaryFile } = await import("../lib/file-storage");
    const saved = await saveBinaryFile(buffer, input.fileName, { maxBytes: MAX_IMAGE_BYTES });
    patch.imageStorageKey = saved.storageKey;
    patch.imageMimeType = mimeType;
    try {
      await removeBinaryFile(existing.imageStorageKey);
    } catch {
      /* ancien fichier optionnel */
    }
  }

  const startsAt = patch.startsAt !== undefined ? patch.startsAt : existing.startsAt;
  const endsAt = patch.endsAt !== undefined ? patch.endsAt : existing.endsAt;
  if (startsAt && endsAt && endsAt < startsAt) {
    throw badRequest("La date de fin doit être après la date de début.");
  }

  const [updated] = await db
    .update(partnerPromotions)
    .set(patch)
    .where(eq(partnerPromotions.id, id))
    .returning();

  if (!updated) throw notFound("Campagne introuvable.");
  return mapRow(updated);
}

export async function transitionPartnerPromotion(
  user: AuthenticatedUser,
  id: string,
  action: PartnerPromotionTransitionAction,
) {
  await assertDvsManage(user);
  const [row] = await db.select().from(partnerPromotions).where(eq(partnerPromotions.id, id)).limit(1);
  if (!row) throw notFound("Campagne introuvable.");

  if (action === "publish") {
    if (row.status !== "draft") {
      throw badRequest("Seul un brouillon peut être publié.");
    }
    await assertNoActiveConflict(row.placement as PartnerPromotionPlacement, row.id);
    const [updated] = await db
      .update(partnerPromotions)
      .set({
        status: "published",
        publishedAt: new Date(),
        publishedBy: user.id,
        updatedAt: new Date(),
      })
      .where(and(eq(partnerPromotions.id, id), eq(partnerPromotions.status, "draft")))
      .returning();
    if (!updated) throw conflict("Cette campagne n'est plus un brouillon.");
    await writeAuditLog({
      userId: user.id,
      action: "partner.publish",
      entityType: "partner_promotion",
      entityId: id,
      previousValues: { status: "draft" },
      newValues: { status: "published" },
    });
    return mapRow(updated);
  }

  if (action === "archive") {
    if (row.status === "archived") {
      throw badRequest("Cette campagne est déjà archivée.");
    }
    const [updated] = await db
      .update(partnerPromotions)
      .set({
        status: "archived",
        updatedAt: new Date(),
      })
      .where(eq(partnerPromotions.id, id))
      .returning();
    if (!updated) throw notFound("Campagne introuvable.");
    return mapRow(updated);
  }

  throw badRequest("Action invalide.");
}

export async function getPartnerPromotionImagePayload(
  user: AuthenticatedUser | null,
  promotionId: string,
  options?: { publicOnly?: boolean },
) {
  const [row] = await db.select().from(partnerPromotions).where(eq(partnerPromotions.id, promotionId)).limit(1);
  if (!row) throw notFound("Campagne introuvable.");

  const publicReadable = publicPartnerPromotionWindowIssue(row, new Date()) === null;
  if (publicReadable) {
    // Image d'une campagne publiée dans sa fenêtre : lecture publique.
  } else if (options?.publicOnly || !user) {
    assertPublicPartnerPromotionReadable(row, new Date());
  } else {
    await assertDvsManage(user);
  }

  const { readBinaryFile } = await import("../lib/file-storage");
  const buffer = await readBinaryFile(row.imageStorageKey);

  return {
    buffer,
    mimeType: row.imageMimeType,
    fileName: `partenaire-${row.id}.img`,
  };
}
