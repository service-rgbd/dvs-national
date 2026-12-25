import { Router, type IRouter } from "express";
import {
  CreatePartnerPromotionBody,
  DownloadPartnerPromotionFileParams,
  GetPartnerPromotionByIdParams,
  GetPartnerPromotionByIdResponse,
  ListPartnerPromotionsQueryParams,
  ListPartnerPromotionsResponse,
  ListPublicPartnerPromotionsQueryParams,
  ListPublicPartnerPromotionsResponse,
  PatchPartnerPromotionBody,
  PatchPartnerPromotionParams,
  PatchPartnerPromotionResponse,
  TransitionPartnerPromotionBody,
  TransitionPartnerPromotionParams,
  TransitionPartnerPromotionResponse,
  CreatePartnerPromotionResponse,
} from "@workspace/api-zod";

import { contentDisposition } from "../lib/http-download";
import { loadAuthSession, requireAuth } from "../middleware/auth";
import {
  createPartnerPromotion,
  getPartnerPromotionById,
  getPartnerPromotionImagePayload,
  listPartnerPromotions,
  listPublicPartnerPromotions,
  transitionPartnerPromotion,
  updatePartnerPromotion,
  type PartnerPromotionPlacement,
  type PartnerPromotionStatus,
} from "../repositories/partner-promotions";

const router: IRouter = Router();

router.get("/partner-promotions/public", async (req, res, next) => {
  try {
    const query = ListPublicPartnerPromotionsQueryParams.parse(req.query);
    const result = await listPublicPartnerPromotions({
      placement: query.placement as PartnerPromotionPlacement,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 10,
    });
    const payload = ListPublicPartnerPromotionsResponse.parse({
      data: result.data,
      pagination: result.pagination,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.get("/partner-promotions/files/:id/download", loadAuthSession, async (req, res, next) => {
  try {
    const params = DownloadPartnerPromotionFileParams.parse(req.params);
    const payload = req.authUser
      ? await getPartnerPromotionImagePayload(req.authUser, params.id)
      : await getPartnerPromotionImagePayload(null, params.id, { publicOnly: true });

    res.setHeader("Content-Type", payload.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", contentDisposition(payload.fileName, "inline"));
    res.send(payload.buffer);
  } catch (error) {
    next(error);
  }
});

router.get("/partner-promotions", requireAuth, async (req, res, next) => {
  try {
    const query = ListPartnerPromotionsQueryParams.parse(req.query);
    const result = await listPartnerPromotions(req.authUser!, {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      status: query.status as PartnerPromotionStatus | undefined,
      placement: query.placement as PartnerPromotionPlacement | undefined,
    });
    const payload = ListPartnerPromotionsResponse.parse({
      data: result.data,
      pagination: result.pagination,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/partner-promotions", requireAuth, async (req, res, next) => {
  try {
    const body = CreatePartnerPromotionBody.parse(req.body);
    const created = await createPartnerPromotion(req.authUser!, {
      ...body,
      startsAt: body.startsAt?.toISOString(),
      endsAt: body.endsAt?.toISOString(),
    });
    const payload = CreatePartnerPromotionResponse.parse(created);
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
});

router.get("/partner-promotions/:id", requireAuth, async (req, res, next) => {
  try {
    const params = GetPartnerPromotionByIdParams.parse(req.params);
    const row = await getPartnerPromotionById(req.authUser!, params.id);
    const payload = GetPartnerPromotionByIdResponse.parse(row);
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.patch("/partner-promotions/:id", requireAuth, async (req, res, next) => {
  try {
    const params = PatchPartnerPromotionParams.parse(req.params);
    const body = PatchPartnerPromotionBody.parse(req.body);
    const updated = await updatePartnerPromotion(req.authUser!, params.id, body);
    const payload = PatchPartnerPromotionResponse.parse(updated);
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/partner-promotions/:id/transitions", requireAuth, async (req, res, next) => {
  try {
    const params = TransitionPartnerPromotionParams.parse(req.params);
    const body = TransitionPartnerPromotionBody.parse(req.body);
    const updated = await transitionPartnerPromotion(req.authUser!, params.id, body.action);
    const payload = TransitionPartnerPromotionResponse.parse(updated);
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

export default router;
