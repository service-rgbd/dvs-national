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

export const ListDrenaEstablishmentsParams = zod.object({
  id: zod.string().uuid(),
});

export const ListDrenaEstablishmentsResponse = zod.object({
  data: zod.array(
    zod.object({
      id: zod.string().uuid(),
      code: zod.string(),
      name: zod.string(),
      primaryAvailable: zod.boolean(),
      secondaryAvailable: zod.boolean(),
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
});

export const RegisterSchoolResponse = zod.object({
  message: zod.string(),
  matched: zod.boolean(),
  drenaName: zod.string(),
  establishmentName: zod.string(),
});

export const LinkSchoolRegistrationParams = zod.object({
  id: zod.string().uuid(),
});

export const LinkSchoolRegistrationBody = zod.object({
  establishmentId: zod.string().uuid(),
});

export const ListSchoolRegistrationsQueryParams = zod.object({
  page: zod.coerce.number().int().min(1).optional(),
  pageSize: zod.coerce.number().int().min(1).max(100).optional(),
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
    }),
  ),
  pagination: zod.object({
    page: zod.number().int(),
    pageSize: zod.number().int(),
    total: zod.number().int(),
    totalPages: zod.number().int(),
  }),
});
