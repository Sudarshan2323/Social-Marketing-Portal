import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { calculateCampaignAllocation } from '../shared/currency.js';
import type {
  BusinessCategoryEntity,
  BusinessEntity,
  CampaignEntity,
  LocationEntity,
  OccasionEntity,
  PostEntity,
  SubscriptionPlanEntity,
  TemplateEntity,
  UserEntity,
} from '../shared/types.js';
import { buildPostSlug, db } from '../store/memoryStore.js';
import { LOCAL_UPLOADS_DIR } from '../modules/storage/storage.service.js';
import { recomputeWalletFromRewards } from '../modules/rewards/rewards.service.js';

function buildSeedPosterSvg(headline: string, badge: string, body: string, primary: string, bg: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900">
  <rect width="900" height="900" fill="${bg}" />
  <rect x="42" y="42" width="816" height="816" rx="28" fill="none" stroke="${primary}" stroke-opacity="0.25" stroke-width="3" />
  <circle cx="450" cy="270" r="130" fill="${primary}" fill-opacity="0.12" />
  <circle cx="450" cy="270" r="70" fill="${primary}" fill-opacity="0.2" />
  <rect x="230" y="90" width="440" height="52" rx="26" fill="${primary}" />
  <text x="450" y="124" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${badge}</text>
  <text x="450" y="490" text-anchor="middle" font-family="Georgia, serif" font-size="54" font-weight="700" fill="#111827">${headline}</text>
  <text x="450" y="555" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#4B5563">${body}</text>
  <text x="450" y="810" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="${primary}">NANO BANANA 3 STUDIO • PRACHARSETU</text>
</svg>`;
}

export async function seedDatabase(): Promise<void> {
  db.reset();
  const now = new Date().toISOString();

  // 1. Locations: India -> States -> Districts -> Cities
  const locations: LocationEntity[] = [
    { id: 'loc_in', name: 'India', slug: 'india', level: 'country', parentId: null, countryCode: 'IN', stateId: null, districtId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_mh', name: 'Maharashtra', slug: 'maharashtra', level: 'state', parentId: 'loc_in', countryCode: 'IN', stateId: null, districtId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_ka', name: 'Karnataka', slug: 'karnataka', level: 'state', parentId: 'loc_in', countryCode: 'IN', stateId: null, districtId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_dl', name: 'Delhi', slug: 'delhi', level: 'state', parentId: 'loc_in', countryCode: 'IN', stateId: null, districtId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_gj', name: 'Gujarat', slug: 'gujarat', level: 'state', parentId: 'loc_in', countryCode: 'IN', stateId: null, districtId: null, isActive: true, createdAt: now, updatedAt: now },

    { id: 'loc_mh_pune', name: 'Pune', slug: 'pune-district', level: 'district', parentId: 'loc_mh', countryCode: 'IN', stateId: 'loc_mh', districtId: null, talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_mh_mumbai', name: 'Mumbai Suburban', slug: 'mumbai-suburban', level: 'district', parentId: 'loc_mh', countryCode: 'IN', stateId: 'loc_mh', districtId: null, talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_ka_blr', name: 'Bengaluru Urban', slug: 'bengaluru-urban', level: 'district', parentId: 'loc_ka', countryCode: 'IN', stateId: 'loc_ka', districtId: null, talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_dl_new', name: 'New Delhi', slug: 'new-delhi-district', level: 'district', parentId: 'loc_dl', countryCode: 'IN', stateId: 'loc_dl', districtId: null, talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_gj_amd', name: 'Ahmedabad', slug: 'ahmedabad-district', level: 'district', parentId: 'loc_gj', countryCode: 'IN', stateId: 'loc_gj', districtId: null, talukaId: null, isActive: true, createdAt: now, updatedAt: now },

    { id: 'loc_tal_haveli', name: 'Haveli', slug: 'haveli-taluka', level: 'taluka', parentId: 'loc_mh_pune', countryCode: 'IN', stateId: 'loc_mh', districtId: 'loc_mh_pune', talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_tal_mulshi', name: 'Mulshi', slug: 'mulshi-taluka', level: 'taluka', parentId: 'loc_mh_pune', countryCode: 'IN', stateId: 'loc_mh', districtId: 'loc_mh_pune', talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_tal_blr_s', name: 'Bengaluru South', slug: 'bengaluru-south-taluka', level: 'taluka', parentId: 'loc_ka_blr', countryCode: 'IN', stateId: 'loc_ka', districtId: 'loc_ka_blr', talukaId: null, isActive: true, createdAt: now, updatedAt: now },

    { id: 'loc_city_pune', name: 'Pune City', slug: 'pune-city', level: 'city', parentId: 'loc_tal_haveli', countryCode: 'IN', stateId: 'loc_mh', districtId: 'loc_mh_pune', talukaId: 'loc_tal_haveli', isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_city_pcmc', name: 'Pimpri-Chinchwad', slug: 'pimpri-chinchwad', level: 'city', parentId: 'loc_tal_haveli', countryCode: 'IN', stateId: 'loc_mh', districtId: 'loc_mh_pune', talukaId: 'loc_tal_haveli', isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_city_bandra', name: 'Bandra / Mumbai', slug: 'mumbai', level: 'city', parentId: 'loc_mh_mumbai', countryCode: 'IN', stateId: 'loc_mh', districtId: 'loc_mh_mumbai', talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_city_blr', name: 'Bengaluru', slug: 'bengaluru', level: 'city', parentId: 'loc_tal_blr_s', countryCode: 'IN', stateId: 'loc_ka', districtId: 'loc_ka_blr', talukaId: 'loc_tal_blr_s', isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_city_delhi', name: 'New Delhi', slug: 'new-delhi', level: 'city', parentId: 'loc_dl_new', countryCode: 'IN', stateId: 'loc_dl', districtId: 'loc_dl_new', talukaId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'loc_city_amd', name: 'Ahmedabad City', slug: 'ahmedabad-city', level: 'city', parentId: 'loc_gj_amd', countryCode: 'IN', stateId: 'loc_gj', districtId: 'loc_gj_amd', talukaId: null, isActive: true, createdAt: now, updatedAt: now },
  ];
  for (const loc of locations) db.state.locations.set(loc.id, loc);

  // 2. Business Categories
  const categories: BusinessCategoryEntity[] = [
    { id: 'cat_retail', name: 'Retail & Jewellery', slug: 'retail-jewellery', description: 'Local boutiques, gold & festive collections', isActive: true, createdAt: now },
    { id: 'cat_food', name: 'Food & Sweets', slug: 'food-sweets', description: 'Mithai shops, bakeries, cafes and restaurants', isActive: true, createdAt: now },
    { id: 'cat_electronics', name: 'Electronics & Appliances', slug: 'electronics-appliances', description: 'Mobile stores, home appliances and tech', isActive: true, createdAt: now },
    { id: 'cat_wellness', name: 'Health & Wellness', slug: 'health-wellness', description: 'Salons, clinics, gyms and Ayurveda', isActive: true, createdAt: now },
    { id: 'cat_edu', name: 'Education & Coaching', slug: 'education-coaching', description: 'Institutes, skill academies and courses', isActive: true, createdAt: now },
  ];
  for (const cat of categories) db.state.businessCategories.set(cat.id, cat);

  // 3. Occasions (Dynamic, Admin-configurable)
  const occasions: OccasionEntity[] = [
    { id: 'occ_diwali', name: 'Diwali & Lakshmi Pooja', slug: 'diwali-lakshmi-pooja', category: 'festival', description: 'Festival of lights festive wishes & greetings', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_thank_you', name: 'Thank You', slug: 'thank-you', category: 'custom', description: 'Heartfelt appreciation & gratitude posters', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_birthday', name: 'Birthday', slug: 'birthday', category: 'custom', description: 'Joyful birthday wishes and celebration cards', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_ganesh', name: 'Ganesh Chaturthi', slug: 'ganesh-chaturthi', category: 'festival', description: 'Auspicious festive greetings across communities', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_gudi', name: 'Gudi Padwa', slug: 'gudi-padwa', category: 'festival', description: 'Marathi New Year & spring wishes', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_holi', name: 'Holi', slug: 'holi', category: 'festival', description: 'Festival of colours celebrations & greetings', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_eid', name: 'Eid', slug: 'eid', category: 'festival', description: 'Eid Mubarak greetings & community celebration', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_xmas', name: 'Christmas', slug: 'christmas', category: 'festival', description: 'Holiday greetings & festive celebration', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_ind', name: 'Independence Day', slug: 'independence-day', category: 'national', description: '15 August patriotic wishes', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_rep', name: 'Republic Day', slug: 'republic-day', category: 'national', description: '26 January Republic Day wishes', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_ny', name: 'New Year', slug: 'new-year', category: 'seasonal', description: 'New Year wishes & fresh beginnings', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
    { id: 'occ_anniv', name: 'Anniversary', slug: 'anniversary', category: 'business_milestone', description: 'Celebrate personal & milestone anniversaries', startsAt: null, endsAt: null, isActive: true, createdAt: now, updatedAt: now },
  ];
  for (const occ of occasions) db.state.occasions.set(occ.id, occ);

  // 4. Optional Style Inspiration Templates (not mandatory or limiting)
  const templates: TemplateEntity[] = [
    {
      id: 'tpl_diwali_gold',
      title: 'Diwali Diyas & Marigold Warmth',
      occasionId: 'occ_diwali',
      category: 'Festival',
      outputTypes: ['image_standard', 'image_premium', 'video_short'],
      dimensions: ['1:1', '4:5', '9:16'],
      themeColors: { primary: '#B45309', secondary: '#FFF7ED', accent: '#E11D48', text: '#111827' },
      defaultHeadline: 'Shubh Deepavali',
      defaultOfferText: 'Warm Festive Wishes',
      defaultCta: 'Share Greeting',
      promptTemplate: 'Warm brass diyas and marigold celebration greeting poster',
      isPremium: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_thankyou_floral',
      title: 'Heartfelt Botanical Thank You',
      occasionId: 'occ_thank_you',
      category: 'Appreciation',
      outputTypes: ['image_standard', 'image_premium', 'video_short'],
      dimensions: ['1:1', '4:5'],
      themeColors: { primary: '#0F766E', secondary: '#FFFBF5', accent: '#E11D48', text: '#111827' },
      defaultHeadline: 'Heartfelt Thank You',
      defaultOfferText: 'With Gratitude',
      defaultCta: 'Send Thanks',
      promptTemplate: 'Minimalist cream stationery thank you poster with emerald botanicals',
      isPremium: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const tpl of templates) db.state.templates.set(tpl.id, tpl);

  // 5. Subscription Plans: Exact ₹1 = 1 Token parity
  const plans: SubscriptionPlanEntity[] = [
    {
      id: 'plan_starter',
      code: 'STARTER',
      name: 'Starter',
      description: 'Ideal for individuals & neighbourhood creators generating festive posters.',
      pricePaise: 19900,
      billingCycleDays: 30,
      monthlyTokens: 199, // ₹199 = 199 Tokens
      rolloverPolicy: 'expire',
      features: [
        '199 AI Tokens (₹1 = 1 Token)',
        '7 Standard Nano Banana 3 images (25 tok) or 3 HQ (50 tok)',
        'Wishing & Thank-You posters without description',
        'Unused tokens expire on cycle end',
      ],
      isEnterpriseCustom: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_growth',
      code: 'GROWTH',
      name: 'Growth',
      description: 'For active creators and regional campaigns generating images and short videos.',
      pricePaise: 49900,
      billingCycleDays: 30,
      monthlyTokens: 499, // ₹499 = 499 Tokens
      rolloverPolicy: 'rollover',
      features: [
        '499 AI Tokens (₹1 = 1 Token)',
        '19 Standard images or 9 High Quality Nano Banana 3 images',
        'Supports Nano Banana 3 Short Video (100 tok)',
        'Unused tokens roll over for 1 cycle',
      ],
      isEnterpriseCustom: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_pro',
      code: 'CREATOR_PRO',
      name: 'Creator Pro',
      description: 'High-volume Nano Banana 3 studio credits for frequent posters, videos, and launches.',
      pricePaise: 99900,
      billingCycleDays: 30,
      monthlyTokens: 999, // ₹999 = 999 Tokens
      rolloverPolicy: 'rollover',
      features: [
        '999 AI Tokens (₹1 = 1 Token)',
        '39 Standard images or 19 High Quality images or 9 Videos',
        'Priority payment validation & approval',
        'Unused tokens roll over',
      ],
      isEnterpriseCustom: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const plan of plans) db.state.subscriptionPlans.set(plan.id, plan);

  // 6. Demo Users (Individual handles + token balances)
  const passwordHash = await bcrypt.hash('Demo@1234', 8);

  const users: UserEntity[] = [
    {
      id: 'usr_admin',
      name: 'Ananya Deshmukh (Demo Super Admin)',
      handle: 'ananya.deshmukh',
      email: 'admin@pracharsetu.in',
      phone: '9800000001',
      passwordHash,
      role: 'admin',
      status: 'active',
      phoneVerified: true,
      emailVerified: true,
      avatarUrl: null,
      bio: 'Platform operations & moderation lead',
      referralCode: 'PSADMIN001',
      tokenBalance: 500,
      activeSubscriptionId: null,
      preferredLocation: { countryId: 'loc_in', stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune', label: 'Pune City, Pune, Maharashtra' },
      consentMarketing: true,
      consentTermsAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_biz_1',
      name: 'Rajesh Joshi (Demo Business)',
      handle: 'rajesh.joshi',
      email: 'business@pracharsetu.in',
      phone: '9800000002',
      passwordHash,
      role: 'business',
      status: 'active',
      phoneVerified: true,
      emailVerified: true,
      avatarUrl: null,
      bio: 'Creator & regional commerce partner in Pune',
      referralCode: 'PSBIZ00001',
      tokenBalance: 499,
      activeSubscriptionId: 'sub_demo_1',
      preferredLocation: { countryId: 'loc_in', stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune', label: 'Pune City, Pune, Maharashtra' },
      consentMarketing: true,
      consentTermsAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_biz_2',
      name: 'Meera Nair (Demo Business 2)',
      handle: 'meera.nair',
      email: 'business2@pracharsetu.in',
      phone: '9800000004',
      passwordHash,
      role: 'business',
      status: 'active',
      phoneVerified: true,
      emailVerified: true,
      avatarUrl: null,
      bio: 'Handloom & festive greeting curator in Bengaluru',
      referralCode: 'PSBIZ00002',
      tokenBalance: 199,
      activeSubscriptionId: 'sub_demo_2',
      preferredLocation: { countryId: 'loc_in', stateId: 'loc_ka', districtId: 'loc_ka_blr', cityId: 'loc_city_blr', label: 'Bengaluru, Bengaluru Urban, Karnataka' },
      consentMarketing: true,
      consentTermsAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_pub_1',
      name: 'Aarav Kulkarni (Demo Public User)',
      handle: 'aarav.kulkarni',
      email: 'user@pracharsetu.in',
      phone: '9800000003',
      passwordHash,
      role: 'public',
      status: 'active',
      phoneVerified: true,
      emailVerified: true,
      avatarUrl: null,
      bio: 'Sharing festive greetings & neighbourhood discoveries in Pune',
      referralCode: 'PSPUB00001',
      tokenBalance: 0,
      activeSubscriptionId: null,
      preferredLocation: { countryId: 'loc_in', stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune', label: 'Pune City, Pune, Maharashtra' },
      consentMarketing: true,
      consentTermsAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const user of users) {
    db.state.users.set(user.id, user);
    recomputeWalletFromRewards(db.state, user.id);
  }

  // 7. Demo Businesses
  const businesses: BusinessEntity[] = [
    {
      id: 'biz_demo_1',
      ownerUserId: 'usr_biz_1',
      name: 'Kesar Heritage Mithai (Demo)',
      categoryId: 'cat_food',
      categoryName: 'Food & Sweets',
      description: 'Handcrafted festive mithai, dry-fruit hampers & Bakarwadi in Pune.',
      logoUrl: null,
      contactEmail: 'business@pracharsetu.in',
      contactPhone: '9800000002',
      websiteUrl: 'https://example.com/kesar-mithai',
      addressLine: 'FC Road, Deccan Gymkhana, Pune 411004',
      location: { countryId: 'loc_in', stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune', label: 'Pune City, Pune, Maharashtra' },
      geoCoordinates: { lat: 18.5204, lng: 73.8567 },
      serviceLocationIds: ['loc_city_pune', 'loc_city_pcmc'],
      brandAssets: [],
      verificationStatus: 'verified',
      tokenBalance: 499,
      walletBalancePaise: 0,
      activeSubscriptionId: 'sub_demo_1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'biz_demo_2',
      ownerUserId: 'usr_biz_2',
      name: 'Namma Silk Looms (Demo)',
      categoryId: 'cat_retail',
      categoryName: 'Retail & Jewellery',
      description: 'Pure handloom Mysore & Kanchipuram festive sarees in Bengaluru.',
      logoUrl: null,
      contactEmail: 'business2@pracharsetu.in',
      contactPhone: '9800000004',
      websiteUrl: 'https://example.com/namma-silk',
      addressLine: 'Jayanagar 4th Block, Bengaluru 560011',
      location: { countryId: 'loc_in', stateId: 'loc_ka', districtId: 'loc_ka_blr', cityId: 'loc_city_blr', label: 'Bengaluru, Bengaluru Urban, Karnataka' },
      geoCoordinates: { lat: 12.9716, lng: 77.5946 },
      serviceLocationIds: ['loc_city_blr'],
      brandAssets: [],
      verificationStatus: 'verified',
      tokenBalance: 199,
      walletBalancePaise: 0,
      activeSubscriptionId: 'sub_demo_2',
      createdAt: now,
      updatedAt: now,
    },
  ];
  for (const biz of businesses) db.state.businesses.set(biz.id, biz);

  db.state.businessSubscriptions.set('sub_demo_1', {
    id: 'sub_demo_1',
    accountType: 'business',
    userId: 'usr_biz_1',
    businessId: 'biz_demo_1',
    planId: 'plan_growth',
    planName: 'Growth',
    status: 'active',
    pricePaise: 49900,
    tokensAllocated: 499,
    rolloverPolicy: 'rollover',
    paymentValidationStatus: 'validated',
    paymentMethod: 'sandbox',
    paymentReference: 'DEMO-SEED-VALIDATED',
    validatedAt: now,
    approvedByAdminId: 'usr_admin',
    approvedAt: now,
    rejectionReason: null,
    startsAt: now,
    expiresAt: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
    cancelledAt: null,
    paymentId: null,
    createdAt: now,
    updatedAt: now,
  });

  db.state.businessSubscriptions.set('sub_demo_2', {
    id: 'sub_demo_2',
    accountType: 'business',
    userId: 'usr_biz_2',
    businessId: 'biz_demo_2',
    planId: 'plan_starter',
    planName: 'Starter',
    status: 'active',
    pricePaise: 19900,
    tokensAllocated: 199,
    rolloverPolicy: 'expire',
    paymentValidationStatus: 'validated',
    paymentMethod: 'sandbox',
    paymentReference: 'DEMO-SEED-VALIDATED-2',
    validatedAt: now,
    approvedByAdminId: 'usr_admin',
    approvedAt: now,
    rejectionReason: null,
    startsAt: now,
    expiresAt: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
    cancelledAt: null,
    paymentId: null,
    createdAt: now,
    updatedAt: now,
  });

  db.state.tokenTransactions.push({
    id: 'ttx_demo_1',
    businessId: 'biz_demo_1',
    userId: 'usr_biz_1',
    type: 'credit_subscription',
    amount: 499,
    balanceAfter: 499,
    referenceType: 'subscription',
    referenceId: 'sub_demo_1',
    reason: 'Demo Growth plan validated (+499 tokens at ₹1 = 1 token)',
    actorUserId: 'system',
    createdAt: now,
  });

  // 8. Ensure SVG fallback files exist alongside real Nano Banana JPGs
  const seedDir = path.join(LOCAL_UPLOADS_DIR, 'seed');
  await fs.mkdir(seedDir, { recursive: true });
  await fs.writeFile(
    path.join(seedDir, 'thank-you-card.svg'),
    buildSeedPosterSvg('Heartfelt Thank You', 'THANK YOU • GRATITUDE', 'Grateful for your warmth and support every single day.', '#0F766E', '#FFFBF5'),
    'utf8',
  );
  await fs.writeFile(
    path.join(seedDir, 'ganesh-wishing.svg'),
    buildSeedPosterSvg('Ganpati Bappa Morya', 'GANESH CHATURTHI • WISHES', 'Wishing wisdom, peace, and joyful celebrations at home.', '#BE123C', '#FFFBEB'),
    'utf8',
  );

  // 9. Demo Active Campaigns + Individual-Identity Instagram Feed Posts
  const futureEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const alloc1000 = calculateCampaignAllocation(100000, db.state.platformSettings.campaignAllocationPercents);
  const alloc2000 = calculateCampaignAllocation(200000, db.state.platformSettings.campaignAllocationPercents);

  const demoCampaigns: CampaignEntity[] = [
    {
      id: 'cmp_demo_pune',
      businessId: 'biz_demo_1',
      ownerUserId: 'usr_biz_1',
      title: 'Shubh Deepavali Celebration & Hamper Share (Demo)',
      description: 'Shubh Deepavali from Rajesh in Pune. Share this festive poster with friends in Pune & Pimpri-Chinchwad!',
      category: 'Festival',
      occasionId: 'occ_diwali',
      creativeId: null,
      creativeUrl: '/uploads/seed/diwali-wishing.jpg',
      creativeCaption: 'Shubh Deepavali! Celebrating light, peace, and joy this festive season.',
      ctaText: '',
      destinationUrl: '',
      startsAt: now,
      endsAt: futureEnd,
      targetScope: 'cities',
      targetLocationIds: ['loc_city_pune', 'loc_city_pcmc'],
      targetLocationLabels: ['Pune City', 'Pimpri-Chinchwad'],
      geoCoordinates: { lat: 18.5204, lng: 73.8567 },
      targetRadiusKm: 50,
      rewardEnabled: true,
      budgetPaise: 100000,
      maxRewardCapPaise: alloc1000.rewardPoolPaise,
      allocation: alloc1000,
      spentRewardPaise: 1000,
      reservedRewardPaise: 1000,
      rewardRates: {
        likeRewardPaisePerBlock: 1000,
        likeMilestoneSize: 100,
        viewRewardPaisePerBlock: 1000,
        viewMilestoneSize: 1000,
      },
      attributionWindowDays: 7,
      termsText: 'Single-level attribution within 7 days. Validated platform likes and daily deduplicated views only.',
      eligibilityRules: 'Open to verified users in Pune and Pimpri-Chinchwad.',
      status: 'active',
      isSponsored: true,
      moderationReason: 'Approved demo campaign',
      postId: 'pst_demo_pune',
      fundedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cmp_demo_blr',
      businessId: 'biz_demo_2',
      ownerUserId: 'usr_biz_2',
      title: 'Birthday & Milestone Celebration (Demo)',
      description: 'Celebrating milestones together! Share this joyful celebration poster across Bengaluru.',
      category: 'Celebration',
      occasionId: 'occ_birthday',
      creativeId: null,
      creativeUrl: '/uploads/seed/birthday-celebration.jpg',
      creativeCaption: 'Celebrate every bright milestone with your loved ones today.',
      ctaText: '',
      destinationUrl: '',
      startsAt: now,
      endsAt: futureEnd,
      targetScope: 'cities',
      targetLocationIds: ['loc_city_blr'],
      targetLocationLabels: ['Bengaluru'],
      geoCoordinates: { lat: 12.9716, lng: 77.5946 },
      targetRadiusKm: 50,
      rewardEnabled: true,
      budgetPaise: 200000,
      maxRewardCapPaise: alloc2000.rewardPoolPaise,
      allocation: alloc2000,
      spentRewardPaise: 0,
      reservedRewardPaise: 0,
      rewardRates: {
        likeRewardPaisePerBlock: 1000,
        likeMilestoneSize: 100,
        viewRewardPaisePerBlock: 1000,
        viewMilestoneSize: 1000,
      },
      attributionWindowDays: 7,
      termsText: 'Rewards calculated per 100 valid attributed likes and 1,000 qualified views.',
      eligibilityRules: 'Authenticated platform engagement only.',
      status: 'active',
      isSponsored: true,
      moderationReason: 'Approved demo campaign',
      postId: 'pst_demo_blr',
      fundedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cmp_demo_allindia',
      businessId: 'biz_demo_1',
      ownerUserId: 'usr_biz_1',
      title: 'Heartfelt Thank You & Gratitude Card (Demo)',
      description: 'A heartfelt thank-you greeting shared across India to appreciate friends, neighbours, and community helpers.',
      category: 'Thank You',
      occasionId: 'occ_thank_you',
      creativeId: null,
      creativeUrl: '/uploads/seed/thank-you-card.svg',
      creativeCaption: 'Grateful for every helping hand and kind gesture — thank you!',
      ctaText: '',
      destinationUrl: '',
      startsAt: now,
      endsAt: futureEnd,
      targetScope: 'all_india',
      targetLocationIds: [],
      targetLocationLabels: ['All India'],
      geoCoordinates: { lat: 18.5204, lng: 73.8567 },
      targetRadiusKm: 0,
      rewardEnabled: true,
      budgetPaise: 100000,
      maxRewardCapPaise: alloc1000.rewardPoolPaise,
      allocation: alloc1000,
      spentRewardPaise: 0,
      reservedRewardPaise: 0,
      rewardRates: {
        likeRewardPaisePerBlock: 1000,
        likeMilestoneSize: 100,
        viewRewardPaisePerBlock: 1000,
        viewMilestoneSize: 1000,
      },
      attributionWindowDays: 7,
      termsText: 'All-India post. Rewards accrue on verified likes and qualified views.',
      eligibilityRules: 'Unique authenticated users only.',
      status: 'active',
      isSponsored: true,
      moderationReason: 'Approved demo campaign',
      postId: 'pst_demo_allindia',
      fundedAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const authorMap: Record<string, { name: string; handle: string; loc: string; occ: string; tags: string[] }> = {
    cmp_demo_pune: {
      name: 'Rajesh Joshi',
      handle: 'rajesh.joshi',
      loc: 'Pune City',
      occ: 'Diwali & Lakshmi Pooja',
      tags: ['#ShubhDeepavali', '#PuneCreators', '#FestiveSeason'],
    },
    cmp_demo_blr: {
      name: 'Meera Nair',
      handle: 'meera.nair',
      loc: 'Bengaluru',
      occ: 'Birthday',
      tags: ['#CelebrateToday', '#BengaluruLife', '#Milestones'],
    },
    cmp_demo_allindia: {
      name: 'Aarav Kulkarni',
      handle: 'aarav.kulkarni',
      loc: 'Pune City',
      occ: 'Thank You',
      tags: ['#ThankYou', '#Gratitude', '#IndiaCreators'],
    },
  };

  for (const c of demoCampaigns) {
    db.state.campaigns.set(c.id, c);
    const meta = authorMap[c.id]!;
    const post: PostEntity = {
      id: c.postId!,
      slug: buildPostSlug(c.title, c.postId!),
      campaignId: c.id,
      businessId: c.businessId,
      authorUserId: c.id === 'cmp_demo_allindia' ? 'usr_pub_1' : c.ownerUserId,
      authorName: meta.name,
      authorHandle: meta.handle,
      authorAvatarUrl: null,
      authorLocationLabel: meta.loc,
      occasionName: meta.occ,
      title: c.title,
      caption: c.creativeCaption,
      hashtags: meta.tags,
      mediaUrl: c.creativeUrl,
      mediaType: 'image',
      ctaText: c.ctaText,
      destinationUrl: c.destinationUrl,
      category: c.category,
      isSponsored: true,
      rewardEnabled: c.rewardEnabled,
      targetScope: c.targetScope,
      targetLocationIds: c.targetLocationIds,
      targetLocationLabels: c.targetLocationLabels,
      geoCoordinates: c.geoCoordinates ?? null,
      targetRadiusKm: c.targetRadiusKm ?? 50,
      likesCount: c.id === 'cmp_demo_pune' ? 128 : c.id === 'cmp_demo_blr' ? 84 : 67,
      commentsCount: c.id === 'cmp_demo_pune' ? 1 : 0,
      qualifiedViewsCount: c.id === 'cmp_demo_pune' ? 310 : c.id === 'cmp_demo_blr' ? 140 : 195,
      sharesCount: c.id === 'cmp_demo_pune' ? 12 : 5,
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

    db.state.campaignLedgers.push({
      id: `cleg_seed_${c.id}`,
      campaignId: c.id,
      businessId: c.businessId,
      type: 'funding',
      amountPaise: c.allocation.rewardPoolPaise,
      rewardPoolAvailableAfterPaise: c.allocation.rewardPoolPaise - c.spentRewardPaise - c.reservedRewardPaise,
      referenceId: `seed_${c.id}`,
      actorUserId: c.ownerUserId,
      reason: 'Demo seeded campaign funding allocation',
      idempotencyKey: `seed:${c.id}`,
      createdAt: now,
    });
  }

  // Business creator post (Ganesh Chaturthi)
  db.state.posts.set('pst_organic_ganesh', {
    id: 'pst_organic_ganesh',
    slug: buildPostSlug('Ganpati Bappa Morya — Festive Blessings', 'pst_organic_ganesh'),
    campaignId: null,
    businessId: 'biz_demo_1',
    authorUserId: 'usr_biz_1',
    authorName: 'Rajesh Joshi',
    authorHandle: 'rajesh.joshi',
    authorAvatarUrl: null,
    authorLocationLabel: 'Pune City',
    occasionName: 'Ganesh Chaturthi',
    title: 'Ganpati Bappa Morya — Festive Blessings',
    caption: 'Created this Ganesh Chaturthi greeting in one click without typing a prompt using Nano Banana 3!',
    hashtags: ['#GaneshChaturthi', '#NanoBanana3', '#Pune'],
    mediaUrl: '/uploads/seed/ganesh-wishing.svg',
    mediaType: 'image',
    ctaText: '',
    destinationUrl: '',
    category: 'Festival',
    isSponsored: false,
    rewardEnabled: false,
    targetScope: 'all_india',
    targetLocationIds: [],
    targetLocationLabels: ['All India'],
    likesCount: 53,
    commentsCount: 0,
    qualifiedViewsCount: 190,
    sharesCount: 4,
    bookmarkedByUserIds: [],
    isPublished: true,
    moderationStatus: 'active',
    moderationReason: null,
    moderatedByAdminId: null,
    moderatedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  db.state.comments.set('cmt_demo_1', {
    id: 'cmt_demo_1',
    postId: 'pst_demo_pune',
    campaignId: 'cmp_demo_pune',
    userId: 'usr_pub_1',
    userName: 'Aarav Kulkarni',
    userHandle: 'aarav.kulkarni',
    attributedSharerUserId: null,
    shareLinkId: null,
    body: 'Wishing you and your family a wonderful Deepavali!',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  db.state.shareLinks.set('shr_demo_1', {
    id: 'shr_demo_1',
    code: 'demo-pune-aarav',
    referralCode: 'PSPUB00001',
    campaignId: 'cmp_demo_pune',
    postId: 'pst_demo_pune',
    postSlug: buildPostSlug('Shubh Deepavali Festive Wishes & Hamper Share (Demo)', 'pst_demo_pune'),
    sharerUserId: 'usr_pub_1',
    attributionWindowDays: 7,
    expiresAt: futureEnd,
    status: 'active',
    clicksCount: 19,
    uniqueVisitorsCount: 14,
    createdAt: now,
  });

  db.state.rewardTransactions.set('rew_demo_1', {
    id: 'rew_demo_1',
    userId: 'usr_pub_1',
    campaignId: 'cmp_demo_pune',
    shareLinkId: 'shr_demo_1',
    metricType: 'like_milestone',
    milestoneNumber: 1,
    amountPaise: 1000,
    status: 'available',
    statusReason: 'Demo approved reward milestone #1 (100 attributed likes)',
    availableAt: now,
    idempotencyKey: 'seed:rew_demo_1',
    actorUserId: 'usr_admin',
    createdAt: now,
    updatedAt: now,
  });

  db.state.rewardTransactions.set('rew_demo_2', {
    id: 'rew_demo_2',
    userId: 'usr_pub_1',
    campaignId: 'cmp_demo_pune',
    shareLinkId: 'shr_demo_1',
    metricType: 'view_milestone',
    milestoneNumber: 1,
    amountPaise: 1000,
    status: 'pending_review',
    statusReason: 'Demo pending 48h verification review window',
    availableAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    idempotencyKey: 'seed:rew_demo_2',
    actorUserId: 'system',
    createdAt: now,
    updatedAt: now,
  });

  recomputeWalletFromRewards(db.state, 'usr_pub_1');
}

const isDirectCli = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectCli) {
  seedDatabase()
    .then(() => {
      console.log('Seeded PracharSetu in-memory demo dataset and Nano Banana assets.');
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
