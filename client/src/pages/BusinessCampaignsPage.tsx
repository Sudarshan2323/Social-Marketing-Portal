import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Coins,
  Copy,
  ExternalLink,
  FileText,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge, VerificationProgressTracker } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDate, formatDateTime, formatINR } from '@/lib/format';
import { BUSINESS_RADIUS_OPTIONS, DEFAULT_FEED_RADIUS_KM } from '@/lib/geo';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  createCampaignThunk,
  createPaymentOrderThunk,
  fetchBusinessBootstrap,
  fundCampaignFromWalletThunk,
  refundCampaignThunk,
  updateCampaignStatusThunk,
  validateAndApprovePaymentThunk,
} from '@/store/slices/businessSlice';
import { fetchLocationTree } from '@/store/slices/locationsSlice';
import { fetchStudioData } from '@/store/slices/studioSlice';
import type { PaymentRecord } from '@/types';

interface AllocationPreview {
  allocation: {
    totalFundedPaise: number;
    rewardPoolPaise: number;
    platformFeePaise: number;
    aiOperationsPaise: number;
  };
  percents: {
    rewardPoolPercent: number;
    platformFeePercent: number;
    aiOperationsPercent: number;
  };
  maxRewardExposurePaise: number;
  rates: {
    likeRewardPaisePerBlock: number;
    likeMilestoneSize: number;
    viewRewardPaisePerBlock: number;
    viewMilestoneSize: number;
  };
  refundPolicy: string;
}

