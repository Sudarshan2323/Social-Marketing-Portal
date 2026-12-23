import type { PosterIntent } from '../../shared/types.js';

export type SceneMotif =
  | 'christmas_plate'
  | 'diwali_plate'
  | 'independence_flag'
  | 'lakshmi_poojan'
  | 'ganesh_temple'
  | 'holi_colors'
  | 'eid_crescent'
  | 'gudi_padwa'
  | 'birthday_gala'
  | 'anniversary_romance'
  | 'thank_you_botanical'
  | 'new_year_fireworks'
  | 'celebration_lights';

export interface EditorialTheme {
  sceneFile: string | null;
  motif: SceneMotif;
  themeLabel: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  ribbonTop: string;
  ribbonBottom: string;
  ribbonBorder: string;
  ribbonTopStripe?: string;
  ribbonMidStripe?: string;
  goldLight: string;
  goldDeep: string;
  accentGlow: string;
  defaultEyebrow: string;
  useLightScrim: boolean;
  eyebrowColor: string;
  headlineMode: 'gold_foil' | 'tricolor_navy' | 'holi_magenta';
  headlineStroke: string;
  headlineShadow: string;
  headlineShadowOpacity: string;
  bodyColor: string;
  dividerColor: string;
  footerTextColor: string;
  footerSubColor: string;
  medallionBg: string;
  medallionRing: string;
  medallionText: string;
  hasFocalHeroArt: boolean;
  livePromptHint: string;
}

