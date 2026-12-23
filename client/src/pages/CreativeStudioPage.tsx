import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Download,
  Film,
  Save,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { formatDateTime } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setUserTokenBalance } from '@/store/slices/authSlice';
import { fetchBusinessBootstrap, setBusinessTokenBalance } from '@/store/slices/businessSlice';
import {
  fetchStudioData,
  generateStudioCreative,
  publishCreativeToFeedThunk,
  setActiveCreative,
  updateCreativeThunk,
} from '@/store/slices/studioSlice';
import type { PosterIntent } from '@/types';

const QUICK_OCCASIONS = [
  'Independence Day',
  'Lakshmi Poojan',
  'Diwali',
  'Merry Christmas',
  'Ganesh Chaturthi',
  'Holi',
  'Eid',
  'Gudi Padwa',
  'Republic Day',
  'Birthday',
  'Anniversary',
  'Thank You',
  'New Year',
];

function getThemePreviewMeta(occasion: string, intent: PosterIntent): {
  label: string;
  colors: string[];
} {
  const lower = occasion.toLowerCase();
  if (lower.includes('independence') || lower.includes('republic') || lower.includes('15 aug') || lower.includes('26 jan')) {
    return { label: 'Tricolor Flag Theme â€¢ Ashoka Chakra & India Gate', colors: ['var(--color-brand)', 'var(--color-sheet)', 'var(--color-success)', 'var(--color-night)'] };
  }
  if (lower.includes('lakshmi') || lower.includes('laxmi') || lower.includes('dhanteras') || lower.includes('poojan') || lower.includes('pujan')) {
    return { label: 'Traditional Mata Lakshmi Shrine â€¢ Temple Gold & Diyas', colors: ['var(--color-danger)', 'var(--color-danger)', 'var(--color-warning)'] };
  }
  if (lower.includes('christmas') || lower.includes('xmas')) {
    return { label: 'Winter Village & Santa Sleigh â€¢ Midnight & Crimson', colors: ['var(--color-night)', 'var(--color-danger)', 'var(--color-warning-soft)'] };
  }
  if (lower.includes('diwali') || lower.includes('deepavali')) {
    return { label: 'Royal Diwali Courtyard â€¢ Fireworks & Diyas', colors: ['var(--color-night)', 'var(--color-warning)', 'var(--color-danger)'] };
  }
  if (lower.includes('ganesh') || lower.includes('ganpati')) {
    return { label: 'Saffron Temple Shrine â€¢ Lord Ganesha & Marigold', colors: ['var(--color-brand-deep)', 'var(--color-brand)', 'var(--color-warning-soft)'] };
  }
  if (lower.includes('holi')) {
    return { label: 'Vibrant Gulal Color Splash â€¢ Ivory & Rainbow', colors: ['var(--color-brand)', 'var(--color-warning)', 'var(--color-success)'] };
  }
  if (lower.includes('eid') || lower.includes('ramzan')) {
    return { label: 'Emerald Crescent & Jali â€¢ Fanoos Lanterns', colors: ['var(--color-success)', 'var(--color-success)', 'var(--color-warning)'] };
  }
  if (lower.includes('gudi') || lower.includes('padwa') || lower.includes('ugadi')) {
    return { label: 'Golden Sunrise & Gudi â€¢ Saffron & Mango Green', colors: ['var(--color-warning)', 'var(--color-success)', 'var(--color-warning)'] };
  }
  if (lower.includes('birth')) {
    return { label: 'Rose-Gold Balloon Gala â€¢ Berry & Champagne', colors: ['var(--color-danger)', 'var(--color-brand-soft)', 'var(--color-warning-soft)'] };
  }
  if (lower.includes('anniversary') || lower.includes('wedding')) {
    return { label: 'Wine Velvet & Golden Rings â€¢ Roses & Bokeh', colors: ['var(--color-danger)', 'var(--color-brand)', 'var(--color-brand-soft)'] };
  }
  if (lower.includes('new year')) {
    return { label: 'Midnight Fireworks Gala â€¢ Obsidian & Gold', colors: ['var(--color-night)', 'var(--color-night)', 'var(--color-warning-soft)'] };
  }
  if (intent === 'thank_you' || lower.includes('thank')) {
    return { label: 'Emerald Botanical Gratitude â€¢ Lotus & Lanterns', colors: ['var(--color-success)', 'var(--color-success)', 'var(--color-warning-soft)'] };
  }
  return { label: 'Signature Festive Theme â€¢ Custom Palette', colors: ['var(--color-night)', 'var(--color-info)', 'var(--color-warning)'] };
}

