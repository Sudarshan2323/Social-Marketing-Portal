import { NotFoundError } from '../../shared/errors.js';
import type { OccasionEntity, TemplateEntity } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';

export function listOccasions(includeInactive = false): OccasionEntity[] {
  return [...db.state.occasions.values()]
    .filter((o) => (includeInactive ? true : o.isActive))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createOccasion(input: {
  name: string;
  category: OccasionEntity['category'];
  description: string;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
}): OccasionEntity {
  const now = new Date().toISOString();
  const occasion: OccasionEntity = {
    id: newId('occ'),
    name: input.name.trim(),
    slug: input.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'),
    category: input.category,
    description: input.description.trim(),
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
  db.state.occasions.set(occasion.id, occasion);
  return occasion;
}

export function updateOccasion(
  id: string,
  patch: Partial<Omit<OccasionEntity, 'id' | 'slug' | 'createdAt' | 'updatedAt'>>,
): OccasionEntity {
  const existing = db.state.occasions.get(id);
  if (!existing) {
    throw new NotFoundError('Occasion not found');
  }
  const updated: OccasionEntity = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  db.state.occasions.set(id, updated);
  return updated;
}

export function listTemplates(filters: {
  occasionId?: string;
  category?: string;
  includeInactive?: boolean;
}): TemplateEntity[] {
  return [...db.state.templates.values()]
    .filter((t) => (filters.includeInactive ? true : t.isActive))
    .filter((t) => (filters.occasionId ? t.occasionId === filters.occasionId : true))
    .filter((t) => (filters.category ? t.category.toLowerCase() === filters.category.toLowerCase() : true))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getTemplateById(id: string): TemplateEntity {
  const tpl = db.state.templates.get(id);
  if (!tpl) {
    throw new NotFoundError('Template not found');
  }
  return tpl;
}

export function createTemplate(
  input: Omit<TemplateEntity, 'id' | 'createdAt' | 'updatedAt'>,
): TemplateEntity {
  const now = new Date().toISOString();
  const template: TemplateEntity = {
    ...input,
    id: newId('tpl'),
    createdAt: now,
    updatedAt: now,
  };
  db.state.templates.set(template.id, template);
  return template;
}

export function updateTemplate(
  id: string,
  patch: Partial<Omit<TemplateEntity, 'id' | 'createdAt' | 'updatedAt'>>,
): TemplateEntity {
  const existing = db.state.templates.get(id);
  if (!existing) {
    throw new NotFoundError('Template not found');
  }
  const updated: TemplateEntity = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  db.state.templates.set(id, updated);
  return updated;
}