export function pickEditorialTheme(
  occasionName: string,
  intent: PosterIntent,
  overrideColor?: string,
): EditorialTheme {
  const lower = occasionName.toLowerCase();

  // 1. Independence Day / Republic Day — Indian Tricolor Flag Theme
  if (
    lower.includes('independence') ||
    lower.includes('republic') ||
    lower.includes('15 august') ||
    lower.includes('15th aug') ||
    lower.includes('26 jan') ||
    lower.includes('swatantrata') ||
    lower.includes('tiranga')
  ) {
    const isRepublic = lower.includes('republic') || lower.includes('26 jan');
    return {
      sceneFile: null,
      motif: 'independence_flag',
      themeLabel: 'Tricolor Flag Theme',
      skyTop: '#FF9933',
      skyMid: '#FFFFFF',
      skyBottom: '#138808',
      ribbonTop: '#138808',
      ribbonBottom: '#0B5505',
      ribbonBorder: '#FF9933',
      ribbonTopStripe: '#FF9933',
      ribbonMidStripe: '#FFFFFF',
      goldLight: '#FFE08A',
      goldDeep: '#E07B10',
      accentGlow: '#FFD580',
      defaultEyebrow: isRepublic ? '26TH JANUARY • PRIDE OF INDIA' : '15TH AUGUST • SALUTE TO INDIA',
      useLightScrim: true,
      eyebrowColor: '#0B4F08',
      headlineMode: 'tricolor_navy',
      headlineStroke: '#FFFFFF',
      headlineShadow: '#0B1E4B',
      headlineShadowOpacity: '0.18',
      bodyColor: '#1E293B',
      dividerColor: '#FF9933',
      footerTextColor: '#FFFFFF',
      footerSubColor: '#FFE8B6',
      medallionBg: '#000080',
      medallionRing: '#FF9933',
      medallionText: '#FFFFFF',
      hasFocalHeroArt: true,
      livePromptHint:
        'Patriotic Indian Tricolor Flag theme featuring waving saffron (#FF9933), pure white (#FFFFFF), and India green (#138808) silk banners, a crisp navy blue 24-spoke Ashoka Chakra watermark, white soaring peace doves, subtle India Gate silhouette along the bottom green horizon, bold navy blue display typography on the clean white center band, and a tricolor-trimmed green bottom location banner.',
    };
  }

  // 2. Lakshmi Poojan — Traditional Devotional Mata Lakshmi Shrine Theme
  if (
    lower.includes('lakshmi') ||
    lower.includes('laxmi') ||
    lower.includes('dhanteras') ||
    lower.includes('poojan') ||
    lower.includes('pujan')
  ) {
    return {
      sceneFile: null,
      motif: 'lakshmi_poojan',
      themeLabel: 'Traditional Mata Lakshmi Shrine',
      skyTop: '#4A060B',
      skyMid: '#7C0F16',
      skyBottom: '#320307',
      ribbonTop: '#6B0910',
      ribbonBottom: '#3D0408',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF5BA',
      goldDeep: '#D48A14',
      accentGlow: '#FBBF24',
      defaultEyebrow: 'SHUBH LABH • AUSPICIOUS BLESSINGS',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#592E04',
      headlineShadow: '#1A0203',
      headlineShadowOpacity: '0.92',
      bodyColor: '#FFFBEB',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FCD34D',
      medallionBg: '#4A060B',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Traditional Indian devotional painting of Goddess Mata Lakshmi seated gracefully on a blooming pink lotus flower inside an ornate carved gold-and-maroon temple archway draped with orange marigold garlands and mango leaves, glowing golden divine halo behind her, blessing cascading gold coins into brass kalash pots, rows of lit clay diyas along the foreground corners, deep maroon velvet lower text area with metallic gold serif headline, and a gold-trimmed maroon bottom location banner.',
    };
  }

  // 3. Merry Christmas — Painted Snow Village & Santa Sleigh Plate
  if (lower.includes('christmas') || lower.includes('xmas') || lower.includes('season')) {
    return {
      sceneFile: 'christmas.jpg',
      motif: 'christmas_plate',
      themeLabel: 'Christmas Winter Village',
      skyTop: '#07142C',
      skyMid: '#0F254A',
      skyBottom: '#162D52',
      ribbonTop: '#8A1018',
      ribbonBottom: '#52070C',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF6BA',
      goldDeep: '#D18F1C',
      accentGlow: '#FDE68A',
      defaultEyebrow: "SEASON'S GREETINGS",
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#6B4206',
      headlineShadow: '#060B17',
      headlineShadowOpacity: '0.88',
      bodyColor: '#FFFFFF',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FCD34D',
      medallionBg: '#091731',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: false,
      livePromptHint:
        'Classic illustrated Christmas night scene with deep starry midnight blue sky, full moon, golden stardust trail with Santa Claus in a red-and-gold sleigh pulled by four reindeer, snow-topped village cottages with glowing windows, decorated Christmas trees, pine-holly-gold-bow bottom corners, metallic gold serif typography, and crimson bottom location ribbon.',
    };
  }

  // 4. Diwali — Painted Palace Courtyard & Fireworks Plate
  if (lower.includes('diwali') || lower.includes('deepavali') || lower.includes('deepawali')) {
    return {
      sceneFile: 'diwali.jpg',
      motif: 'diwali_plate',
      themeLabel: 'Royal Diwali Courtyard',
      skyTop: '#09122B',
      skyMid: '#152248',
      skyBottom: '#1E1B3A',
      ribbonTop: '#8A1018',
      ribbonBottom: '#54070E',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF4B2',
      goldDeep: '#D98E16',
      accentGlow: '#F59E0B',
      defaultEyebrow: 'FESTIVAL OF LIGHTS',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#6B4206',
      headlineShadow: '#060B17',
      headlineShadowOpacity: '0.88',
      bodyColor: '#FFFFFF',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FCD34D',
      medallionBg: '#121833',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: false,
      livePromptHint:
        'Royal Indian Diwali palace courtyard at twilight with golden fireworks in the indigo starry sky, marigold-draped sandstone archways, hanging brass lanterns, glowing earthen clay diyas in bottom corners, metallic gold serif typography, and crimson-gold bottom location ribbon.',
    };
  }

  // 5. Ganesh Chaturthi — Saffron & Sindoor Temple Shrine
  if (lower.includes('ganesh') || lower.includes('vinayak') || lower.includes('ganpati')) {
    return {
      sceneFile: null,
      motif: 'ganesh_temple',
      themeLabel: 'Saffron Temple Shrine',
      skyTop: '#5C1808',
      skyMid: '#9A2B0E',
      skyBottom: '#430D06',
      ribbonTop: '#6E1409',
      ribbonBottom: '#3B0804',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF4B8',
      goldDeep: '#D98A12',
      accentGlow: '#FBBF24',
      defaultEyebrow: 'SHREE GANESHAY NAMAH',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#592804',
      headlineShadow: '#1D0602',
      headlineShadowOpacity: '0.92',
      bodyColor: '#FFFBEB',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FCD34D',
      medallionBg: '#4A1006',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Auspicious saffron-and-vermilion Indian temple shrine for Ganesh Chaturthi featuring revered Lord Ganesha seated on a glowing pink lotus inside a carved golden temple arch, draped marigold garlands, hanging brass temple bells, twin lit samai lamps, metallic gold display headline, and sindoor-gold bottom location banner.',
    };
  }

  // 6. Holi — Bright Festive Gulal Color Splash
  if (lower.includes('holi') || lower.includes('dhulandi') || lower.includes('rangpanchami')) {
    return {
      sceneFile: null,
      motif: 'holi_colors',
      themeLabel: 'Vibrant Gulal Splash',
      skyTop: '#FFFBF5',
      skyMid: '#FFF6E8',
      skyBottom: '#FEF2F8',
      ribbonTop: '#9D174D',
      ribbonBottom: '#5B0B32',
      ribbonBorder: '#FACC15',
      goldLight: '#FEF08A',
      goldDeep: '#DB2777',
      accentGlow: '#F472B6',
      defaultEyebrow: 'FESTIVAL OF COLOURS',
      useLightScrim: true,
      eyebrowColor: '#0F766E',
      headlineMode: 'holi_magenta',
      headlineStroke: '#FFFFFF',
      headlineShadow: '#581C87',
      headlineShadowOpacity: '0.18',
      bodyColor: '#1F2937',
      dividerColor: '#EC4899',
      footerTextColor: '#FFFFFF',
      footerSubColor: '#FDE68A',
      medallionBg: '#9D174D',
      medallionRing: '#FACC15',
      medallionText: '#FEF08A',
      hasFocalHeroArt: false,
      livePromptHint:
        'Joyful bright ivory Holi greeting poster splashed dynamically with vibrant painterly gulal powder clouds in magenta, turmeric yellow, peacock teal, orange, and violet, festive bunting garlands across the top, confetti droplets, bold magenta-and-gold typography on a clean center area, and a royal magenta-gold bottom location banner.',
    };
  }

  // 7. Eid / Ramzan — Regal Emerald & Sapphire Crescent Courtyard
  if (lower.includes('eid') || lower.includes('ramzan') || lower.includes('ramadan') || lower.includes('mubarak')) {
    return {
      sceneFile: null,
      motif: 'eid_crescent',
      themeLabel: 'Emerald Crescent & Jali',
      skyTop: '#022C22',
      skyMid: '#065F46',
      skyBottom: '#03302A',
      ribbonTop: '#064E3B',
      ribbonBottom: '#02261D',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF5BA',
      goldDeep: '#D49520',
      accentGlow: '#FDE68A',
      defaultEyebrow: 'BLESSED CELEBRATIONS',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#593706',
      headlineShadow: '#011A14',
      headlineShadowOpacity: '0.9',
      bodyColor: '#ECFDF5',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#A7F3D0',
      medallionBg: '#032920',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Regal emerald-green and sapphire Eid Mubarak greeting card featuring a luminous golden crescent moon and star, intricate Islamic geometric jali arches, glowing hanging pierced brass fanoos lanterns, soft twinkling stars, metallic gold serif typography, and emerald-gold bottom location banner.',
    };
  }

  // 8. Gudi Padwa / Ugadi — Sunrise Saffron, Mango-Green & Traditional Gudi
  if (lower.includes('gudi') || lower.includes('padwa') || lower.includes('ugadi') || lower.includes('navratri') || lower.includes('dussehra')) {
    return {
      sceneFile: null,
      motif: 'gudi_padwa',
      themeLabel: 'Golden Sunrise & Gudi',
      skyTop: '#6B2108',
      skyMid: '#B45309',
      skyBottom: '#451A03',
      ribbonTop: '#6C0F1F',
      ribbonBottom: '#3D0711',
      ribbonBorder: '#FACC15',
      goldLight: '#FEF3C7',
      goldDeep: '#D97706',
      accentGlow: '#FDE047',
      defaultEyebrow: 'AUSPICIOUS NEW BEGINNING',
      useLightScrim: false,
      eyebrowColor: '#FEF08A',
      headlineMode: 'gold_foil',
      headlineStroke: '#5C2B04',
      headlineShadow: '#230C02',
      headlineShadowOpacity: '0.9',
      bodyColor: '#FFFBEB',
      dividerColor: '#FACC15',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FCD34D',
      medallionBg: '#4E0B18',
      medallionRing: '#FACC15',
      medallionText: '#FEF08A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Traditional Maharashtrian Gudi Padwa sunrise poster with warm saffron-amber glowing sky, illustrated traditional Gudi decorated with green-and-gold silk cloth, upturned brass kalash, neem and marigold garlands framing left and right, maroon-gold bottom location banner.',
    };
  }

  // 9. Birthday — Rose Berry, Champagne Gold & Balloons
  if (lower.includes('birth')) {
    return {
      sceneFile: null,
      motif: 'birthday_gala',
      themeLabel: 'Rose-Gold Balloon Gala',
      skyTop: '#3B0764',
      skyMid: '#881337',
      skyBottom: '#2E063B',
      ribbonTop: '#5B0D2B',
      ribbonBottom: '#330517',
      ribbonBorder: '#F9C97B',
      goldLight: '#FFF3D1',
      goldDeep: '#D98E2B',
      accentGlow: '#F472B6',
      defaultEyebrow: 'CHEERS & JOYFUL WISHES',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#5E240B',
      headlineShadow: '#1D0314',
      headlineShadowOpacity: '0.9',
      bodyColor: '#FFF1F2',
      dividerColor: '#F9A8D4',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FBCFE8',
      medallionBg: '#3D0730',
      medallionRing: '#F9C97B',
      medallionText: '#FDE68A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Celebratory Birthday greeting poster in royal berry-plum and champagne gold featuring floating metallic gold and blush balloons, festive triangle bunting flags, glowing golden birthday candles and warm confetti sparkles, gold display typography, and berry-gold bottom location ribbon.',
    };
  }

  // 10. Anniversary — Romantic Wine Velvet, Roses & Golden Rings
  if (lower.includes('anniversary') || lower.includes('wedding') || lower.includes('valentine')) {
    return {
      sceneFile: null,
      motif: 'anniversary_romance',
      themeLabel: 'Wine Velvet & Gold Rings',
      skyTop: '#2E0617',
      skyMid: '#641232',
      skyBottom: '#220411',
      ribbonTop: '#4A0A24',
      ribbonBottom: '#260312',
      ribbonBorder: '#F5CBA7',
      goldLight: '#FFF0D6',
      goldDeep: '#C98A5B',
      accentGlow: '#FB7185',
      defaultEyebrow: 'CELEBRATING LOVE & TOGETHERNESS',
      useLightScrim: false,
      eyebrowColor: '#FDE2D2',
      headlineMode: 'gold_foil',
      headlineStroke: '#5A2C16',
      headlineShadow: '#17020A',
      headlineShadowOpacity: '0.9',
      bodyColor: '#FFF1F2',
      dividerColor: '#F5CBA7',
      footerTextColor: '#FDE68A',
      footerSubColor: '#FECDD3',
      medallionBg: '#32061A',
      medallionRing: '#F5CBA7',
      medallionText: '#FDE68A',
      hasFocalHeroArt: true,
      livePromptHint:
        'Romantic wine-velvet and rose-gold Anniversary poster with intertwined golden rings under a warm soft bokeh glow, lush crimson and blush rose corner arrangements, delicate fairy lights, gold serif typography, and velvet-wine bottom location banner.',
    };
  }

  // 11. Thank You — Forest Emerald Botanical & Lanterns
  if (intent === 'thank_you' || lower.includes('thank') || lower.includes('gratitude')) {
    return {
      sceneFile: null,
      motif: 'thank_you_botanical',
      themeLabel: 'Emerald Botanical Gratitude',
      skyTop: '#052E2B',
      skyMid: '#0F5C54',
      skyBottom: '#042220',
      ribbonTop: '#06403B',
      ribbonBottom: '#032421',
      ribbonBorder: '#F6CE58',
      goldLight: '#FFF5BC',
      goldDeep: '#D49422',
      accentGlow: '#34D399',
      defaultEyebrow: 'WITH HEARTFELT GRATITUDE',
      useLightScrim: false,
      eyebrowColor: '#FDE68A',
      headlineMode: 'gold_foil',
      headlineStroke: '#523405',
      headlineShadow: '#021716',
      headlineShadowOpacity: '0.9',
      bodyColor: '#ECFDF5',
      dividerColor: '#F6CE58',
      footerTextColor: '#FDE68A',
      footerSubColor: '#A7F3D0',
      medallionBg: '#042B28',
      medallionRing: '#F6CE58',
      medallionText: '#FDE68A',
      hasFocalHeroArt: false,
      livePromptHint:
        'Refined forest-emerald botanical Thank You greeting poster featuring soft golden firefly glow, delicate eucalyptus leaves and ivory lotus floral corner clusters, warm hanging brass lanterns, metallic gold display headline, and emerald-gold bottom location ribbon.',
    };
  }

  // 12. New Year — Midnight Obsidian & Champagne Fireworks
  if (lower.includes('new year') || lower.includes('2026') || lower.includes('2027')) {
    return {
      sceneFile: null,
      motif: 'new_year_fireworks',
      themeLabel: 'Midnight Fireworks Gala',
      skyTop: '#030712',
      skyMid: '#0F172A',
      skyBottom: '#020617',
      ribbonTop: '#1E293B',
      ribbonBottom: '#020617',
      ribbonBorder: '#FDE047',
      goldLight: '#FEF9C3',
      goldDeep: '#CA8A04',
      accentGlow: '#FDE047',
      defaultEyebrow: 'CHEERS TO NEW BEGINNINGS',
      useLightScrim: false,
      eyebrowColor: '#FDE047',
      headlineMode: 'gold_foil',
      headlineStroke: '#573B02',
      headlineShadow: '#000000',
      headlineShadowOpacity: '0.92',
      bodyColor: '#F8FAFC',
      dividerColor: '#FDE047',
      footerTextColor: '#FDE68A',
      footerSubColor: '#CBD5E1',
      medallionBg: '#0B1120',
      medallionRing: '#FDE047',
      medallionText: '#FDE68A',
      hasFocalHeroArt: false,
      livePromptHint:
        'Luxury midnight-obsidian and champagne-gold New Year fireworks gala poster with symmetrical golden and silver starburst fireworks bursting across the upper sky, sparkling stardust arcs, bold metallic gold display typography, and slate-gold bottom location ribbon.',
    };
  }

  // 13. Default / Custom Occasion — Adapts to Accent Color
  const customTop = overrideColor && overrideColor !== '#8A1018' ? overrideColor : '#4C1D95';
  return {
    sceneFile: null,
    motif: 'celebration_lights',
    themeLabel: 'Signature Festive Theme',
    skyTop: '#0B1230',
    skyMid: '#1C2452',
    skyBottom: '#131630',
    ribbonTop: customTop,
    ribbonBottom: '#1E1B2E',
    ribbonBorder: '#F6CE58',
    goldLight: '#FFF5BA',
    goldDeep: '#D49520',
    accentGlow: '#FDE047',
    defaultEyebrow:
      intent === 'celebration'
        ? 'JOYFUL CELEBRATION'
        : intent === 'promotion'
          ? 'FESTIVE SHOWCASE'
          : 'WARMEST WISHES',
    useLightScrim: false,
    eyebrowColor: '#FDE68A',
    headlineMode: 'gold_foil',
    headlineStroke: '#5C3806',
    headlineShadow: '#060B17',
    headlineShadowOpacity: '0.88',
    bodyColor: '#FFFFFF',
    dividerColor: '#F6CE58',
    footerTextColor: '#FDE68A',
    footerSubColor: '#FCD34D',
    medallionBg: '#0F172A',
    medallionRing: '#F6CE58',
    medallionText: '#FDE68A',
    hasFocalHeroArt: false,
    livePromptHint: `Luxury editorial illustrated ${occasionName} greeting poster with glowing twilight sky, festive lanterns, decorative floral and golden silk ribbon corner framing, metallic gold serif display typography, and a richly trimmed bottom location banner.`,
  };
}