export function CreativeStudioPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { user } = useAppSelector((s) => s.auth);
  const business = useAppSelector((s) => s.business.profile);
  const businessTokenBalance = useAppSelector((s) => s.business.tokenBalance);
  const isSubscriptionActive = useAppSelector((s) => s.business.isSubscriptionActive);
  const isExpired = useAppSelector((s) => s.business.isExpired);
  const { occasions, capabilities, creatives, generating, publishing, activeCreative } =
    useAppSelector((s) => s.studio);

  const initialOccasion = searchParams.get('occasion') || 'Merry Christmas';
  const [occasionName, setOccasionName] = useState(initialOccasion);
  const [customOccasion, setCustomOccasion] = useState('');
  const [intent, setIntent] = useState<PosterIntent>(
    initialOccasion.toLowerCase().includes('thank') ? 'thank_you' : 'wishing',
  );
  const [outputType, setOutputType] = useState<
    'image_standard' | 'image_premium' | 'video_short' | 'caption'
  >('image_standard');
  const [dimensions, setDimensions] = useState<'1:1' | '4:5' | '16:9' | '9:16'>('4:5');

  const [optionalOpen, setOptionalOpen] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [description, setDescription] = useState('');
  const [headline, setHeadline] = useState('');
  const [locationText, setLocationText] = useState('');
  const [eyebrowText, setEyebrowText] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [taglineText, setTaglineText] = useState('');
  const [primaryColor, setPrimaryColor] = useState('var(--color-danger)');
  const [editableCaption, setEditableCaption] = useState('');

  useEffect(() => {
    dispatch(fetchStudioData());
    if (user?.role === 'business') {
      dispatch(fetchBusinessBootstrap());
    }
  }, [dispatch, user?.role]);

  useEffect(() => {
    if (activeCreative) {
      setEditableCaption(activeCreative.generatedCaption);
    }
  }, [activeCreative]);

  const effectiveTokens =
    user?.role === 'business' && business
      ? business.tokenBalance
      : businessTokenBalance || user?.tokenBalance || 0;

  const estimatedCost = capabilities?.tokenCosts[outputType] ?? (outputType === 'image_premium' ? 50 : outputType === 'video_short' ? 100 : 25);
  const resolvedOccasion = customOccasion.trim() || occasionName;
  const themeMeta = getThemePreviewMeta(resolvedOccasion, intent);

  const mergedOccasions = [
    ...new Set([...QUICK_OCCASIONS, ...occasions.map((o) => o.name)]),
  ];

  const handleGenerate = async (saveAsDraft = false) => {
    const matchedOccasion = occasions.find(
      (o) => o.name.toLowerCase() === resolvedOccasion.toLowerCase(),
    );

    try {
      const res = await dispatch(
        generateStudioCreative({
          businessId: business?.id ?? null,
          occasionId: matchedOccasion?.id ?? null,
          occasionName: resolvedOccasion,
          intent,
          category: intent === 'thank_you' ? 'Thank You' : 'Festival & Wishes',
          outputType,
          dimensions,
          inputFields: {
            senderName: user?.name.replace(/\s*\(Demo.*?\)\s*/gi, '').trim() ?? 'Creator',
            ...(business?.name ? { businessName: business.name } : {}),
            ...(business?.logoUrl ? { logoUrl: business.logoUrl } : {}),
            ...(recipientName.trim() ? { recipientName: recipientName.trim() } : {}),
            ...(headline.trim() ? { headline: headline.trim() } : {}),
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(locationText.trim() ? { locationText: locationText.trim() } : {}),
            ...(eyebrowText.trim() ? { eyebrowText: eyebrowText.trim() } : {}),
            ...(badgeText.trim() ? { badgeText: badgeText.trim() } : {}),
            ...(taglineText.trim() ? { taglineText: taglineText.trim() } : {}),
            primaryColor,
          },
          saveAsDraft,
        }),
      ).unwrap();

      dispatch(setUserTokenBalance(res.tokenBalance));
      dispatch(setBusinessTokenBalance(res.tokenBalance));

      toast.success(
        saveAsDraft
          ? 'Saved draft preview (0 tokens)'
          : `Nano Banana 3 ${outputType === 'video_short' ? 'video' : 'poster'} generated (${res.creative.tokenCost} tokens)`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed');
    }
  };

  const handlePublishToFeed = async () => {
    if (!activeCreative) return;
    try {
      await dispatch(publishCreativeToFeedThunk(activeCreative.id)).unwrap();
      toast.success('Published to the Instagram feed as your creator post!');
      navigate('/feed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to publish to feed');
    }
  };

  const handleSaveCaptionEdit = async () => {
    if (!activeCreative) return;
    try {
      await dispatch(
        updateCreativeThunk({
          id: activeCreative.id,
          generatedCaption: editableCaption,
        }),
      ).unwrap();
      toast.success('Caption updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save edits');
    }
  };

  const handleDownloadPng = async () => {
    if (!activeCreative?.generatedImageUrl) return;
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = activeCreative.generatedImageUrl!;
      });
      const w = img.naturalWidth || 880;
      const h = img.naturalHeight || 1100;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0, w, h);
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `pracharsetu-${activeCreative.id}.png`;
      link.click();
    } catch {
      toast.error('Unable to export PNG right now; use Download SVG instead.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-ink">Create Studio</h1>
            <Badge variant="brand">Nano Banana 3</Badge>
          </div>
          <p className="text-sm text-muted">
            Select any occasion to generate a Wishing or Thank-You poster or short video â€” no
            description required.
          </p>
        </div>

        <Link
          to="/billing"
          className="inline-flex items-center gap-2 rounded-full border border-success-line bg-success-soft px-3.5 py-1.5 text-xs font-semibold text-success tabular-nums"
        >
          <Coins className="h-4 w-4" />
          <span>{effectiveTokens} Tokens â€¢ â‚¹1 = 1 Token</span>
        </Link>
      </div>

      {!isSubscriptionActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-line bg-warning-soft p-4 text-xs text-warning">
          <div>
            <p className="font-semibold">
              {isExpired
                ? 'Your Business Subscription Has Expired'
                : 'Active Business Subscription Required'}
            </p>
            <p className="mt-0.5 text-warning">
              {isExpired
                ? 'Post creation, editing, and publishing are disabled until renewed. Existing published posts remain live.'
                : 'Activate an eligible business subscription to generate, edit, or publish posts.'}
            </p>
          </div>
          <Button size="sm" asChild>
            <Link to="/billing">Renew Subscription</Link>
          </Button>
        </div>
      )}

      {/* Main 2-Column Studio Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Creation Panel */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Instant Occasion Generator</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* 1. Select Any Occasion */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                1. Pick an Occasion (or enter any custom occasion)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {mergedOccasions.map((occ) => {
                  const selected = occasionName === occ && !customOccasion.trim();
                  return (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => {
                        setOccasionName(occ);
                        setCustomOccasion('');
                        if (occ.toLowerCase().includes('thank')) {
                          setIntent('thank_you');
                        }
                      }}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-brand-line bg-brand-deep text-accent-ink'
                          : 'border-rule bg-sheet text-ink hover:bg-paper-2'
                      }`}
                    >
                      {occ}
                    </button>
                  );
                })}
              </div>
              <Input
                placeholder="Or type any custom occasion (e.g. Housewarming, Graduation, Pongal)..."
                value={customOccasion}
                onChange={(e) => setCustomOccasion(e.target.value)}
              />
            </div>

            {/* 2. Poster Intent */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                2. Greeting Type
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: 'wishing', label: 'Wishing Poster' },
                    { id: 'thank_you', label: 'Thank You' },
                    { id: 'celebration', label: 'Celebration' },
                    { id: 'promotion', label: 'Showcase' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIntent(item.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      intent === item.id
                        ? 'border-brand-line bg-brand-soft text-accent'
                        : 'border-rule bg-sheet text-ink hover:bg-paper-2'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Format & Quality (Nano Banana 3: 25 / 50 / 100 Tokens) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                3. Nano Banana 3 Format &amp; Quality
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  {
                    id: 'image_standard' as const,
                    title: 'Standard Image',
                    tokens: capabilities?.tokenCosts.image_standard ?? 25,
                    sub: 'Crisp 1:1 / 4:5 poster',
                  },
                  {
                    id: 'image_premium' as const,
                    title: 'High Quality',
                    tokens: capabilities?.tokenCosts.image_premium ?? 50,
                    sub: 'Rich editorial detail',
                  },
                  {
                    id: 'video_short' as const,
                    title: 'Short Video',
                    tokens: capabilities?.tokenCosts.video_short ?? 100,
                    sub: 'Nano Banana 3 motion',
                  },
                ].map((opt) => {
                  const active = outputType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOutputType(opt.id)}
                      className={`cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-brand-line bg-brand-soft'
                          : 'border-rule bg-sheet hover:border-rule'
                      }`}
                    >
                      <p className="text-xs font-semibold text-ink">{opt.title}</p>
                      <p className="mt-1 text-sm font-bold text-accent tabular-nums">
                        {opt.tokens} Tokens
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{opt.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Poster Dimensions */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                4. Poster Aspect Ratio
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: '4:5', label: '4:5 Poster' },
                    { id: '1:1', label: '1:1 Square' },
                    { id: '9:16', label: '9:16 Story' },
                    { id: '16:9', label: '16:9 Wide' },
                  ] as const
                ).map((ratio) => (
                  <button
                    key={ratio.id}
                    type="button"
                    onClick={() => setDimensions(ratio.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      dimensions === ratio.id
                        ? 'border-brand-line bg-brand-soft text-accent'
                        : 'border-rule bg-sheet text-ink hover:bg-paper-2'
                    }`}
                  >
                    {ratio.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Optional Details Accordion (No Description Required!) */}
            <div className="rounded-xl border border-rule bg-paper p-3">
              <button
                type="button"
                onClick={() => setOptionalOpen((v) => !v)}
                className="optional-copy-button flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-ink"
              >
                <span className="whitespace-nowrap">Optional Brand, Location &amp; Copy Customization</span>
                {optionalOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {optionalOpen && (
                <div className="mt-3 space-y-3 border-t border-rule pt-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Input
                      placeholder="City & State Banner (e.g. Sangli, Maharashtra)"
                      value={locationText}
                      onChange={(e) => setLocationText(e.target.value)}
                    />
                    <Input
                      placeholder="Medallion Text (default: SHOP LOGO)"
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Input
                      placeholder="Header Eyebrow (e.g. SEASON'S GREETINGS)"
                      value={eyebrowText}
                      onChange={(e) => setEyebrowText(e.target.value)}
                    />
                    <Input
                      placeholder="Recipient name (optional)"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                    />
                  </div>
                  <Input
                    placeholder="Custom gold headline (optional â€” auto-filled if blank)"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                  <Textarea
                    placeholder="Optional greeting note (leave empty for automatic city-personalized festive wishes)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  <Input
                    placeholder="Footer tagline (default: Warm Wishes from Our Business to Yours)"
                    value={taglineText}
                    onChange={(e) => setTaglineText(e.target.value)}
                  />
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span>Ribbon Accent:</span>
                    {['var(--color-danger)', 'var(--color-success)', 'var(--color-danger)', 'var(--color-warning)'].map((clr) => (
                      <button
                        key={clr}
                        type="button"
                        aria-label={`Color ${clr}`}
                        onClick={() => setPrimaryColor(clr)}
                        className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                          primaryColor === clr ? 'border-ink scale-110' : 'border-sheet'
                        }`}
                        style={{ backgroundColor: clr }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {effectiveTokens < estimatedCost && (
              <div className="flex items-center justify-between rounded-xl border border-warning-line bg-warning-soft px-3 py-2 text-xs text-warning">
                <span>
                  Need {estimatedCost} tokens (have {effectiveTokens}).
                </span>
                <Link to="/billing" className="font-semibold text-accent hover:underline">
                  Top Up (â‚¹1 = 1 Token)
                </Link>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                type="button"
                className="w-full whitespace-normal text-center sm:flex-1 sm:whitespace-nowrap"
                disabled={generating || !isSubscriptionActive || effectiveTokens < estimatedCost}
                onClick={() => handleGenerate(false)}
              >
                {outputType === 'video_short' ? (
                  <Film className="h-4 w-4" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
                {generating
                  ? 'Generating with Nano Banana 3...'
                  : `Generate with Nano Banana 3 â€” ${estimatedCost} Tokens`}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={generating || !isSubscriptionActive}
                onClick={() => handleGenerate(true)}
              >
                <Save className="h-4 w-4" />
                Save Draft
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right Live Preview & Publish Card */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Live Poster &amp; Feed Preview</span>
              {activeCreative && <StatusBadge status={activeCreative.status} />}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeCreative?.generatedImageUrl ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-2xl border border-rule bg-night p-2">
                  <img
                    src={activeCreative.generatedImageUrl}
                    alt={activeCreative.occasionName}
                    className="mx-auto max-h-[540px] w-full rounded-xl object-contain"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-muted">
                    Auto-generated Caption (editable)
                  </label>
                  <Textarea
                    value={editableCaption}
                    onChange={(e) => setEditableCaption(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={
                        publishing || !isSubscriptionActive || activeCreative.status === 'published'
                      }
                      onClick={handlePublishToFeed}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {activeCreative.status === 'published'
                        ? 'Published to Feed'
                        : publishing
                          ? 'Publishing...'
                          : 'Publish to Feed'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!isSubscriptionActive}
                      onClick={handleSaveCaptionEdit}
                    >
                      Save Caption
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleDownloadPng}>
                      <Download className="h-3.5 w-3.5" /> Download PNG
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a
                        href={activeCreative.generatedImageUrl}
                        download={`pracharsetu-${activeCreative.id}.svg`}
                      >
                        SVG
                      </a>
                    </Button>
                    {user?.role === 'business' && (
                      <Button size="sm" variant="secondary" asChild>
                        <Link to={`/business/campaigns?creativeId=${activeCreative.id}`}>
                          Launch Paid Campaign
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-rule bg-paper p-6 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-accent">
                  <Sparkles className="h-6 w-6" />
                </div>
                <p className="font-display text-lg font-semibold text-ink">
                  {resolvedOccasion} â€¢ {intent === 'thank_you' ? 'Thank You Poster' : 'Wishing Poster'}
                </p>
                <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-rule bg-sheet px-3 py-1 text-[11px] font-medium text-ink">
                  <span className="flex items-center gap-1">
                    {themeMeta.colors.map((c) => (
                      <span
                        key={c}
                        className="h-3 w-3 rounded-full border border-ink/15"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </span>
                  <span>{themeMeta.label}</span>
                </div>
                <p className="mt-2 max-w-sm text-xs text-muted">
                  Ready to generate with Nano Banana 3 in {dimensions}. Each event automatically
                  applies its own theme, colors, and artwork.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Creations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Recent Nano Banana 3 Creations</CardTitle>
        </CardHeader>
        <CardContent>
          {creatives.length === 0 ? (
            <p className="text-xs text-muted">
              No creations yet. Pick an occasion above and click Generate!
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {creatives.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => dispatch(setActiveCreative(c))}
                  className="cursor-pointer overflow-hidden rounded-xl border border-rule bg-sheet p-3 text-left transition-colors hover:border-rule"
                >
                  {c.generatedImageUrl && (
                    <img
                      src={c.generatedImageUrl}
                      alt={c.occasionName}
                      className="mb-2 aspect-square w-full rounded-lg object-cover"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={c.status} />
                    <span className="text-[11px] text-muted tabular-nums">
                      {c.tokenCost} tok
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-display text-xs font-semibold text-ink">
                    {c.occasionName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(c.createdAt)}</p>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
