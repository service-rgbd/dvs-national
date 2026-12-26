import { Router, type IRouter } from "express";
import { z, ZodError } from "zod";
import {
  ListNotificationsQueryParams,
  ListNotificationsResponse,
  MarkNotificationReadParams,
  MarkNotificationReadResponse,
} from "@workspace/api-zod";

import { ApiError, notFound, unauthorized, serviceUnavailable } from "../lib/errors";
import { publicPushSettings,savePushSubscription,removePushSubscription,hasPushSubscription } from "../repositories/push-notifications";
import { serializeNotification } from "../lib/serializers";
import { requireAuth } from "../middleware/auth";
import { listNotifications, markNotificationRead } from "../repositories/notifications";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req, res, next) => {
  try {
    const query = ListNotificationsQueryParams.parse(req.query);
    const rows = await listNotifications(req.authUser!.id, query.unreadOnly ?? false);
    const payload = ListNotificationsResponse.parse({
      data: rows.map(serializeNotification),
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/notifications/:id/read", requireAuth, async (req, res, next) => {
  try {
    const params = MarkNotificationReadParams.parse(req.params);
    const updated = await markNotificationRead(req.authUser!.id, params.id);
    if (!updated) throw notFound("Notification introuvable.");
    const payload = MarkNotificationReadResponse.parse(serializeNotification(updated));
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

const endpointBody=z.object({endpoint:z.string().url().max(2048)});
const subscriptionBody=endpointBody.extend({keys:z.object({p256dh:z.string().regex(/^[A-Za-z0-9_-]{87}$/),auth:z.string().regex(/^[A-Za-z0-9_-]{22}$/)})});
router.get("/notifications/push/config",requireAuth,(_req,res)=>{res.setHeader("Cache-Control","no-store");res.json(publicPushSettings());});
router.post("/notifications/push/status",requireAuth,async(req,res,next)=>{try{if(!req.sessionId)throw unauthorized();const {endpoint}=endpointBody.parse(req.body);res.setHeader("Cache-Control","no-store");res.json({active:await hasPushSubscription(req.authUser!.id,req.sessionId,endpoint)});}catch(error){next(error instanceof ApiError||error instanceof ZodError?error:serviceUnavailable("Service de notifications indisponible."));}});
router.post("/notifications/push/subscribe",requireAuth,async(req,res,next)=>{try{if(!req.sessionId)throw unauthorized();await savePushSubscription(req.authUser!.id,req.sessionId,subscriptionBody.parse(req.body));res.status(204).send();}catch(error){next(error instanceof ApiError||error instanceof ZodError?error:serviceUnavailable("Service de notifications indisponible."));}});
router.post("/notifications/push/unsubscribe",requireAuth,async(req,res,next)=>{try{if(!req.sessionId)throw unauthorized();const {endpoint}=endpointBody.parse(req.body);await removePushSubscription(req.authUser!.id,req.sessionId,endpoint);res.status(204).send();}catch(error){next(error instanceof ApiError||error instanceof ZodError?error:serviceUnavailable("Service de notifications indisponible."));}});

export default router;