export function buildEventAutoBody(
  occasionName: string,
  intent: PosterIntent,
  cityOnly: string,
  senderName: string,
): string {
  const lower = occasionName.toLowerCase();
  if (lower.includes('independence')) {
    return `Celebrating the spirit of freedom, unity, and pride with our valued customers, friends, and families in ${cityOnly}. Jai Hind!`;
  }
  if (lower.includes('republic')) {
    return `Honouring the values of justice, liberty, and unity with our community in ${cityOnly}. Proud to be Indian — Happy Republic Day!`;
  }
  if (lower.includes('lakshmi') || lower.includes('laxmi') || lower.includes('dhanteras')) {
    return `May Goddess Mata Lakshmi bless our valued customers, friends, and family in ${cityOnly} with eternal wealth, good health, peace, and prosperity!`;
  }
  if (lower.includes('ganesh') || lower.includes('ganpati')) {
    return `May Lord Ganesha bless every home and business in ${cityOnly} with wisdom, happiness, and obstacle-free success. Ganpati Bappa Morya!`;
  }
  if (lower.includes('holi')) {
    return `May this vibrant festival of colours fill the lives of our valued customers and families in ${cityOnly} with joy, love, and laughter!`;
  }
  if (lower.includes('eid') || lower.includes('ramzan')) {
    return `Wishing our cherished friends, customers, and families in ${cityOnly} peace, harmony, abundant blessings, and joy. Eid Mubarak!`;
  }
  if (lower.includes('gudi') || lower.includes('padwa') || lower.includes('ugadi')) {
    return `Wishing everyone in ${cityOnly} a prosperous New Year filled with fresh beginnings, good health, and golden moments!`;
  }
  if (lower.includes('birth')) {
    return `Sending heartfelt wishes for happiness, great health, and wonderful memories ahead from ${senderName} in ${cityOnly}!`;
  }
  if (lower.includes('anniversary')) {
    return `Celebrating cherished memories, timeless togetherness, and many joyful years ahead! Warmest wishes from ${cityOnly}.`;
  }
  if (intent === 'thank_you' || lower.includes('thank')) {
    return `Extending heartfelt gratitude to our valued customers, friends, and family in ${cityOnly} for your trust and wonderful support throughout the year!`;
  }
  if (intent === 'promotion') {
    return `Warm ${occasionName} greetings to our community in ${cityOnly} from ${senderName}! Thank you for your wonderful support throughout the year.`;
  }
  return `Wishing our valued customers, friends, and family in ${cityOnly} a season filled with joy, peace, and prosperity! Thank you for your wonderful support throughout the year.`;
}

