import { auditLogs, db } from "@workspace/db";

const BLOCKED_AUDIT_KEYS = /pass(word)?|token|secret|hash|cookie|authorization|session/i;

type AuditWriter = {
  insert: typeof db.insert;
};

function sanitizeAuditValue(value: unknown): unknown {
  if (typeof value === "string" && value.length > 500) {
    return `${value.slice(0, 500)}…`;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item));
  }
  if (value && typeof value === "object") {
    return sanitizeAuditValues(value as Record<string, unknown>);
  }
  return value;
}

function sanitizeAuditValues(
  values: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!values) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (BLOCKED_AUDIT_KEYS.test(key)) continue;
    clean[key] = sanitizeAuditValue(value);
  }
  return clean;
}

export async function writeAuditLog(
  input: {
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    previousValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
  writer: AuditWriter = db,
): Promise<void> {
  await writer.insert(auditLogs).values({
    userId: input.userId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    previousValues: sanitizeAuditValues(input.previousValues),
    newValues: sanitizeAuditValues(input.newValues),
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  });
}
