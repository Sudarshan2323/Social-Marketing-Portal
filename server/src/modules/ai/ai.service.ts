import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import type {
  CreativeDimension,
  CreativeOutputType,
  GeneratedCreativeEntity,
  PosterIntent,
  PostEntity,
  TemplateEntity,
} from '../../shared/types.js';
import { buildPostSlug, db, newId } from '../../store/memoryStore.js';
import { assertBusinessOwnership, getBusinessByOwnerId } from '../businesses/businesses.service.js';
import { createNotification } from '../notifications/notifications.service.js';
import { getStorageAdapter, LOCAL_UPLOADS_DIR } from '../storage/storage.service.js';
import { requireActiveBusinessSubscription } from '../subscriptions/subscriptions.service.js';
import {
  confirmTokenReservation,
  getTokenBalanceForActor,
  releaseReservedTokens,
  reserveTokensAtomic,
} from '../tokens/tokens.service.js';
import {
  buildEventAutoBody,
  pickEditorialTheme,
  renderEventSceneSvg,
  type EditorialTheme,
} from './posterThemes.js';

const SCENES_DIR = path.resolve(LOCAL_UPLOADS_DIR, '../assets/scenes');
const sceneCache = new Map<string, string>();

async function loadSceneDataUri(sceneFileName: string): Promise<string | null> {
  const cached = sceneCache.get(sceneFileName);
  if (cached) return cached;
  try {
    const filePath = path.join(SCENES_DIR, sceneFileName);
    const bytes = await fs.readFile(filePath);
    const ext = path.extname(sceneFileName).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
    const uri = `data:${mime};base64,${bytes.toString('base64')}`;
    sceneCache.set(sceneFileName, uri);
    return uri;
  } catch {
    return null;
  }
}

async function resolveLogoDataUri(logoUrl?: string | null): Promise<string | null> {
  if (!logoUrl?.trim()) return null;
  const trimmed = logoUrl.trim();
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/uploads/')) {
    const rel = trimmed.replace(/^\/uploads\//, '').replace(/\\/g, '/');
    if (rel.includes('..')) return null;
    const diskPath = path.resolve(LOCAL_UPLOADS_DIR, rel);
    if (!diskPath.startsWith(LOCAL_UPLOADS_DIR)) return null;
    try {
      const bytes = await fs.readFile(diskPath);
      const ext = path.extname(diskPath).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/jpeg';
      return `data:${mime};base64,${bytes.toString('base64')}`;
    } catch {
      return null;
    }
  }
  return null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) break;
      }
      current = word.slice(0, maxCharsPerLine);
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function splitHeadlineLines(headline: string): string[] {
  const clean = headline.trim().toUpperCase();
  if (!clean) return ['WARM WISHES'];
  const words = clean.split(/\s+/);
  if (words.length === 1 || clean.length <= 13) {
    return [clean.slice(0, 20)];
  }
  if (words.length === 2) {
    return [(words[0] ?? '').slice(0, 18), (words[1] ?? '').slice(0, 18)];
  }
  const mid = Math.ceil(words.length / 2);
  const first = words.slice(0, mid).join(' ');
  const second = words.slice(mid).join(' ');
  return [first.slice(0, 20), second.slice(0, 20)];
}

function getDimensionsSize(dimensions: CreativeDimension): { width: number; height: number } {
  switch (dimensions) {
    case '4:5':
      return { width: 880, height: 1100 };
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 780, height: 1386 };
    case '1:1':
    default:
      return { width: 960, height: 960 };
  }
}

function resolveCityAndState(
  cityOrLabel?: string,
  stateId?: string | null,
  customLocationText?: string,
): { cityOnly: string; footerLocationUpper: string } {
  if (customLocationText?.trim()) {
    const cleanCustom = customLocationText.trim();
    const cityOnly = cleanCustom.split(',')[0]?.trim() || cleanCustom;
    return {
      cityOnly,
      footerLocationUpper: cleanCustom.toUpperCase(),
    };
  }

  const rawCity = (cityOrLabel || 'Pune City').replace(/\s*City\s*$/i, '').trim() || 'India';
  const stateName = stateId ? db.state.locations.get(stateId)?.name : 'Maharashtra';
  const stateUpper = stateName ? `, ${stateName.toUpperCase()}` : ', INDIA';
  const footerLocationUpper =
    rawCity.toLowerCase() === 'all india'
      ? 'INDIA • ALL REGIONS'
      : `${rawCity.toUpperCase()}${stateUpper}`;
  return { cityOnly: rawCity, footerLocationUpper };
}