function sparkle4(x: number, y: number, r: number, color = '#FFF7C2'): string {
  return `<path d="M ${x} ${y - r} Q ${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q ${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q ${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q ${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r} Z" fill="${color}" />`;
}

function drawAshokaChakra(cx: number, cy: number, r: number, color: string, opacity: number): string {
  const spokes = Array.from({ length: 24 })
    .map((_, idx) => {
      const a = (idx * 15 * Math.PI) / 180;
      const x1 = cx + Math.cos(a) * (r * 0.18);
      const y1 = cy + Math.sin(a) * (r * 0.18);
      const x2 = cx + Math.cos(a) * (r * 0.92);
      const y2 = cy + Math.sin(a) * (r * 0.92);
      const dotA = ((idx * 15 + 7.5) * Math.PI) / 180;
      const dx = cx + Math.cos(dotA) * (r * 0.92);
      const dy = cy + Math.sin(dotA) * (r * 0.92);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${Math.max(1.4, r * 0.025).toFixed(1)}" />
      <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${Math.max(1.6, r * 0.028).toFixed(1)}" fill="${color}" />`;
    })
    .join('\n');
  return `<g opacity="${opacity}">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${Math.max(3, r * 0.065).toFixed(1)}" />
    <circle cx="${cx}" cy="${cy}" r="${(r * 0.18).toFixed(1)}" fill="${color}" />
    ${spokes}
  </g>`;
}

function drawIndependenceFlagScene(width: number, height: number, isAnimatedVideo: boolean): string {
  const cx = Math.round(width / 2);
  const pulse = isAnimatedVideo
    ? `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${Math.round(height * 0.36)}" to="360 ${cx} ${Math.round(height * 0.36)}" dur="40s" repeatCount="indefinite" />`
    : '';
  const dove = (x: number, y: number, s: number, flip = 1) =>
    `<g transform="translate(${x},${y}) scale(${s * flip},${s})">
      <path d="M 0 0 C -14 -16 -36 -18 -50 -6 C -34 -2 -18 4 -8 10 C -22 14 -34 22 -42 30 C -22 24 -4 18 10 10 C 20 8 30 2 38 -8 C 24 -4 12 -2 0 0 Z" fill="#FFFFFF" fill-opacity="0.95" />
    </g>`;

  const indiaGateX = cx;
  const indiaGateBaseY = Math.round(height * 0.905);
  const gateScale = Math.min(width, height) / 900;

  return `
  <!-- Crisp Tricolor Base & Waving Flag Silk Ribbons -->
  <rect width="${width}" height="${height}" fill="#FFFFFF" />
  <path d="M 0 0 L ${width} 0 L ${width} ${Math.round(height * 0.29)} Q ${Math.round(width * 0.72)} ${Math.round(height * 0.37)} ${Math.round(width * 0.45)} ${Math.round(height * 0.28)} T 0 ${Math.round(height * 0.33)} Z" fill="#FF9933" />
  <path d="M 0 0 L ${width} 0 L ${width} ${Math.round(height * 0.16)} Q ${Math.round(width * 0.65)} ${Math.round(height * 0.25)} 0 ${Math.round(height * 0.19)} Z" fill="#F27D0C" fill-opacity="0.55" />

  <!-- India Green Lower Horizon Wave -->
  <path d="M 0 ${Math.round(height * 0.77)} Q ${Math.round(width * 0.28)} ${Math.round(height * 0.70)} ${Math.round(width * 0.56)} ${Math.round(height * 0.77)} T ${width} ${Math.round(height * 0.72)} L ${width} ${height} L 0 ${height} Z" fill="#138808" />
  <path d="M 0 ${Math.round(height * 0.81)} Q ${Math.round(width * 0.35)} ${Math.round(height * 0.76)} ${width} ${Math.round(height * 0.79)} L ${width} ${height} L 0 ${height} Z" fill="#0B6104" fill-opacity="0.72" />

  <!-- Sweeping Side Tricolor Silk Flourishes -->
  <path d="M 0 ${Math.round(height * 0.36)} Q ${Math.round(width * 0.14)} ${Math.round(height * 0.33)} ${Math.round(width * 0.24)} ${Math.round(height * 0.40)} L ${Math.round(width * 0.14)} ${Math.round(height * 0.41)} Q ${Math.round(width * 0.06)} ${Math.round(height * 0.38)} 0 ${Math.round(height * 0.41)} Z" fill="#FF9933" fill-opacity="0.32" />
  <path d="M ${width} ${Math.round(height * 0.32)} Q ${Math.round(width * 0.86)} ${Math.round(height * 0.35)} ${Math.round(width * 0.77)} ${Math.round(height * 0.40)} L ${Math.round(width * 0.87)} ${Math.round(height * 0.42)} Q ${Math.round(width * 0.94)} ${Math.round(height * 0.38)} ${width} ${Math.round(height * 0.39)} Z" fill="#138808" fill-opacity="0.24" />

  <!-- Soaring White Peace Doves -->
  ${dove(Math.round(width * 0.18), Math.round(height * 0.19), 0.9 * gateScale, 1)}
  ${dove(Math.round(width * 0.82), Math.round(height * 0.16), 0.8 * gateScale, -1)}
  ${dove(Math.round(width * 0.27), Math.round(height * 0.24), 0.55 * gateScale, 1)}

  <!-- Subtle Rotating 24-Spoke Ashoka Chakra Focal Art -->
  <g>
    ${pulse}
    ${drawAshokaChakra(cx, Math.round(height * 0.365), Math.round(Math.min(width, height) * 0.145), '#000080', 0.94)}
  </g>

  <!-- Crisp India Gate Silhouette on Green Horizon -->
  <g transform="translate(${indiaGateX}, ${indiaGateBaseY}) scale(${gateScale})" fill="#063902" fill-opacity="0.62">
    <rect x="-155" y="-12" width="310" height="12" />
    <rect x="-105" y="-138" width="210" height="126" rx="4" />
    <rect x="-118" y="-154" width="236" height="18" rx="2" />
    <rect x="-82" y="-172" width="164" height="18" rx="2" />
    <path d="M -38 0 L -38 -78 Q 0 -112 38 -78 L 38 0 Z" fill="#138808" fill-opacity="0.88" />
    <rect x="-140" y="-8" width="280" height="4" fill="#FF9933" fill-opacity="0.7" />
  </g>

  ${sparkle4(Math.round(width * 0.14), Math.round(height * 0.09), 9, '#FFFFFF')}
  ${sparkle4(Math.round(width * 0.87), Math.round(height * 0.24), 8, '#FFE08A')}
  `;
}

