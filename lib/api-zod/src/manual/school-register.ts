import * as zod from "zod";

export const ListPublicDrenaResponse = zod.object({
  data: zod.array(
    zod.object({
      id: zod.string().uuid(),
      code: zod.string(),
      name: zod.string(),
      regionId: zod.string().uuid(),
      regionName: zod.string(),
      establishmentsActive: zod.number().int(),
    }),
  ),
});

export const RegisterSchoolBody = zod.object({
  fullName: zod.string().trim().min(2).max(255),
  email: zod.string().trim().email().max(255),
  password: zod.string().min(12).max(128),
  establishmentName: zod.string().trim().min(3).max(500),
  drenaId: zod.string().uuid(),
  cycle: zod.enum(["primaire", "secondaire"]),
  verificationCode: zod.string().regex(/^\d{6}$/),
});

export const SchoolEmailCodeBody = zod.object({email:zod.string().trim().email().max(255)});
export const SchoolEmailCodeResponse = zod.object({expiresInSeconds:zod.number().int(),resendAfterSeconds:zod.number().int()});

export const RegisterSchoolResponse = zod.object({
  message: zod.string(),
  matched: zod.boolean(),
  drenaName: zod.string(),
  establishmentName: zod.string(),
});

export const ListSchoolRegistrationsQueryParams = zod.object({
  page: zod.coerce.number().int().min(1).optional(),
  pageSize: zod.coerce.number().int().min(1).max(100).optional(),
  registrationId:zod.string().uuid().optional(),
});

export const ListSchoolRegistrationsResponse = zod.object({
  data: zod.array(
    zod.object({
      id: zod.string().uuid(),
      userId: zod.string().uuid(),
      email: zod.string(),
      fullName: zod.string(),
      establishmentName: zod.string(),
      matchedEstablishmentName: zod.string().nullable(),
      establishmentId: zod.string().uuid().nullable(),
      drenaId: zod.string().uuid(),
      drenaName: zod.string(),
      cycle: zod.string(),
      status: zod.string(),
      userStatus: zod.string(),
      createdAt: zod.string(),
      emailVerifiedAt: zod.string().nullable(),
      expiresAt: zod.string().nullable(),
    }),
  ),
  pagination: zod.object({
    page: zod.number().int(),
    pageSize: zod.number().int(),
    total: zod.number().int(),
    totalPages: zod.number().int(),
  }),
  canReview: zod.boolean(),
});

export const SetStaffRegistrationReviewParams = zod.object({
  id: zod.string().uuid(),
});

export const SetStaffRegistrationReviewBody = zod.object({
  authorized: zod.boolean(),
});

export const SetStaffRegistrationReviewResponse = zod.object({
  id: zod.string().uuid(),
  canReviewSchoolRegistrations: zod.boolean(),
});
