import * as zod from "zod";

const PartnerPromotionPlacement = zod.enum(["home_mid", "galerie_top"]);
const PartnerPromotionStatus = zod.enum(["draft", "published", "archived"]);

export const PartnerPromotionSummary = zod.object({
  id: zod.string().uuid(),
  partnerName: zod.string(),
  title: zod.string(),
  description: zod.string().nullable(),
  ctaLabel: zod.string(),
  ctaUrl: zod.string(),
  imageUrl: zod.string(),
  imageAlt: zod.string(),
  placement: PartnerPromotionPlacement,
  sortOrder: zod.number().int(),
  status: PartnerPromotionStatus,
  startsAt: zod.string().nullable(),
  endsAt: zod.string().nullable(),
  publishedAt: zod.string().nullable(),
  createdAt: zod.string(),
  updatedAt: zod.string(),
});

const PaginationMeta = zod.object({
  page: zod.number().int(),
  pageSize: zod.number().int(),
  total: zod.number().int(),
  totalPages: zod.number().int(),
});

export const ListPublicPartnerPromotionsQueryParams = zod.object({
  placement: PartnerPromotionPlacement,
  page: zod.coerce.number().int().min(1).optional(),
  pageSize: zod.coerce.number().int().min(1).max(100).optional(),
});

export const ListPublicPartnerPromotionsResponse = zod.object({
  data: zod.array(PartnerPromotionSummary),
  pagination: PaginationMeta,
});

export const ListPartnerPromotionsQueryParams = zod.object({
  page: zod.coerce.number().int().min(1).optional(),
  pageSize: zod.coerce.number().int().min(1).max(100).optional(),
  status: PartnerPromotionStatus.optional(),
  placement: PartnerPromotionPlacement.optional(),
});

export const ListPartnerPromotionsResponse = zod.object({
  data: zod.array(PartnerPromotionSummary),
  pagination: PaginationMeta,
});

export const CreatePartnerPromotionBody = zod.object({
  partnerName: zod.string(),
  title: zod.string(),
  description: zod.string().optional(),
  ctaLabel: zod.string(),
  ctaUrl: zod.string(),
  placement: PartnerPromotionPlacement,
  sortOrder: zod.number().int().optional(),
  startsAt: zod.coerce.date().optional(),
  endsAt: zod.coerce.date().optional(),
  imageAlt: zod.string(),
  fileName: zod.string(),
  mimeType: zod.string(),
  imageContentBase64: zod.string(),
});

export const CreatePartnerPromotionResponse = PartnerPromotionSummary;

export const GetPartnerPromotionByIdParams = zod.object({
  id: zod.string().uuid(),
});

export const GetPartnerPromotionByIdResponse = PartnerPromotionSummary;

export const PatchPartnerPromotionParams = zod.object({
  id: zod.string().uuid(),
});

export const PatchPartnerPromotionBody = zod.object({
  partnerName: zod.string().optional(),
  title: zod.string().optional(),
  description: zod.string().nullable().optional(),
  ctaLabel: zod.string().optional(),
  ctaUrl: zod.string().optional(),
  placement: PartnerPromotionPlacement.optional(),
  sortOrder: zod.number().int().optional(),
  startsAt: zod.coerce.date().nullable().optional(),
  endsAt: zod.coerce.date().nullable().optional(),
  imageAlt: zod.string().optional(),
  fileName: zod.string().optional(),
  mimeType: zod.string().optional(),
  imageContentBase64: zod.string().optional(),
});

export const PatchPartnerPromotionResponse = PartnerPromotionSummary;

export const TransitionPartnerPromotionParams = zod.object({
  id: zod.string().uuid(),
});

export const TransitionPartnerPromotionBody = zod.object({
  action: zod.enum(["publish", "archive"]),
});

export const TransitionPartnerPromotionResponse = PartnerPromotionSummary;

export const DownloadPartnerPromotionFileParams = zod.object({
  id: zod.string().uuid(),
});
