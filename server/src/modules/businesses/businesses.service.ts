import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type { BusinessCategoryEntity, BusinessEntity, BusinessBrandAsset, GeoCoordinates } from '../../shared/types.js';
import { resolveFallbackCoordsForLocationIds } from '../../shared/geo.js';
import { db, newId } from '../../store/memoryStore.js';
import { resolvePreferredLocation } from '../locations/locations.service.js';
import { getStorageAdapter } from '../storage/storage.service.js';

export function listBusinessCategories(includeInactive = false): BusinessCategoryEntity[] {
  return [...db.state.businessCategories.values()]
    .filter((c) => (includeInactive ? true : c.isActive))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createBusinessCategory(input: { name: string; description: string }): BusinessCategoryEntity {
  const slug = input.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
  const existing = [...db.state.businessCategories.values()].find((c) => c.slug === slug);
  if (existing) {
    throw new ConflictError('Business category already exists');
  }
  const cat: BusinessCategoryEntity = {
    id: newId('cat'),
    name: input.name.trim(),
    slug,
    description: input.description.trim(),
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  db.state.businessCategories.set(cat.id, cat);
  return cat;
}

export function getBusinessByOwnerId(ownerUserId: string): BusinessEntity | null {
  return [...db.state.businesses.values()].find((b) => b.ownerUserId === ownerUserId) ?? null;
}

export function getBusinessById(businessId: string): BusinessEntity {
  const business = db.state.businesses.get(businessId);
  if (!business) {
    throw new NotFoundError('Business profile not found');
  }
  return business;
}

export function assertBusinessOwnership(businessId: string, actorUserId: string, actorRole: string): BusinessEntity {
  const business = getBusinessById(businessId);
  if (actorRole !== 'admin' && business.ownerUserId !== actorUserId) {
    throw new ForbiddenError('You cannot access or modify another business profile');
  }
  return business;
}

export function createOrUpdateBusinessProfile(
  ownerUserId: string,
  input: {
    name: string;
    categoryId: string;
    description?: string;
    logoUrl?: string | null;
    contactEmail: string;
    contactPhone: string;
    websiteUrl?: string;
    addressLine: string;
    location?: {
      countryId?: string;
      stateId?: string | null;
      districtId?: string | null;
      cityId?: string | null;
    };
    geoCoordinates?: GeoCoordinates | null;
    serviceLocationIds?: string[];
  },
): BusinessEntity {
  const category = db.state.businessCategories.get(input.categoryId);
  if (!category || !category.isActive) {
    throw new NotFoundError('Selected business category is not available');
  }

  const resolvedLocation = resolvePreferredLocation(input.location ?? {});
  const fallbackCoords = resolveFallbackCoordsForLocationIds(
    [resolvedLocation.cityId, resolvedLocation.districtId, resolvedLocation.stateId].filter(
      (x): x is string => Boolean(x),
    ),
  );
  const geoCoordinates = input.geoCoordinates ?? fallbackCoords;
  const now = new Date().toISOString();
  const existing = getBusinessByOwnerId(ownerUserId);

  if (existing) {
    const updated: BusinessEntity = {
      ...existing,
      name: input.name.trim(),
      categoryId: category.id,
      categoryName: category.name,
      description: (input.description ?? existing.description).trim(),
      logoUrl: input.logoUrl !== undefined ? input.logoUrl : existing.logoUrl,
      contactEmail: input.contactEmail.trim().toLowerCase(),
      contactPhone: input.contactPhone.trim(),
      websiteUrl: (input.websiteUrl ?? existing.websiteUrl).trim(),
      addressLine: input.addressLine.trim(),
      location: resolvedLocation,
      geoCoordinates: input.geoCoordinates !== undefined ? input.geoCoordinates : existing.geoCoordinates ?? fallbackCoords,
      serviceLocationIds: input.serviceLocationIds ?? existing.serviceLocationIds,
      updatedAt: now,
    };
    db.state.businesses.set(existing.id, updated);
    return updated;
  }

  const created: BusinessEntity = {
    id: newId('biz'),
    ownerUserId,
    name: input.name.trim(),
    categoryId: category.id,
    categoryName: category.name,
    description: (input.description ?? '').trim(),
    logoUrl: input.logoUrl ?? null,
    contactEmail: input.contactEmail.trim().toLowerCase(),
    contactPhone: input.contactPhone.trim(),
    websiteUrl: (input.websiteUrl ?? '').trim(),
    addressLine: input.addressLine.trim(),
    location: resolvedLocation,
    geoCoordinates,
    serviceLocationIds: input.serviceLocationIds ?? [],
    brandAssets: [],
    verificationStatus: 'pending',
    tokenBalance: 0,
    walletBalancePaise: 0,
    activeSubscriptionId: null,
    createdAt: now,
    updatedAt: now,
  };
  db.state.businesses.set(created.id, created);
  return created;
}

export async function addBrandAssetUpload(
  businessId: string,
  ownerUserId: string,
  actorRole: string,
  file: Express.Multer.File,
  kind: 'logo' | 'product' | 'banner',
  assetName?: string,
): Promise<{ business: BusinessEntity; asset: BusinessBrandAsset }> {
  const business = assertBusinessOwnership(businessId, ownerUserId, actorRole);
  const storage = getStorageAdapter();
  const saved = await storage.saveBuffer(file.buffer, file.mimetype, `businesses/${business.id}`);

  const asset: BusinessBrandAsset = {
    id: newId('basset'),
    name: (assetName || file.originalname || `${kind}-asset`).slice(0, 80),
    url: saved.url,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    kind,
    createdAt: new Date().toISOString(),
  };

  const updated: BusinessEntity = {
    ...business,
    brandAssets: [asset, ...business.brandAssets],
    ...(kind === 'logo' ? { logoUrl: saved.url } : {}),
    updatedAt: new Date().toISOString(),
  };
  db.state.businesses.set(business.id, updated);
  return { business: updated, asset };
}