function drawMarigoldToran(width: number, y: number, count: number): string {
  const step = width / count;
  const vine = `<path d="M 0 ${y + 6} Q ${width / 2} ${y + 68} ${width} ${y + 6}" fill="none" stroke="#15803D" stroke-width="5" stroke-opacity="0.9" />`;
  const flowers = Array.from({ length: count })
    .map((_, idx) => {
      const t = (idx + 0.5) / count;
      const mx = step * idx + step / 2;
      const my = y + 6 + 4 * t * (1 - t) * 31;
      const clr = idx % 2 === 0 ? '#F97316' : '#FACC15';
      return `<path d="M ${mx - 8} ${my + 2} Q ${mx} ${my + 30} ${mx + 8} ${my + 2} Z" fill="#15803D" />
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="11" fill="${clr}" stroke="#9A3412" stroke-width="1" />
      <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4.8" fill="#FEF08A" fill-opacity="0.72" />`;
    })
    .join('\n');
  return `${vine}\n${flowers}`;
}

function drawDiya(x: number, y: number, scale: number): string {
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <ellipse cx="0" cy="-22" rx="14" ry="18" fill="#FDE047" fill-opacity="0.28" />
    <path d="M 0 -30 Q 8 -14 6 -6 Q 0 0 -6 -6 Q -8 -14 0 -30 Z" fill="#FEF08A" />
    <path d="M 0 -22 Q 4 -12 3 -7 Q 0 -3 -3 -7 Q -4 -12 0 -22 Z" fill="#F97316" />
    <path d="M -22 -4 L 22 -4 Q 16 12 0 12 Q -16 12 -22 -4 Z" fill="#B45309" stroke="#FDE68A" stroke-width="1.2" />
    <ellipse cx="0" cy="-4" rx="22" ry="4" fill="#92400E" />
  </g>`;
}

function drawLotus(cx: number, cy: number, scale: number): string {
  const petalAngles = [-68, -44, -22, 0, 22, 44, 68];
  return `<g transform="translate(${cx},${cy}) scale(${scale})">
    ${petalAngles
      .map(
        (ang, idx) =>
          `<ellipse cx="0" cy="-26" rx="${idx === 3 ? 16 : 13}" ry="${idx === 3 ? 34 : 30}" transform="rotate(${ang})" fill="${idx % 2 === 0 ? '#F472B6' : '#EC4899'}" stroke="#FFF1F2" stroke-width="1.2" />`,
      )
      .join('')}
    <ellipse cx="0" cy="-6" rx="28" ry="10" fill="#FBCFE8" stroke="#BE185D" stroke-width="1" />
    <ellipse cx="0" cy="-8" rx="16" ry="5.5" fill="#FACC15" />
  </g>`;
}

function drawMataLakshmiEmblem(cx: number, cy: number, scale: number): string {
  return `<g transform="translate(${cx},${cy}) scale(${scale})">
    <!-- Divine Golden Prabhavali Halo -->
    <circle cx="0" cy="-28" r="98" fill="url(#divineAura)" />
    <circle cx="0" cy="-34" r="68" fill="#FDE68A" fill-opacity="0.26" stroke="#F6CE58" stroke-width="2.5" />
    <circle cx="0" cy="-34" r="59" fill="none" stroke="#FDE68A" stroke-width="1.2" stroke-dasharray="4 5" />

    <!-- Grand Blooming Pink Lotus Throne -->
    ${drawLotus(0, 80, 1.85)}

    <!-- Cascading Gold Coins & Brass Kalash Pots on Left & Right -->
    <g transform="translate(-88, 66)">
      <path d="M -18 14 C -24 -4 -14 -20 0 -20 C 14 -20 24 -4 18 14 Z" fill="#D97706" stroke="#FDE68A" stroke-width="1.5" />
      <rect x="-12" y="-27" width="24" height="8" rx="3" fill="#F59E0B" />
      <circle cx="-8" cy="-16" r="4" fill="#FEF08A" />
      <circle cx="0" cy="-22" r="4.5" fill="#FACC15" />
      <circle cx="8" cy="-15" r="4" fill="#FEF08A" />
    </g>
    <g transform="translate(88, 66)">
      <path d="M -18 14 C -24 -4 -14 -20 0 -20 C 14 -20 24 -4 18 14 Z" fill="#D97706" stroke="#FDE68A" stroke-width="1.5" />
      <rect x="-12" y="-27" width="24" height="8" rx="3" fill="#F59E0B" />
      <circle cx="-8" cy="-16" r="4" fill="#FEF08A" />
      <circle cx="0" cy="-22" r="4.5" fill="#FACC15" />
      <circle cx="8" cy="-15" r="4" fill="#FEF08A" />
    </g>

    <!-- Stylized Traditional Goddess Mata Lakshmi (Saree, Crown, 4 Graceful Arms holding Lotuses) -->
    <!-- Upper Arms holding Pink Lotuses -->
    <path d="M -22 -14 C -48 -24 -64 -42 -66 -62" fill="none" stroke="#F6C28B" stroke-width="9" stroke-linecap="round" />
    <path d="M 22 -14 C 48 -24 64 -42 66 -62" fill="none" stroke="#F6C28B" stroke-width="9" stroke-linecap="round" />
    ${drawLotus(-66, -66, 0.42)}
    ${drawLotus(66, -66, 0.42)}

    <!-- Rich Crimson & Gold Silk Saree Seated in Padmasana -->
    <path d="M -54 58 C -60 22 -36 -4 -22 -18 L 22 -18 C 36 -4 60 22 54 58 Q 0 74 -54 58 Z" fill="#B91C1C" stroke="#F6CE58" stroke-width="2.2" />
    <path d="M -18 -18 L 18 -18 L 28 58 Q 0 68 -28 58 Z" fill="#991B1B" />
    <path d="M -30 48 Q 0 24 30 48" fill="none" stroke="#F6CE58" stroke-width="3" />
    <path d="M -42 56 Q 0 66 42 56" fill="none" stroke="#FDE68A" stroke-width="2.4" />
    <!-- Zari Pallu Drape -->
    <path d="M -18 -18 L 20 22 L 10 34 L -24 -8 Z" fill="#F59E0B" fill-opacity="0.72" />

    <!-- Lower Arms (Blessing / Cascading Gold Coins) -->
    <path d="M -24 -10 C -40 12 -46 26 -54 34" fill="none" stroke="#F6C28B" stroke-width="8.5" stroke-linecap="round" />
    <path d="M 24 -10 C 40 12 46 26 54 34" fill="none" stroke="#F6C28B" stroke-width="8.5" stroke-linecap="round" />
    <circle cx="-55" cy="36" r="5" fill="#F6C28B" />
    <circle cx="55" cy="36" r="5" fill="#F6C28B" />
    <!-- Gold Coin Stream -->
    ${[-58, -55, -52, 52, 55, 58]
      .map((cxOff, i) => `<circle cx="${cxOff}" cy="${44 + (i % 3) * 8}" r="3.4" fill="#FDE047" />`)
      .join('')}

    <!-- Serene Face, Jewelry & Ornate Golden Mukut Crown -->
    <path d="M -18 -38 C -18 -56 18 -56 18 -38 C 18 -16 8 -10 0 -10 C -8 -10 -18 -16 -18 -38 Z" fill="#F6C28B" />
    <circle cx="0" cy="-42" r="2.6" fill="#DC2626" />
    <path d="M -9 -37 Q -6 -40 -3 -37" fill="none" stroke="#451A03" stroke-width="1.4" />
    <path d="M 3 -37 Q 6 -40 9 -37" fill="none" stroke="#451A03" stroke-width="1.4" />
    <path d="M -4 -26 Q 0 -23 4 -26" fill="none" stroke="#B91C1C" stroke-width="1.4" />
    <path d="M -14 -14 Q 0 -2 14 -14" fill="none" stroke="#FDE68A" stroke-width="3.5" />
    <circle cx="0" cy="-6" r="3" fill="#EF4444" />
    <!-- Golden Earrings -->
    <circle cx="-20" cy="-34" r="3.8" fill="#F6CE58" />
    <circle cx="20" cy="-34" r="3.8" fill="#F6CE58" />
    <!-- Ornate Tiered Mukut Crown -->
    <path d="M -19 -52 L -13 -69 L -7 -60 L 0 -86 L 7 -60 L 13 -69 L 19 -52 Z" fill="url(#goldFoil)" stroke="#78350F" stroke-width="1.5" />
    <circle cx="0" cy="-64" r="3.2" fill="#DC2626" />
    <circle cx="0" cy="-86" r="3.5" fill="#FEF08A" />
  </g>`;
}

function drawLakshmiPoojanScene(width: number, height: number, isAnimatedVideo: boolean): string {
  const cx = Math.round(width / 2);
  const archW = Math.round(width * 0.44);
  const shrineScale = Math.min(width / 880, height / 1100) * 1.15;
  const bell = (bx: number, by: number) => `
    <g transform="translate(${bx},${by})">
      <line x1="0" y1="-55" x2="0" y2="0" stroke="#F6CE58" stroke-width="2" />
      <path d="M -12 22 C -12 4 -4 0 0 0 C 4 0 12 4 12 22 L 16 28 L -16 28 Z" fill="url(#goldFoil)" stroke="#78350F" stroke-width="1.2" />
      <circle cx="0" cy="30" r="3.5" fill="#FDE68A" />
    </g>`;

  const flicker = isAnimatedVideo
    ? `<animate attributeName="opacity" values="0.82;1;0.82" dur="2.2s" repeatCount="indefinite" />`
    : '';

  return `
  <defs>
    <radialGradient id="divineAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FDE047" stop-opacity="0.72" />
      <stop offset="45%" stop-color="#F59E0B" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#7C0F16" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />

  <!-- Ornate Temple Arch Frame -->
  <path d="M ${cx - archW} ${height} L ${cx - archW} ${Math.round(height * 0.24)} Q ${cx - archW} ${Math.round(height * 0.05)} ${cx} ${Math.round(height * 0.025)} Q ${cx + archW} ${Math.round(height * 0.05)} ${cx + archW} ${Math.round(height * 0.24)} L ${cx + archW} ${height}" fill="none" stroke="url(#goldFoil)" stroke-width="6" stroke-opacity="0.65" />
  <path d="M ${cx - archW + 14} ${height} L ${cx - archW + 14} ${Math.round(height * 0.25)} Q ${cx - archW + 14} ${Math.round(height * 0.07)} ${cx} ${Math.round(height * 0.045)} Q ${cx + archW - 14} ${Math.round(height * 0.07)} ${cx + archW - 14} ${Math.round(height * 0.25)} L ${cx + archW - 14} ${height}" fill="none" stroke="#FDE68A" stroke-width="1.5" stroke-opacity="0.45" />

  <!-- Marigold Toran & Hanging Temple Bells -->
  ${drawMarigoldToran(width, Math.round(height * 0.02), 14)}
  ${bell(Math.round(width * 0.14), Math.round(height * 0.18))}
  ${bell(Math.round(width * 0.86), Math.round(height * 0.18))}

  <!-- Revered Mata Lakshmi Seated on Lotus Shrine -->
  <g>
    ${flicker}
    ${drawMataLakshmiEmblem(cx, Math.round(height * 0.315), shrineScale)}
  </g>

  <!-- Bottom Temple Diyas & Corner Lotuses -->
  ${drawDiya(Math.round(width * 0.11), Math.round(height * 0.875), 1.1)}
  ${drawDiya(Math.round(width * 0.2), Math.round(height * 0.885), 0.85)}
  ${drawDiya(Math.round(width * 0.8), Math.round(height * 0.885), 0.85)}
  ${drawDiya(Math.round(width * 0.89), Math.round(height * 0.875), 1.1)}
  ${drawLotus(Math.round(width * 0.07), Math.round(height * 0.84), 0.45)}
  ${drawLotus(Math.round(width * 0.93), Math.round(height * 0.84), 0.45)}
  `;
}

function drawGaneshTempleScene(width: number, height: number): string {
  const cx = Math.round(width / 2);
  const s = Math.min(width / 880, height / 1100) * 1.1;
  return `
  <defs>
    <radialGradient id="ganeshAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FDE047" stop-opacity="0.7" />
      <stop offset="55%" stop-color="#F97316" stop-opacity="0.25" />
      <stop offset="100%" stop-color="#5C1808" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  ${drawMarigoldToran(width, Math.round(height * 0.02), 14)}
  <g transform="translate(${cx}, ${Math.round(height * 0.32)}) scale(${s})">
    <circle cx="0" cy="0" r="118" fill="url(#ganeshAura)" />
    <circle cx="0" cy="0" r="78" fill="none" stroke="url(#goldFoil)" stroke-width="3" />
    ${drawLotus(0, 74, 1.35)}
    <!-- Stylized Traditional Lord Ganesha Crest -->
    <path d="M -52 -10 C -72 -42 -42 -68 -18 -46 C 0 -58 0 -58 18 -46 C 42 -68 72 -42 52 -10 C 42 12 24 14 14 4 C 14 34 38 44 26 56 C 14 66 -8 58 -10 38 C -12 18 -6 10 -12 2 C -26 14 -42 10 -52 -10 Z" fill="url(#goldFoil)" stroke="#7C2D12" stroke-width="2" />
    <path d="M -18 -44 L 0 -86 L 18 -44 Z" fill="url(#goldFoil)" stroke="#7C2D12" stroke-width="1.8" />
    <path d="M -6 -32 Q 0 -28 6 -32" fill="none" stroke="#B91C1C" stroke-width="2.6" />
    <circle cx="0" cy="-38" r="3" fill="#DC2626" />
  </g>
  ${drawDiya(Math.round(width * 0.12), Math.round(height * 0.875), 1.1)}
  ${drawDiya(Math.round(width * 0.88), Math.round(height * 0.875), 1.1)}
  ${drawLotus(Math.round(width * 0.23), Math.round(height * 0.885), 0.42)}
  ${drawLotus(Math.round(width * 0.77), Math.round(height * 0.885), 0.42)}
  `;
}

function drawHoliColorsScene(width: number, height: number): string {
  const splashes: Array<[number, number, number, string, number]> = [
    [0.06, 0.14, 0.24, '#EC4899', 0.45],
    [0.94, 0.16, 0.26, '#FACC15', 0.5],
    [0.12, 0.4, 0.2, '#0D9488', 0.34],
    [0.9, 0.44, 0.22, '#8B5CF6', 0.34],
    [0.1, 0.78, 0.26, '#F97316', 0.46],
    [0.9, 0.76, 0.25, '#EC4899', 0.42],
    [0.5, 0.25, 0.18, '#FDE047', 0.32],
  ];
  const colorClouds = splashes
    .map(
      ([px, py, pr, clr, op]) =>
        `<circle cx="${Math.round(width * px)}" cy="${Math.round(height * py)}" r="${Math.round(Math.min(width, height) * pr)}" fill="${clr}" fill-opacity="${op}" />`,
    )
    .join('\n');

  const buntingColors = ['#EC4899', '#FACC15', '#0D9488', '#F97316', '#8B5CF6'];
  const bunting = Array.from({ length: 10 })
    .map((_, i) => {
      const x1 = (width / 10) * i;
      const x2 = x1 + width / 10;
      const sag = Math.sin((i / 9) * Math.PI) * 32;
      return `<polygon points="${x1},${sag * 0.4} ${x2},${sag * 0.4} ${(x1 + x2) / 2},${sag * 0.4 + 46}" fill="${buntingColors[i % buntingColors.length]}" fill-opacity="0.88" />`;
    })
    .join('\n');

  const droplets = Array.from({ length: 24 })
    .map((_, i) => {
      const angle = (i / 24) * Math.PI * 2;
      const rad = Math.min(width, height) * (0.28 + (i % 3) * 0.12);
      const dx = Math.round(width / 2 + Math.cos(angle) * rad);
      const dy = Math.round(height * 0.5 + Math.sin(angle) * rad);
      return `<circle cx="${dx}" cy="${dy}" r="${4 + (i % 4) * 2}" fill="${buntingColors[i % buntingColors.length]}" fill-opacity="0.6" />`;
    })
    .join('\n');

  return `
  <defs>
    <filter id="gulalSoft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="28" />
    </filter>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  <g filter="url(#gulalSoft)">
    ${colorClouds}
  </g>
  ${droplets}
  ${bunting}
  `;
}

function drawEidCrescentScene(width: number, height: number): string {
  const cx = Math.round(width / 2);
  const moonX = Math.round(width * 0.5);
  const moonY = Math.round(height * 0.31);
  const moonR = Math.round(Math.min(width, height) * 0.11);
  const lantern = (x: number, y: number, sc: number) => `
    <g transform="translate(${x},${y}) scale(${sc})">
      <line x1="0" y1="-90" x2="0" y2="0" stroke="#F6CE58" stroke-width="2" />
      <path d="M -14 10 L 14 10 L 18 32 L 10 50 L -10 50 L -18 32 Z" fill="#FDE68A" fill-opacity="0.9" stroke="#92400E" stroke-width="1.8" />
      <circle cx="0" cy="30" r="7" fill="#FFFFFF" fill-opacity="0.65" />
      <path d="M -8 50 L 8 50 L 0 60 Z" fill="#D97706" />
    </g>`;

  return `
  <defs>
    <mask id="eidCrescentMask">
      <rect width="${width}" height="${height}" fill="#FFFFFF" />
      <circle cx="${moonX + Math.round(moonR * 0.34)}" cy="${moonY - Math.round(moonR * 0.08)}" r="${Math.round(moonR * 0.88)}" fill="#000000" />
    </mask>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  ${[0.12, 0.25, 0.38, 0.65, 0.78, 0.9]
    .map((sx, i) => `<circle cx="${Math.round(width * sx)}" cy="${Math.round(height * (0.08 + (i % 3) * 0.08))}" r="${1.5 + (i % 2)}" fill="#FEF9C3" fill-opacity="0.85" />`)
    .join('')}
  <!-- Transparent Golden Crescent Moon & Star -->
  <circle cx="${moonX}" cy="${moonY}" r="${Math.round(moonR * 1.9)}" fill="url(#moonHalo)" />
  <circle cx="${moonX}" cy="${moonY}" r="${moonR}" fill="url(#goldFoil)" mask="url(#eidCrescentMask)" />
  ${sparkle4(moonX + Math.round(moonR * 0.56), moonY - Math.round(moonR * 0.26), 16, '#FFF7C2')}
  <!-- Mughal Arch Frame & Pierced Fanoos Lanterns -->
  <path d="M ${Math.round(width * 0.08)} ${height} L ${Math.round(width * 0.08)} ${Math.round(height * 0.28)} Q ${cx} ${Math.round(height * 0.03)} ${Math.round(width * 0.92)} ${Math.round(height * 0.28)} L ${Math.round(width * 0.92)} ${height}" fill="none" stroke="url(#goldFoil)" stroke-width="3" stroke-opacity="0.6" />
  ${lantern(Math.round(width * 0.18), Math.round(height * 0.34), 1.0)}
  ${lantern(Math.round(width * 0.82), Math.round(height * 0.34), 1.0)}
  ${lantern(Math.round(width * 0.29), Math.round(height * 0.24), 0.72)}
  ${lantern(Math.round(width * 0.71), Math.round(height * 0.24), 0.72)}
  `;
}

function drawGudiPadwaScene(width: number, height: number): string {
  const cx = Math.round(width / 2);
  const drawGudi = (gx: number, gy: number, tiltDeg: number) => `
    <g transform="translate(${gx},${gy}) rotate(${tiltDeg})">
      <line x1="0" y1="0" x2="0" y2="260" stroke="#78350F" stroke-width="10" stroke-linecap="round" />
      <path d="M -38 22 Q 0 10 38 22 L 46 120 Q 0 100 -46 120 Z" fill="#15803D" stroke="#FACC15" stroke-width="3" />
      <path d="M -42 98 Q 0 82 42 98" fill="none" stroke="#FDE047" stroke-width="4" />
      <path d="M -22 14 C -26 -14 -14 -28 0 -28 C 14 -28 26 -14 22 14 Z" fill="url(#goldFoil)" stroke="#78350F" stroke-width="1.5" />
      <circle cx="-18" cy="24" r="7" fill="#F97316" />
      <circle cx="0" cy="28" r="7" fill="#FACC15" />
      <circle cx="18" cy="24" r="7" fill="#F97316" />
    </g>`;

  return `
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  <circle cx="${cx}" cy="${Math.round(height * 0.29)}" r="${Math.round(Math.min(width, height) * 0.22)}" fill="url(#moonHalo)" />
  ${drawMarigoldToran(width, Math.round(height * 0.02), 14)}
  ${drawGudi(Math.round(width * 0.2), Math.round(height * 0.26), -12)}
  ${drawGudi(Math.round(width * 0.8), Math.round(height * 0.26), 12)}
  ${drawDiya(Math.round(width * 0.14), Math.round(height * 0.875), 1.0)}
  ${drawDiya(Math.round(width * 0.86), Math.round(height * 0.875), 1.0)}
  `;
}

function drawBirthdayGalaScene(width: number, height: number): string {
  const balloon = (x: number, y: number, r: number, clr: string) => `
    <g>
      <path d="M ${x} ${y + r * 1.15} Q ${x - 8} ${y + r * 1.9} ${x + 4} ${y + r * 2.5}" fill="none" stroke="#FDE68A" stroke-opacity="0.65" stroke-width="1.5" />
      <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${Math.round(r * 1.18)}" fill="${clr}" stroke="#FFF7ED" stroke-width="1.2" stroke-opacity="0.55" />
      <ellipse cx="${x - r * 0.3}" cy="${y - r * 0.35}" rx="${Math.round(r * 0.22)}" ry="${Math.round(r * 0.32)}" fill="#FFFFFF" fill-opacity="0.32" />
    </g>`;

  const flags = ['#FDE047', '#F472B6', '#FB923C', '#FFFFFF'];
  const bunting = Array.from({ length: 12 })
    .map((_, i) => {
      const x1 = (width / 12) * i;
      const x2 = x1 + width / 12;
      const sag = Math.sin((i / 11) * Math.PI) * 34;
      return `<polygon points="${x1},${sag * 0.45} ${x2},${sag * 0.45} ${(x1 + x2) / 2},${sag * 0.45 + 36}" fill="${flags[i % flags.length]}" fill-opacity="0.88" />`;
    })
    .join('\n');

  return `
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  ${bunting}
  ${balloon(Math.round(width * 0.14), Math.round(height * 0.28), 34, '#F59E0B')}
  ${balloon(Math.round(width * 0.22), Math.round(height * 0.35), 26, '#EC4899')}
  ${balloon(Math.round(width * 0.86), Math.round(height * 0.27), 34, '#FDE047')}
  ${balloon(Math.round(width * 0.78), Math.round(height * 0.35), 26, '#FB7185')}
  ${sparkle4(Math.round(width * 0.34), Math.round(height * 0.25), 11, '#FEF08A')}
  ${sparkle4(Math.round(width * 0.67), Math.round(height * 0.22), 10, '#FBCFE8')}
  `;
}

function drawAnniversaryScene(width: number, height: number): string {
  const cx = Math.round(width / 2);
  const ry = Math.round(height * 0.32);
  const rose = (x: number, y: number, r: number) => `
    <g>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#9F1239" />
      <circle cx="${x}" cy="${y}" r="${Math.round(r * 0.72)}" fill="#E11D48" />
      <circle cx="${x}" cy="${y}" r="${Math.round(r * 0.42)}" fill="#FDA4AF" />
    </g>`;

  return `
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  <circle cx="${cx}" cy="${ry}" r="${Math.round(Math.min(width, height) * 0.24)}" fill="url(#moonHalo)" />
  <!-- Intertwined Golden Wedding Rings -->
  <circle cx="${cx - 34}" cy="${ry}" r="48" fill="none" stroke="url(#goldFoil)" stroke-width="8" />
  <circle cx="${cx + 34}" cy="${ry}" r="48" fill="none" stroke="#FBCFE8" stroke-width="7" />
  ${sparkle4(cx, ry - 48, 12, '#FFFBEB')}
  <!-- Corner Rose Clusters -->
  ${rose(Math.round(width * 0.08), Math.round(height * 0.87), 24)}
  ${rose(Math.round(width * 0.14), Math.round(height * 0.89), 18)}
  ${rose(Math.round(width * 0.92), Math.round(height * 0.87), 24)}
  ${rose(Math.round(width * 0.86), Math.round(height * 0.89), 18)}
  `;
}

function drawNewYearFireworksScene(width: number, height: number): string {
  const firework = (fx: number, fy: number, r: number, clr: string) => {
    const rays = Array.from({ length: 18 })
      .map((_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const x1 = fx + Math.cos(a) * (r * 0.22);
        const y1 = fy + Math.sin(a) * (r * 0.22);
        const x2 = fx + Math.cos(a) * r;
        const y2 = fy + Math.sin(a) * r;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${clr}" stroke-width="2" stroke-opacity="0.88" />
        <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="2.8" fill="#FFFFFF" />`;
      })
      .join('');
    return `<g>${rays}</g>`;
  };
  return `
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  ${firework(Math.round(width * 0.2), Math.round(height * 0.24), Math.round(width * 0.13), '#FDE047')}
  ${firework(Math.round(width * 0.81), Math.round(height * 0.22), Math.round(width * 0.14), '#FACC15')}
  ${firework(Math.round(width * 0.34), Math.round(height * 0.37), Math.round(width * 0.08), '#CBD5E1')}
  ${firework(Math.round(width * 0.72), Math.round(height * 0.39), Math.round(width * 0.085), '#FDE68A')}
  `;
}