function buildAutoOccasionCopy(input: {
  occasionName: string;
  intent: PosterIntent;
  senderName: string;
  cityOnly: string;
  recipientName?: string;
  headline?: string;
  description?: string;
  eyebrowText?: string;
  defaultEyebrow: string;
}): { headline: string; body: string; eyebrow: string; badge: string; hashtags: string[] } {
  const occ = input.occasionName.trim() || 'Special Occasion';
  const lower = occ.toLowerCase();
  const toPart = input.recipientName?.trim() ? ` ${input.recipientName.trim()}` : '';
  const tagClean = occ.replace(/[^a-zA-Z0-9]/g, '');
  const eyebrow = input.eyebrowText?.trim().toUpperCase() || input.defaultEyebrow;
  const autoBody = buildEventAutoBody(occ, input.intent, input.cityOnly, input.senderName);

  if (input.intent === 'thank_you') {
    const headline = input.headline?.trim() || `Thank You${toPart}`;
    return {
      headline,
      body: input.description?.trim() || autoBody,
      eyebrow,
      badge: `${occ.toUpperCase()} • THANK YOU`,
      hashtags: ['#ThankYou', `#${tagClean || 'Gratitude'}`, '#PracharSetu'],
    };
  }

  if (input.intent === 'celebration') {
    const defaultHeadline = lower.includes('christmas')
      ? 'Merry Christmas'
      : lower.includes('independence')
        ? 'Independence Day'
        : lower.includes('republic')
          ? 'Republic Day'
          : lower.includes('lakshmi') || lower.includes('laxmi')
            ? 'Lakshmi Poojan'
            : lower.includes('new year')
              ? 'Happy New Year'
              : `Celebrating ${occ}${toPart}`;
    return {
      headline: input.headline?.trim() || defaultHeadline,
      body: input.description?.trim() || autoBody,
      eyebrow,
      badge: `${occ.toUpperCase()} • CELEBRATION`,
      hashtags: [`#${tagClean || 'Celebration'}`, '#WarmWishes', '#PracharSetu'],
    };
  }

  if (input.intent === 'promotion') {
    return {
      headline: input.headline?.trim() || `${occ} Special`,
      body: input.description?.trim() || autoBody,
      eyebrow,
      badge: `${occ.toUpperCase()} • SPECIAL`,
      hashtags: [`#${tagClean || 'Festive'}`, '#LocalBusiness', '#PracharSetu'],
    };
  }

  const defaultWishHeadline = lower.includes('independence')
    ? 'Independence Day'
    : lower.includes('republic')
      ? 'Republic Day'
      : lower.includes('lakshmi') || lower.includes('laxmi')
        ? 'Lakshmi Poojan'
        : lower.includes('dhanteras')
          ? 'Shubh Dhanteras'
          : lower.includes('christmas')
            ? 'Merry Christmas'
            : lower.includes('diwali')
              ? 'Happy Diwali'
              : lower.includes('holi')
                ? 'Happy Holi'
                : lower.includes('eid')
                  ? 'Eid Mubarak'
                  : lower.includes('gudi') || lower.includes('padwa')
                    ? 'Gudi Padwa'
                    : lower.includes('new year')
                      ? 'Happy New Year'
                      : lower.includes('birthday')
                        ? `Happy Birthday${toPart}`
                        : lower.includes('anniversary')
                          ? 'Happy Anniversary'
                          : lower.includes('ganesh')
                            ? 'Ganpati Bappa Morya'
                            : `${occ} Wishes${toPart}`;

  return {
    headline: input.headline?.trim() || defaultWishHeadline,
    body: input.description?.trim() || autoBody,
    eyebrow,
    badge: `${occ.toUpperCase()} • GREETINGS`,
    hashtags: [`#${tagClean || 'Greetings'}`, '#WarmWishes', '#PracharSetu'],
  };
}