export function BusinessCampaignsPage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const {
    profile,
    campaigns,
    walletBalancePaise,
    pendingWalletTopupPaise,
    walletTransactions,
    payments,
    isSubscriptionActive,
    isExpired,
  } = useAppSelector((s) => s.business);
  const { creatives } = useAppSelector((s) => s.studio);
  const { tree, loaded: locLoaded } = useAppSelector((s) => s.locations);

  const [wizardOpen, setWizardOpen] = useState(Boolean(searchParams.get('creativeId')));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food & Sweets');
  const [creativeId, setCreativeId] = useState(searchParams.get('creativeId') ?? '');
  const [ctaText, setCtaText] = useState('Claim Offer');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [targetScope, setTargetScope] = useState<'all_india' | 'states' | 'districts' | 'cities'>('cities');
  const [selectedLocIds, setSelectedLocIds] = useState<string[]>(['loc_city_pune']);
  const [targetRadiusKm, setTargetRadiusKm] = useState<number>(DEFAULT_FEED_RADIUS_KM);
  const [rewardEnabled, setRewardEnabled] = useState(true);
  const [budgetRupees, setBudgetRupees] = useState('1000');
  const [preview, setPreview] = useState<AllocationPreview | null>(null);

  const [detailModal, setDetailModal] = useState<{
    campaignTitle: string;
    budgetSummary: Record<string, number>;
    ledger: Array<{ id: string; type: string; amountPaise: number; reason: string; createdAt: string }>;
  } | null>(null);

  const [walletTopupOpen, setWalletTopupOpen] = useState(false);
  const [walletLedgerOpen, setWalletLedgerOpen] = useState(false);
  const [topupRupees, setTopupRupees] = useState('500');
  const [pendingUpiOrder, setPendingUpiOrder] = useState<{
    order: PaymentRecord;
    label: string;
  } | null>(null);
  const [upiUtr, setUpiUtr] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);

  useEffect(() => {
    dispatch(fetchBusinessBootstrap());
    dispatch(fetchStudioData());
    if (!locLoaded) dispatch(fetchLocationTree());
  }, [dispatch, locLoaded]);

  useEffect(() => {
    if (!wizardOpen) return;
    const budgetPaise = Math.max(0, Math.round((Number(budgetRupees) || 0) * 100));
    apiRequest<AllocationPreview>('/api/campaigns/preview-allocation', {
      method: 'POST',
      body: JSON.stringify({ budgetPaise }),
    })
      .then((res) => setPreview(res.data))
      .catch(() => null);
  }, [wizardOpen, budgetRupees]);

  if (!profile) {
    return (
      <EmptyState
        title="Complete Business Onboarding"
        description="Save your business profile before creating campaigns."
      />
    );
  }

  const locationOptions =
    targetScope === 'states'
      ? tree.states
      : targetScope === 'districts'
        ? tree.districts
        : tree.cities;

  const toggleLocId = (id: string) => {
    setSelectedLocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const budgetPaise = rewardEnabled ? Math.round((Number(budgetRupees) || 100) * 100) : 0;
    const startsAt = new Date().toISOString();
    const endsAt = new Date(Date.now() + 30 * 86400_000).toISOString();

    try {
      await dispatch(
        createCampaignThunk({
          businessId: profile.id,
          title,
          description,
          category,
          creativeId: creativeId || null,
          creativeUrl: !creativeId ? '/uploads/seed/diwali-mithai.svg' : undefined,
          ctaText,
          destinationUrl: destinationUrl || profile.websiteUrl,
          startsAt,
          endsAt,
          targetScope,
          targetLocationIds: targetScope === 'all_india' ? [] : selectedLocIds,
          targetRadiusKm,
          ...(profile.geoCoordinates ? { geoCoordinates: profile.geoCoordinates } : {}),
          rewardEnabled,
          budgetPaise,
        }),
      ).unwrap();
      await dispatch(fetchBusinessBootstrap());
      setWizardOpen(false);
      setTitle('');
      setDescription('');
      toast.success(
        budgetPaise > 0
          ? 'Campaign draft created. Complete sandbox funding to submit for launch.'
          : 'Campaign submitted for moderation.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create campaign');
    }
  };

  const startWalletTopupUpi = async (amountRupees: number) => {
    const amountPaise = Math.max(100, Math.round(amountRupees * 100));
    try {
      const order = await dispatch(
        createPaymentOrderThunk({
          businessId: profile.id,
          purpose: 'business_wallet_topup',
          referenceId: `bwallet_${profile.id}`,
          customAmountPaise: amountPaise,
        }),
      ).unwrap();
      setPendingUpiOrder({
        order,
        label: `Business Wallet Top-Up (${formatINR(amountPaise)})`,
      });
      setWalletTopupOpen(false);
      toast.info(`Scan Yogi UPI QR to pay ${formatINR(amountPaise)} to Admin account.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to start wallet top-up');
    }
  };

  const handleStartDirectCampaignUpi = async (campaignId: string, titleLabel: string) => {
    try {
      const order = await dispatch(
        createPaymentOrderThunk({
          businessId: profile.id,
          purpose: 'campaign_funding',
          referenceId: campaignId,
        }),
      ).unwrap();
      setPendingUpiOrder({ order, label: `Campaign Fund: ${titleLabel}` });
      toast.info('Scan Yogi UPI QR to pay campaign fund directly to Admin account.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create UPI QR order');
    }
  };

  const handleFundFromWallet = async (campaignId: string, budgetPaise: number) => {
    if (walletBalancePaise < budgetPaise) {
      const shortageRupees = Math.max(1, Math.ceil((budgetPaise - walletBalancePaise) / 100));
      setTopupRupees(String(shortageRupees));
      setWalletTopupOpen(true);
      toast.info(`Add â‚¹${shortageRupees} via UPI to fund this campaign from your Business Wallet.`);
      return;
    }
    try {
      await dispatch(fundCampaignFromWalletThunk(campaignId)).unwrap();
      await dispatch(fetchBusinessBootstrap());
      toast.success('Campaign funded from Business Wallet and published!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Wallet funding failed');
    }
  };

  const handleSubmitUpiUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingUpiOrder) return;
    setSubmittingUtr(true);
    try {
      await dispatch(
        validateAndApprovePaymentThunk({
          providerOrderId: pendingUpiOrder.order.providerOrderId,
          paymentMethod: 'yogi_upi',
          upiUtrReference: upiUtr,
          paidAmountPaise: pendingUpiOrder.order.amountPaise,
        }),
      ).unwrap();
      await dispatch(fetchBusinessBootstrap());
      toast.success(
        pendingUpiOrder.order.purpose === 'business_wallet_topup'
          ? 'UTR submitted! Rupees will reflect in your Business Wallet within 24 hours after Admin verifies payment.'
          : 'UTR submitted! Campaign activates within 24 hours after Admin verifies payment.',
      );
      setPendingUpiOrder(null);
      setUpiUtr('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'UTR validation failed');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const openCampaignDetail = async (campaignId: string, campaignTitle: string) => {
    try {
      const res = await apiRequest<{
        budgetSummary: Record<string, number>;
        ledger: Array<{ id: string; type: string; amountPaise: number; reason: string; createdAt: string }>;
      }>(`/api/campaigns/${campaignId}/manage`);
      setDetailModal({
        campaignTitle,
        budgetSummary: res.data.budgetSummary,
        ledger: res.data.ledger,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load campaign ledger');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Campaigns &amp; Budgets</h1>
          <p className="text-sm text-ink-2">
            Launch location-targeted promotions with strict reward pool caps and transparent ledgers.
          </p>
        </div>
        <Button disabled={!isSubscriptionActive} onClick={() => setWizardOpen(true)}>
          <Plus className="h-4 w-4" />
          New Campaign Wizard
        </Button>
      </div>

      {/* Business Rupee Wallet Card (Add Money via UPI QR -> Fund Campaigns) */}
      <Card className="border-brand-line bg-brand-soft">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Wallet className="h-4 w-4 text-accent" />
                <span className="font-display text-base font-bold text-ink">
                  Business Rupee Wallet
                </span>
                <Badge variant="emerald">Secured UPI Ledger</Badge>
              </div>
              <p className="font-display text-3xl font-bold text-ink tabular-nums">
                {formatINR(walletBalancePaise)}
              </p>
              <p className="text-xs text-muted">
                {pendingWalletTopupPaise > 0
                  ? `${formatINR(pendingWalletTopupPaise)} pending Admin UTR verification â€¢ `
                  : ''}
                Add money via UPI QR (min â‚¹1) and fund campaigns atomically with zero duplicate debits.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setWalletTopupOpen(true)}>
                <QrCode className="h-4 w-4" />
                Add Money via UPI
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setWalletLedgerOpen((v) => !v)}
              >
                <FileText className="h-4 w-4" />
                {walletLedgerOpen ? 'Hide Ledger' : `Wallet Ledger (${walletTransactions.length})`}
              </Button>
            </div>
          </div>

          {(() => {
            const pendingFundingOrders = payments.filter(
              (p) =>
                p.status === 'authorized' &&
                (p.purpose === 'business_wallet_topup' || p.purpose === 'campaign_funding'),
            );
            if (pendingFundingOrders.length === 0) return null;
            return (
              <div className="space-y-2 border-t border-brand-line/60 pt-3">
                <p className="text-xs font-semibold text-ink">
                  Pending UPI Verifications (within 24 hours)
                </p>
                {pendingFundingOrders.map((p) => (
                  <div key={p.id} className="space-y-1.5 rounded-xl border border-rule bg-sheet p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">
                        {p.purpose === 'business_wallet_topup'
                          ? 'Business Wallet Top-Up'
                          : 'Campaign Fund'}{' '}
                        <span className="font-normal text-muted">({p.invoiceNumber})</span>
                      </span>
                      <span className="font-bold text-ink tabular-nums">
                        {formatINR(p.amountPaise)}
                      </span>
                    </div>
                    <VerificationProgressTracker
                      kind="payment"
                      status={p.status}
                      reference={p.providerPaymentId}
                      submittedAt={p.createdAt}
                      compact
                    />
                  </div>
                ))}
              </div>
            );
          })()}

          {walletLedgerOpen && (
            <div className="max-h-56 space-y-2 overflow-y-auto border-t border-brand-line/60 pt-3 text-xs">
              {walletTransactions.length === 0 ? (
                <p className="text-muted">
                  No wallet transactions yet. Click Add Money via UPI to fund your Business Wallet.
                </p>
              ) : (
                walletTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-sheet p-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={tx.amountPaise >= 0 ? 'emerald' : 'neutral'}>
                          {tx.type.replace(/_/g, ' ')}
                        </Badge>
                        {tx.upiUtrReference && (
                          <span className="text-[11px] text-muted">
                            UTR: {tx.upiUtrReference}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-ink-2">{tx.reason}</p>
                      <p className="text-[10px] text-muted">{formatDateTime(tx.createdAt)}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={`font-bold ${tx.amountPaise >= 0 ? 'text-success' : 'text-ink'}`}>
                        {tx.amountPaise >= 0 ? '+' : ''}
                        {formatINR(tx.amountPaise)}
                      </p>
                      <p className="text-[10px] text-muted">
                        Bal: {formatINR(tx.balanceAfterPaise)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {!isSubscriptionActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-line bg-warning-soft p-4 text-xs text-warning">
          <div>
            <p className="font-semibold">
              {isExpired ? 'Subscription Expired' : 'Active Subscription Required'}
            </p>
            <p className="mt-0.5 text-warning">
              Creating, editing, and publishing new or scheduled posts is blocked until your business
              subscription is active. Existing published posts remain live.
            </p>
          </div>
          <Button size="sm" asChild>
            <Link to="/billing">Renew Subscription</Link>
          </Button>
        </div>
      )}

      {campaigns.length === 0 ? (
        <EmptyState
          title="No campaigns yet"
          description="Use the Campaign Wizard to choose a creative, select your target cities/states, and review the budget allocation."
          actionLabel="Create Campaign"
          onAction={() => setWizardOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {campaigns.map((c) => {
            const effectiveCap = Math.min(c.allocation.rewardPoolPaise, c.maxRewardCapPaise);
            const availablePool = Math.max(0, effectiveCap - c.spentRewardPaise - c.reservedRewardPaise);

            return (
              <Card key={c.id}>
                <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex gap-4">
                    <img
                      src={c.creativeUrl}
                      alt={c.title}
                      className="h-20 w-20 shrink-0 rounded-xl border border-rule object-cover"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-ink">{c.title}</h3>
                        <StatusBadge status={c.status} />
                        {c.rewardEnabled && <Badge variant="emerald">Rewards Active</Badge>}
                      </div>
                      <p className="text-xs text-ink-2">
                        Target: {c.targetLocationLabels.join(', ')} â€¢ Window: {formatDate(c.startsAt)} â€“{' '}
                        {formatDate(c.endsAt)}
                      </p>
                      <div className="flex flex-wrap gap-3 pt-1 text-xs text-ink-2 tabular-nums">
                        <span>Budget: {formatINR(c.budgetPaise)}</span>
                        <span>Reward Pool: {formatINR(c.allocation.rewardPoolPaise)}</span>
                        <span>Spent: {formatINR(c.spentRewardPaise)}</span>
                        <span>Reserved: {formatINR(c.reservedRewardPaise)}</span>
                        <span className="font-semibold text-success">
                          Available: {formatINR(availablePool)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!c.fundedAt && c.budgetPaise > 0 && (
                      <>
                        <Button
                          size="sm"
                          disabled={!isSubscriptionActive}
                          onClick={() => handleFundFromWallet(c.id, c.budgetPaise)}
                        >
                          <Coins className="h-3.5 w-3.5" />
                          Fund from Wallet ({formatINR(c.budgetPaise)})
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!isSubscriptionActive}
                          onClick={() => handleStartDirectCampaignUpi(c.id, c.title)}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Pay via UPI QR
                        </Button>
                      </>
                    )}
                    {(c.status === 'draft' || c.status === 'scheduled') &&
                      (c.budgetPaise === 0 || Boolean(c.fundedAt)) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!isSubscriptionActive}
                          onClick={async () => {
                            try {
                              await apiRequest(`/api/campaigns/${c.id}/publish`, { method: 'POST' });
                              await dispatch(fetchBusinessBootstrap());
                              toast.success('Campaign published directly to feed');
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : 'Unable to publish',
                              );
                            }
                          }}
                        >
                          <Play className="h-3.5 w-3.5" /> Publish Now
                        </Button>
                      )}
                    {c.status === 'active' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!isSubscriptionActive}
                        onClick={async () => {
                          await dispatch(
                            updateCampaignStatusThunk({ campaignId: c.id, status: 'paused' }),
                          ).unwrap();
                          toast.success('Campaign paused');
                        }}
                      >
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </Button>
                    )}
                    {c.status === 'paused' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!isSubscriptionActive}
                        onClick={async () => {
                          await dispatch(
                            updateCampaignStatusThunk({ campaignId: c.id, status: 'active' }),
                          ).unwrap();
                          toast.success('Campaign resumed');
                        }}
                      >
                        <Play className="h-3.5 w-3.5" /> Resume
                      </Button>
                    )}
                    {(c.status === 'paused' || c.status === 'completed') && availablePool > 0 && c.fundedAt && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            const res = await dispatch(refundCampaignThunk(c.id)).unwrap();
                            await dispatch(fetchBusinessBootstrap());
                            toast.success(`Refunded ${formatINR(res.refundedPaise)} unused pool`);
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : 'Refund failed');
                          }
                        }}
                      >
                        <RefreshCcw className="h-3.5 w-3.5" /> Refund Unused
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openCampaignDetail(c.id, c.title)}
                    >
                      <FileText className="h-3.5 w-3.5" /> Ledger
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Campaign Creation Wizard Dialog */}
      <Dialog open={wizardOpen} onOpenChange={setWizardOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Campaign Creation Wizard</DialogTitle>
            <DialogDescription>
              Review exact allocation breakdown and reward caps before creating or funding.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleCreateCampaign}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">Campaign Title</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="e.g. Diwali Family Combo Launch"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">Category</label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="Food & Sweets">Food &amp; Sweets</option>
                  <option value="Retail & Jewellery">Retail &amp; Jewellery</option>
                  <option value="Electronics & Appliances">Electronics &amp; Appliances</option>
                  <option value="Health & Wellness">Health &amp; Wellness</option>
                  <option value="Education & Coaching">Education &amp; Coaching</option>
                </Select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                minLength={10}
                placeholder="Describe offer details, store address, and terms..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">Attach Studio Creative</label>
                <Select value={creativeId} onChange={(e) => setCreativeId(e.target.value)}>
                  <option value="">Default Sample Creative</option>
                  {creatives
                    .filter((c) => c.generatedImageUrl)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.inputFields.headline} ({c.status})
                      </option>
                    ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">Call To Action</label>
                <Input value={ctaText} onChange={(e) => setCtaText(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">Destination URL</label>
                <Input value={destinationUrl} onChange={(e) => setDestinationUrl(e.target.value)} placeholder="https://..." />
              </div>
            </div>

            {/* Targeting & Priority Feed Range */}
            <div className="space-y-3 rounded-xl border border-rule bg-paper p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-2">
                    Priority Feed Reach Radius
                  </label>
                  <p className="text-[11px] text-muted">
                    Users inside this distance get your post first (faster feed). Global users outside can still see it below.
                  </p>
                </div>
                <Select
                  className="w-52"
                  value={String(targetRadiusKm)}
                  onChange={(e) => setTargetRadiusKm(Number(e.target.value))}
                >
                  {BUSINESS_RADIUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-2.5">
                <label className="text-xs font-semibold text-ink-2">Fallback Region Label</label>
                <Select
                  className="w-48"
                  value={targetScope}
                  onChange={(e) => {
                    const next = e.target.value as typeof targetScope;
                    setTargetScope(next);
                    setSelectedLocIds([]);
                  }}
                >
                  <option value="all_india">All India</option>
                  <option value="states">Selected States</option>
                  <option value="districts">Selected Districts</option>
                  <option value="cities">Selected Cities</option>
                </Select>
              </div>
              {targetScope !== 'all_india' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {locationOptions.map((loc) => {
                    const active = selectedLocIds.includes(loc.id);
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => toggleLocId(loc.id)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium border ${
                          active
                            ? 'border-brand-line bg-brand-deep text-accent-ink'
                            : 'border-rule bg-sheet text-ink-2'
                        }`}
                      >
                        {loc.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Budget & Allocation Preview */}
            <div className="space-y-3 rounded-xl border border-rule bg-sheet p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={rewardEnabled}
                    onChange={(e) => setRewardEnabled(e.target.checked)}
                    className="h-4 w-4 accent-brand"
                  />
                  Enable Earn-While-Sharing Rewards
                </label>
                {rewardEnabled && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink-2">Total Budget (â‚¹):</span>
                    <Input
                      type="number"
                      min={100}
                      step={50}
                      value={budgetRupees}
                      onChange={(e) => setBudgetRupees(e.target.value)}
                      className="w-28"
                    />
                  </div>
                )}
              </div>

              {rewardEnabled && preview && (
                <div className="space-y-2 border-t border-rule pt-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-success">
                    <ShieldCheck className="h-4 w-4" />
                    Disclosed Fund Split (Server-Verified)
                  </div>
                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div className="rounded-lg bg-success-soft p-2.5">
                      <p className="font-sans text-[11px] text-success">
                        Reward Pool ({preview.percents.rewardPoolPercent}%)
                      </p>
                      <p className="font-bold text-success">
                        {formatINR(preview.allocation.rewardPoolPaise)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-paper p-2.5">
                      <p className="font-sans text-[11px] text-ink-2">
                        Platform Fee ({preview.percents.platformFeePercent}%)
                      </p>
                      <p className="font-bold text-ink">
                        {formatINR(preview.allocation.platformFeePaise)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-warning-soft p-2.5">
                      <p className="font-sans text-[11px] text-warning">
                        AI / Ops ({preview.percents.aiOperationsPercent}%)
                      </p>
                      <p className="font-bold text-accent">
                        {formatINR(preview.allocation.aiOperationsPaise)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-ink-2">
                    Proposed rates: {formatINR(preview.rates.likeRewardPaisePerBlock)} per{' '}
                    {preview.rates.likeMilestoneSize} valid likes â€¢{' '}
                    {formatINR(preview.rates.viewRewardPaisePerBlock)} per{' '}
                    {preview.rates.viewMilestoneSize} qualified views â€¢ Max exposure:{' '}
                    {formatINR(preview.maxRewardExposurePaise)}.
                  </p>
                  <p className="text-[11px] text-muted">{preview.refundPolicy}</p>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full">
              Create Campaign Draft
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Campaign Ledger Dialog */}
      {/* Add Money to Business Wallet via UPI Dialog */}
      <Dialog open={walletTopupOpen} onOpenChange={setWalletTopupOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Money to Business Wallet</DialogTitle>
            <DialogDescription>
              Pay securely via NPCI UPI QR (min â‚¹1). Balance reflects within 24 hours once Admin validates your UTR.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void startWalletTopupUpi(Number(topupRupees) || 1);
            }}
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Amount in Rupees (min â‚¹1)
              </label>
              <Input
                type="number"
                required
                min={1}
                step={1}
                value={topupRupees}
                onChange={(e) => setTopupRupees(e.target.value)}
                className=""
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {['100', '500', '1000', '2500'].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopupRupees(amt)}
                  className="cursor-pointer rounded-full border border-rule bg-sheet px-3 py-1 text-xs font-medium hover:border-brand-line"
                >
                  +â‚¹{amt}
                </button>
              ))}
            </div>
            <Button type="submit" className="w-full">
              <QrCode className="h-4 w-4" />
              Generate UPI QR for â‚¹{topupRupees || '1'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Yogi UPI Scan & Pay Modal (Wallet Top-Up & Direct Campaign Fund) */}
      <Dialog open={Boolean(pendingUpiOrder)} onOpenChange={(o) => !o && setPendingUpiOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-accent" />
              Yogi UPI Scan &amp; Pay
            </DialogTitle>
            <DialogDescription>
              {pendingUpiOrder?.label} â€¢ Amount{' '}
              <span className="font-bold text-ink">
                {pendingUpiOrder ? formatINR(pendingUpiOrder.order.amountPaise) : ''}
              </span>
            </DialogDescription>
          </DialogHeader>
          {pendingUpiOrder && (
            <form onSubmit={handleSubmitUpiUtr} className="space-y-4">
              <div className="flex flex-col items-center space-y-2 rounded-2xl border border-rule bg-paper p-4">
                {pendingUpiOrder.order.metadata?.youpiSession?.qrDataUrl && (
                  <img
                    src={pendingUpiOrder.order.metadata.youpiSession.qrDataUrl}
                    alt="Yogi UPI Scan and Pay QR Code"
                    className="h-48 w-48 rounded-xl border border-rule bg-sheet p-2"
                  />
                )}
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="font-semibold text-ink">
                    UPI ID:{' '}
                    {pendingUpiOrder.order.metadata?.youpiSession?.merchantVpa ??
                      'sid08022022@okaxis'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const vpa =
                        pendingUpiOrder.order.metadata?.youpiSession?.merchantVpa ??
                        'sid08022022@okaxis';
                      try {
                        await navigator.clipboard.writeText(vpa);
                        toast.success(`Copied ${vpa}`);
                      } catch {
                        toast.info(`Pay to ${vpa}`);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-rule bg-sheet px-1.5 py-0.5 text-[10px] font-semibold"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                {pendingUpiOrder.order.metadata?.youpiSession?.upiUri && (
                  <a
                    href={pendingUpiOrder.order.metadata.youpiSession.upiUri}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  >
                    Open in UPI App <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">
                  Enter UPI UTR / Transaction Reference (8â€“24 alphanumeric chars)
                </label>
                <Input
                  required
                  minLength={8}
                  maxLength={24}
                  value={upiUtr}
                  onChange={(e) => setUpiUtr(e.target.value)}
                  placeholder="e.g. UTR4298103491"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={submittingUtr}>
                  {submittingUtr ? 'Submitting...' : 'Submit UTR for Payment Validation'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPendingUpiOrder(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(detailModal)} onOpenChange={(o) => !o && setDetailModal(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{detailModal?.campaignTitle} â€” Fund Ledger</DialogTitle>
            <DialogDescription>Append-only campaign funding, fee, reserve, and refund movements.</DialogDescription>
          </DialogHeader>
          {detailModal && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="rounded-xl border border-rule p-2.5">
                  <span className="font-sans text-muted">Funded Total</span>
                  <p className="font-bold">{formatINR(detailModal.budgetSummary.fundedPaise ?? 0)}</p>
                </div>
                <div className="rounded-xl border border-rule p-2.5">
                  <span className="font-sans text-muted">Available Reward Pool</span>
                  <p className="font-bold text-success">
                    {formatINR(detailModal.budgetSummary.availableRewardBalancePaise ?? 0)}
                  </p>
                </div>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {detailModal.ledger.map((l) => (
                  <div key={l.id} className="rounded-xl border border-rule p-2.5 text-xs">
                    <div className="flex items-center justify-between ">
                      <Badge variant="neutral">{l.type}</Badge>
                      <span className="font-bold tabular-nums">{formatINR(l.amountPaise)}</span>
                    </div>
                    <p className="mt-1 text-ink-2">{l.reason}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(l.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
