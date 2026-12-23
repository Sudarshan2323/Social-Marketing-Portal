import { NotFoundError } from '../../shared/errors.js';
import type { ReportEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';
import { recordAdminAuditLog } from '../admin/audit.service.js';

export function createContentReport(input: {
  reporterUserId: string;
  targetType: ReportEntity['targetType'];
  targetId: string;
  reason: ReportEntity['reason'];
  details: string;
}): ReportEntity {
  const now = new Date().toISOString();
  const report: ReportEntity = {
    id: newId('rep'),
    reporterUserId: input.reporterUserId,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    details: input.details.trim(),
    status: 'open',
    resolutionNote: null,
    reviewedByAdminId: null,
    createdAt: now,
    updatedAt: now,
  };
  db.state.reports.set(report.id, report);
  return report;
}

export function listReports(status?: ReportEntity['status']): ReportEntity[] {
  return [...db.state.reports.values()]
    .filter((r) => (status ? r.status === status : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function resolveReport(input: {
  reportId: string;
  adminUserId: string;
  status: 'under_review' | 'resolved_action_taken' | 'dismissed';
  resolutionNote: string;
}): ReportEntity {
  const existing = db.state.reports.get(input.reportId);
  if (!existing) {
    throw new NotFoundError('Report not found');
  }
  const updated: ReportEntity = {
    ...existing,
    status: input.status,
    resolutionNote: input.resolutionNote.trim(),
    reviewedByAdminId: input.adminUserId,
    updatedAt: new Date().toISOString(),
  };
  db.state.reports.set(existing.id, updated);

  recordAdminAuditLog({
    actorUserId: input.adminUserId,
    action: `REPORT_${input.status.toUpperCase()}`,
    targetType: 'report',
    targetId: existing.id,
    reason: input.resolutionNote,
    beforeState: { status: existing.status },
    afterState: { status: input.status },
  });

  return updated;
}
