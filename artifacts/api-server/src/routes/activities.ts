import { Router, type IRouter } from "express";
import {
  CreateActivityBody,
  CreateActivityResponse,
  GetActivityByIdParams,
  GetActivityByIdResponse,
  GetMediaPublicationByIdResponse,
  ListActivitiesQueryParams,
  ListActivitiesResponse,
  ListPublicActivitiesQueryParams,
  ReportMediaPublicationIncidentBody,
} from "@workspace/api-zod";

import { requireAuth, requireRole } from "../middleware/auth";
import { z } from "zod";
import { getActivityPublicationStatus, setActivityPublication } from "../repositories/activity-publications";
import { serializeActivity, serializeMediaPublicationDetail } from "../lib/serializers";
import {
  createActivity,
  getActivityById,
  listActivities,
  listPublicActivities,
  submitActivity,
} from "../repositories/activities";
import { reportActivityIncident } from "../repositories/media-publications";

const router: IRouter = Router();

router.get("/activities/public", async (req, res, next) => {
  try {
    const query = ListPublicActivitiesQueryParams.parse(req.query);
    const result = await listPublicActivities({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      type: query.activityType,
      establishmentId: query.establishmentId,
    });

    const payload = ListActivitiesResponse.parse({
      data: result.data.map(serializeActivity),
      pagination: result.pagination,
    });

    res.set("Cache-Control", "no-store");
    res.json({ ...payload, publicationPolicy: "explicit-v1" });
  } catch (error) {
    next(error);
  }
});

router.get("/activities/:id/publication", requireAuth, requireRole("dvs_director", "dvs_staff"), async (req,res,next) => {
  try {
    const { id } = GetActivityByIdParams.parse(req.params);
    res.set("Cache-Control", "no-store");
    res.json(await getActivityPublicationStatus(req.authUser!,id));
  } catch(error) { next(error); }
});

router.patch("/activities/:id/publication", requireAuth, requireRole("dvs_director", "dvs_staff"), async (req,res,next) => {
  try {
    const { id } = GetActivityByIdParams.parse(req.params);
    const { published } = z.object({published:z.boolean()}).strict().parse(req.body);
    res.set("Cache-Control", "no-store");
    res.json(await setActivityPublication(req.authUser!,id,published));
  } catch(error) { next(error); }
});

router.get("/activities", requireAuth, async (req, res, next) => {
  try {
    const query = ListActivitiesQueryParams.parse(req.query);
    const result = await listActivities(req.authUser!, {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      month: query.month,
    });

    const payload = ListActivitiesResponse.parse({
      data: result.data.map(serializeActivity),
      pagination: result.pagination,
    });

    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/activities", requireAuth, async (req, res, next) => {
  try {
    const body = CreateActivityBody.parse(req.body);
    const activity = await createActivity(req.authUser!, {
      establishmentId: body.establishmentId,
      type: body.type,
      rubrics: body.rubrics,
      title: body.title,
      description: body.description,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
      location: body.location,
    });

    const payload = CreateActivityResponse.parse(serializeActivity(activity));
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
});

router.get("/activities/:id", requireAuth, async (req, res, next) => {
  try {
    const params = GetActivityByIdParams.parse(req.params);
    const activity = await getActivityById(req.authUser!, params.id);
    const payload = GetActivityByIdResponse.parse(serializeActivity(activity));
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/activities/:id/submit", requireAuth, async (req, res, next) => {
  try {
    const params = GetActivityByIdParams.parse(req.params);
    const activity = await submitActivity(req.authUser!, params.id);
    res.json(GetActivityByIdResponse.parse(serializeActivity(activity)));
  } catch (error) {
    next(error);
  }
});

router.post("/activities/:id/incident", requireAuth, async (req, res, next) => {
  try {
    const params = GetActivityByIdParams.parse(req.params);
    const body = ReportMediaPublicationIncidentBody.parse(req.body);
    const publication = await reportActivityIncident(req.authUser!, params.id, body.description);
    res.status(201).json(GetMediaPublicationByIdResponse.parse(serializeMediaPublicationDetail(publication)));
  } catch (error) {
    next(error);
  }
});

export default router;