function drawEmeraldThankYouScene(width: number, height: number): string {
  const leaf = (x: number, y: number, ang: number, sc: number) =>
    `<path d="M 0 0 Q 18 -20 0 -46 Q -18 -20 0 0 Z" transform="translate(${x},${y}) rotate(${ang}) scale(${sc})" fill="#10B981" fill-opacity="0.4" stroke="#A7F3D0" stroke-width="1" />`;
  return `
  <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
  <circle cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.32)}" r="${Math.round(Math.min(width, height) * 0.26)}" fill="url(#moonHalo)" />
  ${leaf(Math.round(width * 0.1), Math.round(height * 0.18), 42, 1.3)}
  ${leaf(Math.round(width * 0.14), Math.round(height * 0.27), 64, 1.0)}
  ${leaf(Math.round(width * 0.9), Math.round(height * 0.18), -42, 1.3)}
  ${leaf(Math.round(width * 0.86), Math.round(height * 0.27), -64, 1.0)}
  ${drawLotus(Math.round(width * 0.1), Math.round(height * 0.86), 0.58)}
  ${drawLotus(Math.round(width * 0.9), Math.round(height * 0.86), 0.58)}
  ${sparkle4(Math.round(width * 0.24), Math.round(height * 0.2), 9, '#FEF08A')}
  ${sparkle4(Math.round(width * 0.77), Math.round(height * 0.22), 9, '#A7F3D0')}
  `;
}