function renderEditorialPosterSvg(input: {
  dimensions: CreativeDimension;
  occasionName: string;
  intent: PosterIntent;
  senderName: string;
  headline: string;
  body: string;
  eyebrow: string;
  offerText?: string;
  footerLocationUpper: string;
  footerTagline: string;
  badgeText: string;
  sceneDataUri: string | null;
  logoDataUri: string | null;
  theme: EditorialTheme;
  isAnimatedVideo: boolean;
}): string {
  const { width, height } = getDimensionsSize(input.dimensions);
  const t = input.theme;
  const cx = Math.round(width / 2);
  const isWide = input.dimensions === '16:9';
  const isCompactMedallion = t.motif === 'lakshmi_poojan' || t.motif === 'ganesh_temple';

  // Responsive vertical rhythm synced cleanly to hero illustrations vs scenic plates
  const medallionY = Math.round(
    height * (isWide ? 0.125 : isCompactMedallion ? 0.088 : 0.115),
  );
  const medallionR = Math.round(
    Math.min(width, height) * (isWide ? 0.075 : isCompactMedallion ? 0.056 : 0.07),
  );
  const eyebrowY = Math.round(
    height * (isWide ? 0.36 : t.hasFocalHeroArt ? 0.545 : 0.505),
  );
  const yearY = eyebrowY + Math.round(height * 0.036);
  const headlineLines = splitHeadlineLines(input.headline);
  const headlineFontSize = Math.round(
    Math.min(width * (isWide ? 0.056 : headlineLines.length > 1 ? 0.078 : 0.084), height * 0.09),
  );
  const headlineStartY =
    yearY + Math.round(height * (isWide ? 0.08 : headlineLines.length > 1 ? 0.072 : 0.088));
  const headlineLineStep = Math.round(headlineFontSize * 1.05);
  const dividerY =
    headlineStartY + (headlineLines.length - 1) * headlineLineStep + Math.round(height * 0.03);
  const bodyStartY = dividerY + Math.round(height * (isWide ? 0.056 : 0.04));
  const bodyFontSize = Math.round(Math.min(width * (isWide ? 0.02 : 0.027), height * 0.024));
  const bodyLineStep = Math.round(bodyFontSize * 1.42);
  const maxCharsPerLine = isWide ? 62 : input.dimensions === '9:16' ? 42 : 48;
  const bodyLines = wrapLines(input.body, maxCharsPerLine, input.offerText ? 3 : 4);
  const ribbonHeight = Math.round(height * (isWide ? 0.125 : 0.092));
  const ribbonY = height - ribbonHeight;
  const year = String(new Date().getFullYear());

  const shimmerAnim = input.isAnimatedVideo
    ? `<animate attributeName="opacity" values="0.65;1;0.65" dur="2.8s" repeatCount="indefinite" />`
    : '';

  // Filigree outer 12-petal medallion
  const medallionPetals = Array.from({ length: 12 })
    .map((_, idx) => {
      const ang = idx * 30;
      const tipR = Math.round(medallionR * 1.24);
      return `<path d="M ${cx - Math.round(medallionR * 0.22)} ${medallionY - medallionR + 3} Q ${cx} ${medallionY - tipR} ${cx + Math.round(medallionR * 0.22)} ${medallionY - medallionR + 3}" fill="none" stroke="${escapeXml(t.medallionRing)}" stroke-width="2" transform="rotate(${ang} ${cx} ${medallionY})" />
      <circle cx="${cx}" cy="${medallionY - Math.round(medallionR * 1.14)}" r="2" fill="${escapeXml(t.medallionRing)}" transform="rotate(${ang + 15} ${cx} ${medallionY})" />`;
    })
    .join('\n  ');

  const logoBadgeWords = input.badgeText
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .slice(0, 2);

  const word1 = logoBadgeWords[0] ?? 'SHOP';
  const word2 = logoBadgeWords[1] ?? 'LOGO';

  const logoInner = input.logoDataUri
    ? `<defs>
        <clipPath id="logoClip">
          <circle cx="${cx}" cy="${medallionY}" r="${Math.round(medallionR * 0.8)}" />
        </clipPath>
      </defs>
      <circle cx="${cx}" cy="${medallionY}" r="${Math.round(medallionR * 0.82)}" fill="#FFFFFF" />
      <image href="${escapeXml(input.logoDataUri)}" x="${cx - Math.round(medallionR * 0.82)}" y="${medallionY - Math.round(medallionR * 0.82)}" width="${Math.round(medallionR * 1.64)}" height="${Math.round(medallionR * 1.64)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#logoClip)" />`
    : logoBadgeWords.length >= 2
      ? `<text x="${cx}" y="${medallionY - Math.round(medallionR * 0.08)}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(medallionR * 0.34)}" font-weight="700" fill="${escapeXml(t.medallionText)}" letter-spacing="1.2">${escapeXml(word1.slice(0, 8))}</text>
         <text x="${cx}" y="${medallionY + Math.round(medallionR * 0.32)}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(medallionR * 0.34)}" font-weight="700" fill="${escapeXml(t.medallionText)}" letter-spacing="1.2">${escapeXml(word2.slice(0, 8))}</text>`
      : `<text x="${cx}" y="${medallionY + Math.round(medallionR * 0.12)}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(medallionR * 0.38)}" font-weight="700" fill="${escapeXml(t.medallionText)}" letter-spacing="1.2">${escapeXml(word1.slice(0, 8))}</text>`;

  const starGlint = (x: number, y: number, r: number, color = '#FFFDF0') =>
    `<path d="M ${x} ${y - r} Q ${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y} Q ${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r} Q ${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y} Q ${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r} Z" fill="${color}" />`;

  const headlineFill =
    t.headlineMode === 'tricolor_navy'
      ? '#000080'
      : t.headlineMode === 'holi_magenta'
        ? 'url(#holiGrad)'
        : 'url(#goldFoil)';

  const glintColor =
    t.headlineMode === 'tricolor_navy'
      ? '#FF9933'
      : t.headlineMode === 'holi_magenta'
        ? '#EC4899'
        : '#FFFDF0';

  const backgroundLayer = input.sceneDataUri
    ? `<image href="${escapeXml(input.sceneDataUri)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" />`
    : renderEventSceneSvg(width, height, t, input.isAnimatedVideo);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${escapeXml(t.skyTop)}" />
      <stop offset="55%" stop-color="${escapeXml(t.skyMid)}" />
      <stop offset="100%" stop-color="${escapeXml(t.skyBottom)}" />
    </linearGradient>
    <radialGradient id="moonHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${escapeXml(t.accentGlow)}" stop-opacity="0.48" />
      <stop offset="100%" stop-color="${escapeXml(t.accentGlow)}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="textScrim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${t.useLightScrim ? '#FFFFFF' : '#071124'}" stop-opacity="0" />
      <stop offset="28%" stop-color="${t.useLightScrim ? '#FFFFFF' : '#071124'}" stop-opacity="${t.useLightScrim ? '0.78' : '0.54'}" />
      <stop offset="72%" stop-color="${t.useLightScrim ? '#FFFFFF' : '#071124'}" stop-opacity="${t.useLightScrim ? '0.84' : '0.72'}" />
      <stop offset="100%" stop-color="${t.useLightScrim ? '#FFFFFF' : '#071124'}" stop-opacity="${t.useLightScrim ? '0.18' : '0.32'}" />
    </linearGradient>
    <linearGradient id="goldFoil" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${escapeXml(t.goldLight)}" />
      <stop offset="48%" stop-color="#F6CE58" />
      <stop offset="82%" stop-color="${escapeXml(t.goldDeep)}" />
      <stop offset="100%" stop-color="#FDE896" />
    </linearGradient>
    <linearGradient id="holiGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#BE185D" />
      <stop offset="50%" stop-color="#9333EA" />
      <stop offset="100%" stop-color="#0F766E" />
    </linearGradient>
    <linearGradient id="crimsonRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${escapeXml(t.ribbonTop)}" />
      <stop offset="100%" stop-color="${escapeXml(t.ribbonBottom)}" />
    </linearGradient>
    <linearGradient id="crimsonCenterMask" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${escapeXml(t.ribbonTop)}" stop-opacity="0" />
      <stop offset="18%" stop-color="${escapeXml(t.ribbonTop)}" stop-opacity="0" />
      <stop offset="28%" stop-color="${escapeXml(t.ribbonTop)}" stop-opacity="0.96" />
      <stop offset="72%" stop-color="${escapeXml(t.ribbonBottom)}" stop-opacity="0.96" />
      <stop offset="82%" stop-color="${escapeXml(t.ribbonBottom)}" stop-opacity="0" />
      <stop offset="100%" stop-color="${escapeXml(t.ribbonBottom)}" stop-opacity="0" />
    </linearGradient>
  </defs>

  ${backgroundLayer}

  <!-- Subtle Lower-Center Contrast Scrim for Crisp Typography -->
  <rect x="0" y="${Math.round(height * (isWide ? 0.25 : t.hasFocalHeroArt ? 0.47 : 0.42))}" width="${width}" height="${Math.round(height * (isWide ? 0.63 : t.hasFocalHeroArt ? 0.44 : 0.49))}" fill="url(#textScrim)" />

  <!-- Top Ornate Logo Medallion -->
  <g>
    ${medallionPetals}
    <circle cx="${cx}" cy="${medallionY}" r="${medallionR}" fill="${escapeXml(t.medallionBg)}" stroke="${escapeXml(t.medallionRing)}" stroke-width="2.6" />
    <circle cx="${cx}" cy="${medallionY}" r="${Math.round(medallionR * 0.88)}" fill="none" stroke="${escapeXml(t.medallionRing)}" stroke-width="1" stroke-opacity="0.75" />
    ${logoInner}
  </g>

  <!-- Eyebrow + Year Flourishes -->
  <text x="${cx}" y="${eyebrowY}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(Math.min(width * 0.03, height * 0.027))}" font-weight="700" fill="${escapeXml(t.eyebrowColor)}" letter-spacing="2">
    ${escapeXml(input.eyebrow.slice(0, 34))}
  </text>

  <g>
    <path d="M ${cx - 104} ${yearY - 7} Q ${cx - 76} ${yearY - 15} ${cx - 48} ${yearY - 7}" fill="none" stroke="${escapeXml(t.dividerColor)}" stroke-width="1.6" />
    <path d="M ${cx + 48} ${yearY - 7} Q ${cx + 76} ${yearY - 15} ${cx + 104} ${yearY - 7}" fill="none" stroke="${escapeXml(t.dividerColor)}" stroke-width="1.6" />
    <text x="${cx}" y="${yearY}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(Math.min(width * 0.033, height * 0.03))}" font-weight="700" fill="${escapeXml(t.eyebrowColor)}" letter-spacing="2">
      ${escapeXml(year)}
    </text>
  </g>

  <!-- Theme-Styled Display Headline -->
  ${headlineLines
    .map((line, idx) => {
      const ly = headlineStartY + idx * headlineLineStep;
      return `
  <text x="${cx + 2}" y="${ly + 3}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${headlineFontSize}" font-weight="700" fill="${escapeXml(t.headlineShadow)}" fill-opacity="${t.headlineShadowOpacity}" letter-spacing="1.6">
    ${escapeXml(line)}
  </text>
  <text x="${cx}" y="${ly}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${headlineFontSize}" font-weight="700" fill="${headlineFill}" stroke="${escapeXml(t.headlineStroke)}" stroke-width="1.15" letter-spacing="1.6">
    ${escapeXml(line)}
  </text>`;
    })
    .join('\n  ')}

  <!-- Sparkle Glints framing Display Headline -->
  <g>
    ${shimmerAnim}
    ${starGlint(cx - Math.round(width * 0.38), headlineStartY - Math.round(headlineFontSize * 0.45), 9, glintColor)}
    ${starGlint(cx + Math.round(width * 0.38), headlineStartY - Math.round(headlineFontSize * 0.38), 9, glintColor)}
  </g>

  <!-- Ornamental Star Divider -->
  <line x1="${cx - Math.round(width * 0.15)}" y1="${dividerY}" x2="${cx - 14}" y2="${dividerY}" stroke="${escapeXml(t.dividerColor)}" stroke-width="1.8" stroke-opacity="0.88" />
  <line x1="${cx + 14}" y1="${dividerY}" x2="${cx + Math.round(width * 0.15)}" y2="${dividerY}" stroke="${escapeXml(t.dividerColor)}" stroke-width="1.8" stroke-opacity="0.88" />
  <circle cx="${cx - Math.round(width * 0.15) - 6}" cy="${dividerY}" r="2.2" fill="${escapeXml(t.dividerColor)}" />
  <circle cx="${cx + Math.round(width * 0.15) + 6}" cy="${dividerY}" r="2.2" fill="${escapeXml(t.dividerColor)}" />
  ${starGlint(cx, dividerY, 7, t.dividerColor)}

  <!-- Centered Heartfelt Message -->
  ${bodyLines
    .map(
      (line, idx) => `
  <text x="${cx}" y="${bodyStartY + idx * bodyLineStep}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${bodyFontSize}" font-weight="500" fill="${escapeXml(t.bodyColor)}" fill-opacity="0.96">
    ${escapeXml(line)}
  </text>`,
    )
    .join('\n  ')}

  ${
    input.offerText?.trim()
      ? `<rect x="${cx - Math.round(width * 0.24)}" y="${ribbonY - Math.round(height * 0.068)}" width="${Math.round(width * 0.48)}" height="${Math.round(height * 0.046)}" rx="999" fill="url(#goldFoil)" />
         <text x="${cx}" y="${ribbonY - Math.round(height * 0.038)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(width * 0.024)}" font-weight="700" fill="#1C1917">${escapeXml(input.offerText.trim().slice(0, 34))}</text>`
      : ''
  }

  <!-- Bottom Theme Location Ribbon Footer -->
  <rect x="0" y="${ribbonY}" width="${width}" height="${ribbonHeight}" fill="${input.sceneDataUri ? 'url(#crimsonCenterMask)' : 'url(#crimsonRibbon)'}" />
  ${
    input.sceneDataUri
      ? ''
      : t.ribbonTopStripe && t.ribbonMidStripe
        ? `<rect x="0" y="${ribbonY}" width="${width}" height="5" fill="${escapeXml(t.ribbonTopStripe)}" />
           <rect x="0" y="${ribbonY + 5}" width="${width}" height="4" fill="${escapeXml(t.ribbonMidStripe)}" />`
        : `<line x1="0" y1="${ribbonY}" x2="${width}" y2="${ribbonY}" stroke="${escapeXml(t.ribbonBorder)}" stroke-width="2.5" />
           <line x1="0" y1="${ribbonY + 5}" x2="${width}" y2="${ribbonY + 5}" stroke="${escapeXml(t.ribbonBorder)}" stroke-width="0.9" stroke-opacity="0.7" />`
  }

  <text x="${cx}" y="${ribbonY + Math.round(ribbonHeight * 0.47)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(Math.min(width * 0.032, ribbonHeight * 0.34))}" font-weight="700" fill="${escapeXml(t.footerTextColor)}" letter-spacing="1.6">
    ${escapeXml(input.footerLocationUpper.slice(0, 40))}
  </text>
  <g transform="translate(${cx - Math.min(Math.round(input.footerTagline.length * 5.2), Math.round(width * 0.29))}, ${ribbonY + Math.round(ribbonHeight * 0.65)}) scale(0.9)">
    <path d="M 8 0 C 3.6 0 0 3.6 0 8 C 0 14 8 22 8 22 C 8 22 16 14 16 8 C 16 3.6 12.4 0 8 0 Z M 8 11 C 6.3 11 5 9.7 5 8 C 5 6.3 6.3 5 8 5 C 9.7 5 11 6.3 11 8 C 11 9.7 9.7 11 8 11 Z" fill="${escapeXml(t.footerSubColor)}" />
  </g>
  <text x="${cx + 10}" y="${ribbonY + Math.round(ribbonHeight * 0.79)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.round(Math.min(width * 0.023, ribbonHeight * 0.24))}" font-weight="500" fill="${escapeXml(t.footerSubColor)}" fill-opacity="0.96">
    ${escapeXml(input.footerTagline.slice(0, 56))}
  </text>
</svg>`;
}

export function getAiCapabilities() {
  const settings = db.state.platformSettings;
  const hasLiveKey = Boolean(env.NANO_BANANA_API_KEY || env.GEMINI_API_KEY || env.OPENAI_API_KEY);
  return {
    imageProvider: 'nano_banana_3',
    imageMode: (hasLiveKey ? 'live' : 'mock') as 'live' | 'mock',
    textProvider: 'nano_banana_3',
    textMode: (hasLiveKey ? 'live' : 'mock') as 'live' | 'mock',
    videoProvider: 'nano_banana_3',
    videoAvailable: true,
    tokensPerRupee: settings.tokensPerRupee,
    tokenCosts: settings.tokenCosts,
    notice: hasLiveKey
      ? 'Nano Banana 3 live cloud image & video generation active.'
      : 'Nano Banana 3 Illustrated Studio active: renders festive illustrated scenes, golden bevelled display typography, shop logo medallion & city footer banner.',
  };
}

export interface GenerateCreativeInput {
  businessId?: string | null;
  templateId?: string | null;
  occasionId?: string | null;
  occasionName?: string;
  intent?: PosterIntent;
  category?: string;
  outputType: CreativeOutputType;
  dimensions: CreativeDimension;
  inputFields?: {
    senderName?: string;
    recipientName?: string;
    businessName?: string;
    headline?: string;
    offerText?: string;
    description?: string;
    contactInfo?: string;
    ctaText?: string;
    logoUrl?: string | null;
    productImageUrl?: string | null;
    primaryColor?: string;
    locationText?: string;
    eyebrowText?: string;
    taglineText?: string;
    badgeText?: string;
  };
  saveAsDraft?: boolean;
  simulateProviderFailure?: boolean;
}

async function tryNanoBanana3LiveImage(
  prompt: string,
  aspectRatio: CreativeDimension,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const apiKey = env.NANO_BANANA_API_KEY || env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio: aspectRatio === '4:5' ? '3:4' : aspectRatio },
          },
        }),
      },
    );
    if (!response.ok) return null;
    const json = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
      }>;
    };
    const inline = json.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
    if (!inline?.data) return null;
    return {
      buffer: Buffer.from(inline.data, 'base64'),
      mimeType: inline.mimeType || 'image/png',
    };
  } catch {
    return null;
  }
}

export async function generateCreative(
  actorUserId: string,
  actorRole: string,
  input: GenerateCreativeInput,
): Promise<{ creative: GeneratedCreativeEntity; tokenBalance: number }> {
  const user = db.state.users.get(actorUserId);
  if (!user) {
    throw new NotFoundError('User account not found');
  }

  const business = input.businessId
    ? assertBusinessOwnership(input.businessId, actorUserId, actorRole)
    : getBusinessByOwnerId(actorUserId);

  const { businessId: targetBusinessId } = requireActiveBusinessSubscription(
    actorUserId,
    business?.id ?? null,
  );

  const template: TemplateEntity | null = input.templateId
    ? db.state.templates.get(input.templateId) ?? null
    : null;
  const occasion = input.occasionId ? db.state.occasions.get(input.occasionId) ?? null : null;
  const occasionName = input.occasionName?.trim() || occasion?.name || 'Special Occasion';
  const intent: PosterIntent =
    input.intent ?? (occasionName.toLowerCase().includes('thank') ? 'thank_you' : 'wishing');
  const rawSender =
    input.inputFields?.businessName?.trim() ||
    input.inputFields?.senderName?.trim() ||
    business?.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim() ||
    user.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim();
  const senderName = rawSender || 'Our Business';

  const { cityOnly, footerLocationUpper } = resolveCityAndState(
    business?.location.label || user.preferredLocation.label,
    business?.location.stateId ?? user.preferredLocation.stateId,
    input.inputFields?.locationText,
  );

  const theme = pickEditorialTheme(
    occasionName,
    intent,
    input.inputFields?.primaryColor || template?.themeColors.primary,
  );

  const autoCopy = buildAutoOccasionCopy({
    occasionName,
    intent,
    senderName,
    cityOnly,
    recipientName: input.inputFields?.recipientName,
    headline: input.inputFields?.headline,
    description: input.inputFields?.description,
    eyebrowText: input.inputFields?.eyebrowText,
    defaultEyebrow: theme.defaultEyebrow,
  });

  const footerTagline =
    input.inputFields?.taglineText?.trim() ||
    `Warm Wishes from ${business ? senderName : 'Our Business'} to Yours`;
  const badgeText = input.inputFields?.badgeText?.trim() || 'SHOP LOGO';

  const settings = db.state.platformSettings;
  const tokenCost = input.saveAsDraft ? 0 : settings.tokenCosts[input.outputType];
  const creativeId = newId('crt');
  const now = new Date().toISOString();
  const isVideo = input.outputType === 'video_short';
  const mediaType = input.outputType === 'caption' ? 'caption' : isVideo ? 'video' : 'image';

  const normalizedFields: GeneratedCreativeEntity['inputFields'] = {
    senderName,
    recipientName: input.inputFields?.recipientName,
    businessName: input.inputFields?.businessName || senderName,
    headline: autoCopy.headline,
    offerText: input.inputFields?.offerText,
    description: autoCopy.body,
    contactInfo: input.inputFields?.contactInfo,
    ctaText: input.inputFields?.ctaText,
    logoUrl: input.inputFields?.logoUrl ?? business?.logoUrl ?? null,
    productImageUrl: input.inputFields?.productImageUrl,
    primaryColor: theme.ribbonTop,
    locationText: footerLocationUpper,
    eyebrowText: autoCopy.eyebrow,
    taglineText: footerTagline,
    badgeText,
  };

  const sceneDataUri = await loadSceneDataUri(theme.sceneFile ?? `${theme.motif}.jpg`);
  const logoDataUri = await resolveLogoDataUri(normalizedFields.logoUrl);

  if (input.saveAsDraft) {
    const svg = renderEditorialPosterSvg({
      dimensions: input.dimensions,
      occasionName,
      intent,
      senderName,
      headline: autoCopy.headline,
      body: autoCopy.body,
      eyebrow: autoCopy.eyebrow,
      offerText: input.inputFields?.offerText,
      footerLocationUpper,
      footerTagline,
      badgeText,
      sceneDataUri,
      logoDataUri,
      theme,
      isAnimatedVideo: isVideo,
    });
    const storage = getStorageAdapter();
    const saved = await storage.saveBuffer(
      Buffer.from(svg, 'utf8'),
      'image/svg+xml',
      `creatives/${targetBusinessId ?? actorUserId}`,
    );

    const draft: GeneratedCreativeEntity = {
      id: creativeId,
      businessId: targetBusinessId,
      ownerUserId: actorUserId,
      templateId: template?.id ?? null,
      occasionId: occasion?.id ?? null,
      occasionName,
      intent,
      category: input.category || occasion?.category || 'Occasion Greeting',
      outputType: input.outputType,
      dimensions: input.dimensions,
      inputFields: normalizedFields,
      generatedImageUrl: saved.url,
      generatedVideoUrl: isVideo ? saved.url : null,
      mediaType,
      generatedCaption: `${autoCopy.headline} ${autoCopy.body}`,
      generatedHashtags: autoCopy.hashtags,
      providerUsed: 'nano-banana-3-draft',
      providerMode: 'mock',
      tokenCost: 0,
      status: 'draft',
      errorMessage: null,
      attachedCampaignId: null,
      publishedPostId: null,
      createdAt: now,
      updatedAt: now,
    };
    db.state.generatedCreatives.set(draft.id, draft);
    return {
      creative: draft,
      tokenBalance: getTokenBalanceForActor(actorUserId, actorRole, targetBusinessId),
    };
  }

  // Reserve tokens atomically before calling Nano Banana 3 provider
  await reserveTokensAtomic({
    businessId: targetBusinessId,
    userId: actorUserId,
    actorUserId,
    cost: tokenCost,
    referenceId: creativeId,
    reason: `Nano Banana 3 (${input.outputType}) for ${occasionName}`,
  });

  try {
    if (input.simulateProviderFailure) {
      throw new Error('Simulated Nano Banana 3 provider timeout');
    }

    const storage = getStorageAdapter();
    let generatedImageUrl: string | null = null;
    let generatedVideoUrl: string | null = null;
    let providerMode: 'live' | 'mock' = 'mock';

    if (input.outputType !== 'caption') {
      const livePrompt = [
        `Design a luxury illustrated ${occasionName} greeting poster (${input.dimensions}) using the "${theme.themeLabel}" style.`,
        `Top center: ornate medallion holding emblem "${badgeText}".`,
        theme.livePromptHint,
        `Display typography: eyebrow "${autoCopy.eyebrow} ${new Date().getFullYear()}", bold title "${autoCopy.headline.toUpperCase()}".`,
        `Below title in crisp readable centered text: "${autoCopy.body}".`,
        `Bottom themed ribbon footer displaying "${footerLocationUpper}" and "${footerTagline}". No watermarks.`,
      ].join(' ');
      const liveImage = !isVideo ? await tryNanoBanana3LiveImage(livePrompt, input.dimensions) : null;

      if (liveImage) {
        providerMode = 'live';
        const saved = await storage.saveBuffer(
          liveImage.buffer,
          liveImage.mimeType,
          `creatives/${targetBusinessId ?? actorUserId}`,
        );
        generatedImageUrl = saved.url;
      } else {
        const svg = renderEditorialPosterSvg({
          dimensions: input.dimensions,
          occasionName,
          intent,
          senderName,
          headline: autoCopy.headline,
          body: autoCopy.body,
          eyebrow: autoCopy.eyebrow,
          offerText: input.inputFields?.offerText,
          footerLocationUpper,
          footerTagline,
          badgeText,
          sceneDataUri,
          logoDataUri,
          theme,
          isAnimatedVideo: isVideo,
        });
        const saved = await storage.saveBuffer(
          Buffer.from(svg, 'utf8'),
          'image/svg+xml',
          `creatives/${targetBusinessId ?? actorUserId}`,
        );
        generatedImageUrl = saved.url;
        if (isVideo) {
          generatedVideoUrl = saved.url;
        }
      }
    }

    const creative: GeneratedCreativeEntity = {
      id: creativeId,
      businessId: targetBusinessId,
      ownerUserId: actorUserId,
      templateId: template?.id ?? null,
      occasionId: occasion?.id ?? null,
      occasionName,
      intent,
      category: input.category || occasion?.category || 'Occasion Greeting',
      outputType: input.outputType,
      dimensions: input.dimensions,
      inputFields: normalizedFields,
      generatedImageUrl,
      generatedVideoUrl,
      mediaType,
      generatedCaption: `${autoCopy.headline} ${autoCopy.body}`,
      generatedHashtags: autoCopy.hashtags,
      providerUsed: 'nano-banana-3',
      providerMode,
      tokenCost,
      status: 'ready',
      errorMessage: null,
      attachedCampaignId: null,
      publishedPostId: null,
      createdAt: now,
      updatedAt: now,
    };

    db.state.generatedCreatives.set(creative.id, creative);

    await confirmTokenReservation({
      businessId: targetBusinessId,
      userId: actorUserId,
      actorUserId,
      cost: tokenCost,
      referenceId: creative.id,
      reason: `Confirmed Nano Banana 3 generation ${creative.id}`,
    });

    createNotification({
      userId: actorUserId,
      type: 'ai_generation',
      title: `Nano Banana 3 ${isVideo ? 'Video' : 'Poster'} Ready`,
      message: `Your ${occasionName} ${intent.replace('_', ' ')} creation (${tokenCost} tokens) is ready to publish.`,
      link: '/studio',
    });

    return {
      creative,
      tokenBalance: getTokenBalanceForActor(actorUserId, actorRole, targetBusinessId),
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'AI generation failed';
    const { newBalance } = await releaseReservedTokens({
      businessId: targetBusinessId,
      userId: actorUserId,
      actorUserId,
      cost: tokenCost,
      referenceId: creativeId,
      reason: `Refund reserved tokens after Nano Banana 3 failure: ${errorMessage}`,
    });

    const failedCreative: GeneratedCreativeEntity = {
      id: creativeId,
      businessId: targetBusinessId,
      ownerUserId: actorUserId,
      templateId: template?.id ?? null,
      occasionId: occasion?.id ?? null,
      occasionName,
      intent,
      category: input.category || 'Occasion Greeting',
      outputType: input.outputType,
      dimensions: input.dimensions,
      inputFields: normalizedFields,
      generatedImageUrl: null,
      generatedVideoUrl: null,
      mediaType,
      generatedCaption: '',
      generatedHashtags: [],
      providerUsed: 'nano-banana-3',
      providerMode: 'mock',
      tokenCost: 0,
      status: 'failed',
      errorMessage,
      attachedCampaignId: null,
      publishedPostId: null,
      createdAt: now,
      updatedAt: new Date().toISOString(),
    };
    db.state.generatedCreatives.set(failedCreative.id, failedCreative);

    throw new BadRequestError(
      `AI generation failed and ${tokenCost} reserved token(s) were refunded: ${errorMessage}`,
      { creative: failedCreative, tokenBalance: newBalance },
      'AI_GENERATION_FAILED',
    );
  }
}

export function listCreativesForActor(actorUserId: string, actorRole: string, businessId?: string) {
  if (businessId) {
    assertBusinessOwnership(businessId, actorUserId, actorRole);
    return [...db.state.generatedCreatives.values()]
      .filter((c) => c.businessId === businessId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return [...db.state.generatedCreatives.values()]
    .filter((c) => c.ownerUserId === actorUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateCreativeFields(
  creativeId: string,
  actorUserId: string,
  actorRole: string,
  patch: {
    generatedCaption?: string;
    inputFields?: Partial<GeneratedCreativeEntity['inputFields']>;
  },
): GeneratedCreativeEntity {
  const creative = db.state.generatedCreatives.get(creativeId);
  if (!creative) {
    throw new NotFoundError('Creative not found');
  }
  if (actorRole !== 'business' || creative.ownerUserId !== actorUserId) {
    throw new ForbiddenError('Only the owning business account can edit creatives');
  }
  requireActiveBusinessSubscription(actorUserId, creative.businessId);

  const updated: GeneratedCreativeEntity = {
    ...creative,
    ...(patch.generatedCaption !== undefined ? { generatedCaption: patch.generatedCaption } : {}),
    ...(patch.inputFields
      ? { inputFields: { ...creative.inputFields, ...patch.inputFields } }
      : {}),
    updatedAt: new Date().toISOString(),
  };
  db.state.generatedCreatives.set(creativeId, updated);
  return updated;
}

export function publishCreativeToFeed(creativeId: string, actorUserId: string, actorRole: string): PostEntity {
  const creative = db.state.generatedCreatives.get(creativeId);
  if (!creative) {
    throw new NotFoundError('Creative not found');
  }
  if (actorRole !== 'business' || creative.ownerUserId !== actorUserId) {
    throw new ForbiddenError('Only the owning business account can publish creations');
  }
  requireActiveBusinessSubscription(actorUserId, creative.businessId);
  if (!creative.generatedImageUrl) {
    throw new BadRequestError('Generate an image or video poster before publishing to the feed');
  }

  const user = db.state.users.get(actorUserId)!;
  const now = new Date().toISOString();
  const postId = newId('pst');
  const postTitle = creative.inputFields.headline || creative.occasionName;

  const post: PostEntity = {
    id: postId,
    slug: buildPostSlug(postTitle, postId),
    campaignId: null,
    businessId: creative.businessId,
    authorUserId: user.id,
    authorName: user.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim(),
    authorHandle: user.handle,
    authorAvatarUrl: user.avatarUrl,
    authorLocationLabel: user.preferredLocation.label,
    occasionName: creative.occasionName,
    title: postTitle,
    caption: creative.generatedCaption,
    hashtags: creative.generatedHashtags,
    mediaUrl: creative.generatedImageUrl,
    mediaType: creative.mediaType === 'video' ? 'video' : 'image',
    ctaText: creative.inputFields.ctaText || '',
    destinationUrl: '',
    category: creative.category,
    isSponsored: false,
    rewardEnabled: false,
    targetScope: 'all_india',
    targetLocationIds: [],
    targetLocationLabels: [user.preferredLocation.label],
    likesCount: 0,
    commentsCount: 0,
    qualifiedViewsCount: 0,
    sharesCount: 0,
    bookmarkedByUserIds: [],
    isPublished: true,
    moderationStatus: 'active',
    moderationReason: null,
    moderatedByAdminId: null,
    moderatedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  db.state.posts.set(post.id, post);
  db.state.generatedCreatives.set(creative.id, {
    ...creative,
    status: 'published',
    publishedPostId: post.id,
    updatedAt: now,
  });

  return post;
}
