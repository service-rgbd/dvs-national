export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFound(message = "Ressource introuvable"): ApiError {
  return new ApiError(404, "NOT_FOUND", message);
}

export function badRequest(message: string, code = "VALIDATION_ERROR"): ApiError {
  return new ApiError(400, code, message);
}

export function unauthorized(message = "Authentification requise."): ApiError {
  return new ApiError(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "Accès refusé."): ApiError {
  return new ApiError(403, "FORBIDDEN", message);
}

export function conflict(
  message = "Le dossier a été modifié. Rechargez puis réessayez.",
): ApiError {
  return new ApiError(409, "CONFLICT", message);
}

export function serviceUnavailable(
  message = "Le service met du temps à répondre. Réessayez dans quelques secondes.",
): ApiError {
  return new ApiError(503, "DATABASE_UNAVAILABLE", message);
}

export function storageNotConfigured(
  message = "Stockage des fichiers non configuré (variables R2 manquantes sur l’API).",
): ApiError {
  return new ApiError(503, "STORAGE_NOT_CONFIGURED", message);
}