export function renderEventSceneSvg(
  width: number,
  height: number,
  theme: EditorialTheme,
  isAnimatedVideo: boolean,
): string {
  switch (theme.motif) {
    case 'independence_flag':
      return drawIndependenceFlagScene(width, height, isAnimatedVideo);
    case 'lakshmi_poojan':
      return drawLakshmiPoojanScene(width, height, isAnimatedVideo);
    case 'ganesh_temple':
      return drawGaneshTempleScene(width, height);
    case 'holi_colors':
      return drawHoliColorsScene(width, height);
    case 'eid_crescent':
      return drawEidCrescentScene(width, height);
    case 'gudi_padwa':
      return drawGudiPadwaScene(width, height);
    case 'birthday_gala':
      return drawBirthdayGalaScene(width, height);
    case 'anniversary_romance':
      return drawAnniversaryScene(width, height);
    case 'new_year_fireworks':
      return drawNewYearFireworksScene(width, height);
    case 'thank_you_botanical':
      return drawEmeraldThankYouScene(width, height);
    default:
      return `
      <rect width="${width}" height="${height}" fill="url(#skyGrad)" />
      <circle cx="${Math.round(width * 0.8)}" cy="${Math.round(height * 0.22)}" r="${Math.round(Math.min(width, height) * 0.16)}" fill="url(#moonHalo)" />
      ${sparkle4(Math.round(width * 0.18), Math.round(height * 0.16), 11)}
      ${sparkle4(Math.round(width * 0.84), Math.round(height * 0.34), 10)}
      ${drawDiya(Math.round(width * 0.12), Math.round(height * 0.875), 0.95)}
      ${drawDiya(Math.round(width * 0.88), Math.round(height * 0.875), 0.95)}
      `;
  }
}
