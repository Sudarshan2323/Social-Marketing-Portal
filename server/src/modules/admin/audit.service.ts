import type { AdminAuditLogEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';

export function recordAdminAuditLog(input: {
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
}): AdminAuditLogEntity {
  const actor = db.state.users.get(input.actorUserId);
  const entry: AdminAuditLogEntity = {
    id: newId('audit'),
    actorUserId: input.actorUserId,
    actorEmail: actor?.email ?? 'system',
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    beforeState: input.beforeState ?? null,
    afterState: input.afterState ?? null,
    createdAt: new Date().toISOString(),
  };
  db.state.adminAuditLogs.unshift(entry);
  return entry;
}
