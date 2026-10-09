import type { VerifiableEntityType } from '@xcel/shared';

/**
 * The admin page where a verified record is edited: the university, or the
 * programme or scholarship an admission/scholarship cycle belongs to.
 */
export function verifiablePath(type: VerifiableEntityType, ownerId: string): string {
  switch (type) {
    case 'university':
      return `/admin/universities/${ownerId}`;
    case 'programme_admission_cycle':
      return `/admin/programmes/${ownerId}`;
    case 'scholarship_cycle':
      return `/admin/scholarships/${ownerId}`;
  }
}

/** The admin page for an audit log entry's record, when there is one. */
export function auditEntityPath(entityType: string, entityId: string | null): string | null {
  if (!entityId) return null;
  const pages: Record<string, string> = {
    university: '/admin/universities',
    programme: '/admin/programmes',
    admission_cycle: '/admin/cycles',
    programme_admission_cycle: '/admin/cycles',
    scholarship: '/admin/scholarships',
    mentor: '/admin/mentors',
    source: '/admin/sources',
  };
  if (pages[entityType]) return `${pages[entityType]}/${entityId}`;
  if (entityType === 'subject' || entityType === 'grade') return '/admin/subjects-grades';
  if (entityType === 'report') return '/admin/reports?status=all';
  if (entityType === 'settings') return '/admin/settings';
  return null;
}
