import { drizzle } from 'drizzle-orm/d1';
import { auditLogs } from '../db/schema';

export interface AuditInput {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function recordAudit(d1: D1Database, input: AuditInput): Promise<void> {
  try {
    const db = drizzle(d1);
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'audit_write_failed',
        action: input.action,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
  }
}
