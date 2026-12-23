import { BadRequestError, NotFoundError } from '../../shared/errors.js';
import type { LocationEntity, LocationLevel, PreferredLocation } from '../../shared/types.js';
import { db, newId } from '../../store/memoryStore.js';

export function slugifyLocation(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function listLocations(filters: {
  level?: LocationLevel;
  parentId?: string;
  q?: string;
  includeInactive?: boolean;
}): LocationEntity[] {
  const query = filters.q?.trim().toLowerCase();
  return [...db.state.locations.values()]
    .filter((loc) => (filters.includeInactive ? true : loc.isActive))
    .filter((loc) => (filters.level ? loc.level === filters.level : true))
    .filter((loc) => (filters.parentId ? loc.parentId === filters.parentId : true))
    .filter((loc) => (query ? loc.name.toLowerCase().includes(query) : true))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getLocationTree() {
  const active = listLocations({});
  const country = active.find((l) => l.level === 'country') ?? null;
  const states = active.filter((l) => l.level === 'state');
  const districts = active.filter((l) => l.level === 'district');
  const talukas = active.filter((l) => l.level === 'taluka');
  const cities = active.filter((l) => l.level === 'city');
  return { country, states, districts, talukas, cities };
}

export function resolvePreferredLocation(input: {
  countryId?: string;
  stateId?: string | null;
  districtId?: string | null;
  talukaId?: string | null;
  cityId?: string | null;
}): PreferredLocation {
  const country =
    (input.countryId ? db.state.locations.get(input.countryId) : null) ??
    [...db.state.locations.values()].find((l) => l.level === 'country');

  if (!country) {
    return {
      countryId: 'loc_in',
      stateId: null,
      districtId: null,
      talukaId: null,
      cityId: null,
      label: 'All India',
    };
  }

  let state: LocationEntity | null = null;
  let district: LocationEntity | null = null;
  let taluka: LocationEntity | null = null;
  let city: LocationEntity | null = null;

  if (input.cityId) {
    const foundCity = db.state.locations.get(input.cityId);
    if (!foundCity || foundCity.level !== 'city' || !foundCity.isActive) {
      throw new BadRequestError('Invalid or inactive city location');
    }
    city = foundCity;
    taluka = foundCity.talukaId ? db.state.locations.get(foundCity.talukaId) ?? null : null;
    district = foundCity.districtId ? db.state.locations.get(foundCity.districtId) ?? null : null;
    state = foundCity.stateId ? db.state.locations.get(foundCity.stateId) ?? null : null;
  } else if (input.talukaId) {
    const foundTaluka = db.state.locations.get(input.talukaId);
    if (!foundTaluka || foundTaluka.level !== 'taluka' || !foundTaluka.isActive) {
      throw new BadRequestError('Invalid or inactive taluka location');
    }
    taluka = foundTaluka;
    district = foundTaluka.districtId ? db.state.locations.get(foundTaluka.districtId) ?? null : null;
    state = foundTaluka.stateId ? db.state.locations.get(foundTaluka.stateId) ?? null : null;
  } else if (input.districtId) {
    const foundDistrict = db.state.locations.get(input.districtId);
    if (!foundDistrict || foundDistrict.level !== 'district' || !foundDistrict.isActive) {
      throw new BadRequestError('Invalid or inactive district location');
    }
    district = foundDistrict;
    state = foundDistrict.stateId ? db.state.locations.get(foundDistrict.stateId) ?? null : null;
  } else if (input.stateId) {
    const foundState = db.state.locations.get(input.stateId);
    if (!foundState || foundState.level !== 'state' || !foundState.isActive) {
      throw new BadRequestError('Invalid or inactive state location');
    }
    state = foundState;
  }

  const labelParts = [city?.name, taluka?.name, district?.name, state?.name].filter(Boolean);
  return {
    countryId: country.id,
    stateId: state?.id ?? null,
    districtId: district?.id ?? null,
    talukaId: taluka?.id ?? null,
    cityId: city?.id ?? null,
    label: labelParts.length > 0 ? labelParts.join(', ') : country.name,
  };
}

export function createLocation(input: {
  name: string;
  level: LocationLevel;
  parentId: string | null;
}): LocationEntity {
  const name = input.name.trim();
  const slug = slugifyLocation(`${input.level}-${name}-${input.parentId ?? 'root'}`);

  let stateId: string | null = null;
  let districtId: string | null = null;
  let talukaId: string | null = null;

  if (input.level !== 'country') {
    if (!input.parentId) {
      throw new BadRequestError(`${input.level} must specify a parentId`);
    }
    const parent = db.state.locations.get(input.parentId);
    if (!parent) {
      throw new NotFoundError('Parent location not found');
    }
    if (input.level === 'state') {
      if (parent.level !== 'country') throw new BadRequestError('State parent must be a country');
    } else if (input.level === 'district') {
      if (parent.level !== 'state') throw new BadRequestError('District parent must be a state');
      stateId = parent.id;
    } else if (input.level === 'taluka') {
      if (parent.level !== 'district') throw new BadRequestError('Taluka parent must be a district');
      districtId = parent.id;
      stateId = parent.stateId;
    } else if (input.level === 'city') {
      if (parent.level !== 'taluka' && parent.level !== 'district') {
        throw new BadRequestError('City parent must be a taluka or district');
      }
      if (parent.level === 'taluka') {
        talukaId = parent.id;
        districtId = parent.districtId;
        stateId = parent.stateId;
      } else {
        districtId = parent.id;
        stateId = parent.stateId;
      }
    }
  }

  const now = new Date().toISOString();
  const entity: LocationEntity = {
    id: newId('loc'),
    name,
    slug,
    level: input.level,
    parentId: input.parentId,
    countryCode: 'IN',
    stateId,
    districtId,
    talukaId,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  db.state.locations.set(entity.id, entity);
  return entity;
}

export function deleteLocation(id: string): { deleted: boolean; id: string } {
  const existing = db.state.locations.get(id);
  if (!existing) {
    throw new NotFoundError('Location not found');
  }
  if (existing.level === 'country') {
    throw new BadRequestError('Cannot delete root country node');
  }
  const hasChildren = [...db.state.locations.values()].some((loc) => loc.parentId === id);
  if (hasChildren) {
    throw new BadRequestError(
      `Remove or reassign child locations under "${existing.name}" before deleting it`,
    );
  }
  db.state.locations.delete(id);
  return { deleted: true, id };
}

export function updateLocation(
  id: string,
  patch: { name?: string; isActive?: boolean },
): LocationEntity {
  const existing = db.state.locations.get(id);
  if (!existing) {
    throw new NotFoundError('Location not found');
  }
  const updated: LocationEntity = {
    ...existing,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
    updatedAt: new Date().toISOString(),
  };
  db.state.locations.set(id, updated);
  return updated;
}

/**
 * Checks whether a campaign's target scope & location IDs match a requested filter
 * (stateId / districtId / cityId) using normalized hierarchy expansion.
 */
export function matchesLocationFilter(
  targetScope: 'all_india' | 'states' | 'districts' | 'cities',
  targetLocationIds: string[],
  filter: { stateId?: string; districtId?: string; cityId?: string },
): boolean {
  if (!filter.stateId && !filter.districtId && !filter.cityId) {
    return true;
  }
  if (targetScope === 'all_india') {
    return true;
  }

  const targetSet = new Set(targetLocationIds);

  if (filter.cityId) {
    const city = db.state.locations.get(filter.cityId);
    if (!city) return false;
    if (targetScope === 'cities') return targetSet.has(city.id);
    if (targetScope === 'districts') return city.districtId ? targetSet.has(city.districtId) : false;
    if (targetScope === 'states') return city.stateId ? targetSet.has(city.stateId) : false;
  }

  if (filter.districtId) {
    const district = db.state.locations.get(filter.districtId);
    if (!district) return false;
    if (targetScope === 'districts') return targetSet.has(district.id);
    if (targetScope === 'states') return district.stateId ? targetSet.has(district.stateId) : false;
    if (targetScope === 'cities') {
      for (const locId of targetLocationIds) {
        const loc = db.state.locations.get(locId);
        if (loc?.districtId === district.id) return true;
      }
      return false;
    }
  }

  if (filter.stateId) {
    if (targetScope === 'states') return targetSet.has(filter.stateId);
    for (const locId of targetLocationIds) {
      const loc = db.state.locations.get(locId);
      if (loc?.stateId === filter.stateId) return true;
    }
    return false;
  }

  return false;
}
