import { Router, type IRouter } from "express";
import {
  CreateAdminUserBody,
  CreateAdminUserResponse,
  ListAdminUsersQueryParams,
  ListAdminUsersResponse,
  ListSchoolRegistrationsQueryParams,
  ListSchoolRegistrationsResponse,
  SetStaffRegistrationReviewBody,
  SetStaffRegistrationReviewParams,
  SetStaffRegistrationReviewResponse,
  UpdateAdminUserBody,
  UpdateAdminUserParams,
  UpdateAdminUserResponse,
} from "@workspace/api-zod";

import { requireAuth, requireRole } from "../middleware/auth";
import {
  createAdminUser,
  getAdminUserById,
  listAdminDirectory,
  listAdminUsers,
  listStaffAudit,
  updateAdminUser,
} from "../repositories/admin-users";
import { listAdminDecisions } from "../repositories/admin-decisions";
import {
  actorCanReviewSchoolRegistrations,
  listSchoolRegistrations,
  setStaffRegistrationReview,
} from "../repositories/school-registrations";
import { registrationListScope } from "../lib/scope-policy";
import { getUserScope } from "../repositories/user-scope";

const router: IRouter = Router();

function serializeAdminUser(user: Awaited<ReturnType<typeof getAdminUserById>>) {
  if (!user) throw new Error("Utilisateur admin introuvable.");
  return {
    ...user,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

router.get(
  "/app/admin/decisions",
  requireAuth,
  requireRole("dvs_director", "dvs_staff"),
  async (req, res, next) => {
    try {
      res.json(await listAdminDecisions());
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/app/admin/directory",
  requireAuth,
  requireRole("dvs_director", "dvs_staff"),
  async (req, res, next) => {
    try {
      const directory = await listAdminDirectory(req.authUser!);
      res.json(directory);
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/app/admin/school-registrations",
  requireAuth,
  requireRole("dvs_director", "dvs_staff", "drena_manager"),
  async (req, res, next) => {
    try {
      const query = ListSchoolRegistrationsQueryParams.parse(req.query);
      const scope = await getUserScope(req.authUser!);
      const registrationScope = registrationListScope(scope);
      if (registrationScope.mode === "deny") {
        res.json(
          ListSchoolRegistrationsResponse.parse({
            data: [],
            pagination: {
              page: query.page ?? 1,
              pageSize: query.pageSize ?? 50,
              total: 0,
              totalPages: 0,
            },
            canReview: false,
          }),
        );
        return;
      }
      const result = await listSchoolRegistrations({
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 50,
        drenaId: registrationScope.mode === "drena" ? registrationScope.drenaId : undefined,
        nationalUnfiltered: registrationScope.mode === "all",
        registrationId:query.registrationId,
      });
      const canReview = await actorCanReviewSchoolRegistrations(req.authUser!);
      res.json(
        ListSchoolRegistrationsResponse.parse({
          data: result.data.map((item) => ({
            ...item,
            createdAt: item.createdAt.toISOString(),
            emailVerifiedAt:item.emailVerifiedAt?.toISOString()??null,
            expiresAt:item.expiresAt?.toISOString()??null,
          })),
          pagination: result.pagination,
          canReview,
        }),
      );
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/app/admin/users",
  requireAuth,
  requireRole("dvs_director", "dvs_staff"),
  async (req, res, next) => {
    try {
      const query = ListAdminUsersQueryParams.parse(req.query);
      const result = await listAdminUsers(req.authUser!, {
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
        search: query.search,
      });

      const payload = ListAdminUsersResponse.parse({
        data: result.data.map(serializeAdminUser),
        pagination: result.pagination,
      });
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/app/admin/users",
  requireAuth,
  requireRole("dvs_director", "dvs_staff"),
  async (req, res, next) => {
    try {
      const body = CreateAdminUserBody.parse(req.body);
      const user = await createAdminUser(req.authUser!, body);
      const payload = CreateAdminUserResponse.parse(serializeAdminUser(user));
      res.status(201).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/app/admin/staff/audit",
  requireAuth,
  requireRole("dvs_director"),
  async (req,res,next)=>{
    try {res.setHeader("Cache-Control","private, no-store");res.json(await listStaffAudit(req.authUser!));}
    catch(error){next(error);}
  },
);

router.patch(
  "/app/admin/staff/:id/school-registration-review",
  requireAuth,
  requireRole("dvs_director"),
  async (req, res, next) => {
    try {
      const params = SetStaffRegistrationReviewParams.parse(req.params);
      const body = SetStaffRegistrationReviewBody.parse(req.body);
      const result = await setStaffRegistrationReview(req.authUser!, params.id, body.authorized);
      res.json(SetStaffRegistrationReviewResponse.parse(result));
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  "/app/admin/users/:id",
  requireAuth,
  requireRole("dvs_director", "dvs_staff"),
  async (req, res, next) => {
    try {
      const params = UpdateAdminUserParams.parse(req.params);
      const body = UpdateAdminUserBody.parse(req.body);
      const user = await updateAdminUser(req.authUser!, params.id, body);
      const payload = UpdateAdminUserResponse.parse(serializeAdminUser(user));
      res.json(payload);
    } catch (error) {
      next(error);
    }
  },
);

export default router;
