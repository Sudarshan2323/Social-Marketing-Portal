import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../shared/errors.js';
import { parseGeoPair } from '../shared/geo.js';
import type { GeoCoordinates } from '../shared/types.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      deviceGeo?: GeoCoordinates;
    }
  }
}

export function extractDeviceGeo(req: Request): GeoCoordinates | null {
  const headerLat = req.headers['x-geo-lat'];
  const headerLng = req.headers['x-geo-lng'];
  const headerAcc = req.headers['x-geo-accuracy'];
  const fromHeaders = parseGeoPair(
    Array.isArray(headerLat) ? headerLat[0] : headerLat,
    Array.isArray(headerLng) ? headerLng[0] : headerLng,
    Array.isArray(headerAcc) ? headerAcc[0] : headerAcc,
  );
  if (fromHeaders) return fromHeaders;

  const fromQuery = parseGeoPair(req.query.lat, req.query.lng, req.query.accuracy);
  if (fromQuery) return fromQuery;

  const body = req.body as Record<string, unknown> | undefined;
  if (body && typeof body === 'object') {
    const nested = body.geoLocation as Record<string, unknown> | undefined;
    if (nested && typeof nested === 'object') {
      const fromNested = parseGeoPair(nested.lat, nested.lng, nested.accuracyMeters);
      if (fromNested) return fromNested;
    }
    const fromBody = parseGeoPair(body.lat, body.lng, body.accuracyMeters);
    if (fromBody) return fromBody;
  }

  return null;
}

export function requireDeviceGps(req: Request, _res: Response, next: NextFunction): void {
  const geo = extractDeviceGeo(req);
  if (!geo) {
    next(
      new BadRequestError(
        'Device GPS location (lat, lng) is required. Enable location access to continue.',
        undefined,
        'GPS_LOCATION_REQUIRED',
      ),
    );
    return;
  }
  req.deviceGeo = geo;
  next();
}
