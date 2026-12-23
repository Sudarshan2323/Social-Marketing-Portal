import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark, StatusBadge, VerificationProgressTracker } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { formatDate, formatDateTime, formatINR } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setUserTokenBalance, refreshCurrentUser } from '@/store/slices/authSlice';
import {
  createPaymentOrderThunk,
  fetchBillingOverview,
  setBusinessTokenBalance,
  validateAndApprovePaymentThunk,
} from '@/store/slices/businessSlice';
import type { PaymentRecord } from '@/types';

export function BusinessBillingPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const {
    profile,
    plans,
    tokenBalance,
    tokensPerRupee,
    activeSubscription,
    latestSubscription,
    isExpired,
    subscriptionHistory,
    tokenTransactions,
    payments,
  } = useAppSelector((s) => s.business);


  const [pendingOrder, setPendingOrder] = useState<{
    order: PaymentRecord;
    label: string;
  } | null>(null);
  const [validationMethod, setValidationMethod] = useState<'yogi_upi' | 'razorpay'>('yogi_upi');
  const [upiUtr, setUpiUtr] = useState('');
  const [rzpPaymentId, setRzpPaymentId] = useState('');
  const [rzpSignature, setRzpSignature] = useState('');
  const [lastSubmittedPayment, setLastSubmittedPayment] = useState<PaymentRecord | null>(null);
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    dispatch(fetchBillingOverview());
  }, [dispatch]);

  const startPackageCheckout = async (
    purpose: 'subscription' | 'token_topup',
    referenceId: string,
    label: string,
    customAmountPaise?: number,
  ) => {
    try {
      const order = await dispatch(
        createPaymentOrderThunk({
          businessId: profile?.id ?? null,
          purpose,
          referenceId,
          customAmountPaise,
        }),
      ).unwrap();
      setPendingOrder({ order, label });
      toast.info(`Yogi UPI QR ready for ${order.invoiceNumber}. Scan, pay, and submit UTR below.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create order');
    }
  };

  const handleValidateAndApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingOrder) return;
    setValidating(true);
    try {
      const res = await dispatch(
        validateAndApprovePaymentThunk({
          providerOrderId: pendingOrder.order.providerOrderId,
          paymentMethod: validationMethod,
          paidAmountPaise: pendingOrder.order.amountPaise,
          ...(validationMethod === 'yogi_upi' ? { upiUtrReference: upiUtr } : {}),
          ...(validationMethod === 'razorpay'
            ? { providerPaymentId: rzpPaymentId, signature: rzpSignature }
            : {}),
        }),
      ).unwrap();

      const refreshed = await dispatch(fetchBillingOverview()).unwrap();
      await dispatch(refreshCurrentUser());
      dispatch(setUserTokenBalance(refreshed.tokenBalance));
      dispatch(setBusinessTokenBalance(refreshed.tokenBalance));

      if (res.subscription?.status === 'pending_approval') {
        setLastSubmittedPayment(res.payment);
        toast.success(
          'Yogi UPI payment UTR submitted! Your subscription/tokens will reflect within 24 hours after verification.',
        );
      } else {
        setLastSubmittedPayment(res.payment);
        toast.success(
          user?.role === 'public' && refreshed.profile
            ? 'Subscription activated & Business publishing enabled!'
            : 'Payment validated, approved, and tokens credited (₹1 = 1 Token)!',
        );
      }
      setPendingOrder(null);
      setUpiUtr('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'Payment validation failed';
      toast.error(msg);
    } finally {
      setValidating(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!activeSubscription) return;
    try {
      await apiRequest(`/api/subscriptions/${activeSubscription.id}/cancel`, { method: 'POST' });
      await dispatch(fetchBillingOverview());
      toast.success('Subscription cancelled');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cancellation failed');
    }
  };

  const displayBalance = tokenBalance || user?.tokenBalance || 0;

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center pt-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
          Subscription Tokens &amp; Top-Up
        </h1>
        <p className="mx-auto max-w-lg text-sm text-[#64748B]">
          Available to both Individual Creators and Business Owners. Every UPI payment is validated
          before tokens unlock.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Badge variant="brand">₹1 = {tokensPerRupee} AI Token</Badge>
          <Badge variant="emerald" className="font-mono text-sm tabular-nums">
            <Coins className="h-3.5 w-3.5" /> {displayBalance} Tokens
          </Badge>
        </div>
      </div>

      {/* Expired Subscription Alert */}
      {isExpired && latestSubscription && (
        <Card className="border-amber-300 bg-amber-50/70">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs text-amber-950">
            <div>
              <p className="font-semibold">
                Subscription Expired ({latestSubscription.planName})
              </p>
              <p className="mt-0.5 text-amber-900">
                Creating, editing, and publishing new or scheduled posts is paused until you renew.
                Existing published posts remain visible on the feed.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() =>
                startPackageCheckout(
                  'subscription',
                  latestSubscription.planId,
                  `Renew ${latestSubscription.planName}`,
                )
              }
            >
              Renew Subscription
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Active / Pending Subscription Banner */}
      {activeSubscription && (
        <Card className="border-teal-200 bg-teal-50/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-bold text-[#0F172A]">
                  {activeSubscription.planName} Plan
                </span>
                <StatusBadge status={activeSubscription.status} />
                <Badge variant="neutral">
                  Validation: {activeSubscription.paymentValidationStatus.replace(/_/g, ' ')}
                </Badge>
              </div>
              <p className="text-xs text-slate-600">
                {activeSubscription.tokensAllocated} tokens • Unused tokens{' '}
                {activeSubscription.rolloverPolicy === 'rollover'
                  ? 'roll over'
                  : 'expire on cycle end'}{' '}
                • Expires {formatDate(activeSubscription.expiresAt)}
              </p>
            </div>
            {activeSubscription.status === 'active' && (
              <Button size="sm" variant="outline" onClick={handleCancelSubscription}>
                Cancel Renewal
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Montra Package Cards (₹1 = 1 Token) — Admin-managed plans only */}
      <div className="grid gap-8 pt-6 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
        {plans.filter((p) => !p.isEnterpriseCustom).map((plan) => {
          const tokens = Math.max(plan.monthlyTokens, Math.floor(plan.pricePaise / 100));
          const highlight = plan.code === 'GROWTH';
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl border px-5 pb-6 pt-10 text-center transition-transform duration-200 hover:-translate-y-0.5 ${
                highlight
                  ? 'montra-featured-card border-[#BFDBFE]'
                  : 'border-[#E2E8F0] bg-white shadow-[0_2px_12px_-6px_rgba(17,17,17,0.05)]'
              }`}
            >
              {/* Floating Circular Brand Emblem */}
              <div
                className={`absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border bg-white p-1 shadow-sm ${
                  highlight ? 'border-[#BFDBFE]' : 'border-[#E2E8F0]'
                }`}
              >
                <div
                  className={`flex h-full w-full items-center justify-center rounded-full ${
                    highlight ? 'bg-[#1D4ED8]' : 'bg-[#0F172A]'
                  }`}
                >
                  <BrandMark color="#FFFFFF" size={18} />
                </div>
              </div>

              <div>
                <span
                  className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-medium ${
                    highlight
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#D4D4D8] bg-white text-[#0F172A]'
                  }`}
                >
                  {plan.name}
                </span>

                <div className="mt-4 flex items-baseline justify-center gap-0.5 font-display text-[#0F172A] tabular-nums">
                  <span className="text-[36px] font-bold leading-none tracking-tight">
                    {formatINR(plan.pricePaise)}
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">/mo</span>
                </div>

                <p className="mt-1.5 text-xs font-medium text-[#64748B] tabular-nums">
                  {tokens} AI Tokens •{' '}
                  {plan.rolloverPolicy === 'rollover' ? 'Rollover' : 'Expires'}
                </p>

                <Button
                  variant={highlight ? 'default' : 'outline'}
                  className="mt-5 w-full"
                  onClick={() =>
                    startPackageCheckout('subscription', plan.id, `${plan.name} (${tokens} Tokens)`)
                  }
                >
                  <CreditCard className="h-4 w-4" />
                  Subscribe {formatINR(plan.pricePaise)}
                </Button>
              </div>

              <ul className="mt-5 space-y-2.5 border-t border-[#F1F5F9] pt-4 text-left text-xs text-[#3F3F46]">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Yogi UPI Scan & Pay Checkout Stepper */}
      {pendingOrder && (
        <Card className="border-[#1D4ED8] bg-[#FFF8F4]">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#1D4ED8]" />
                Yogi UPI (YouPI-PG) Scan &amp; Pay Validation
              </span>
              <Badge variant="brand">Scan &amp; Validate Before Tokens Credit</Badge>
            </CardTitle>
            <CardDescription>
              Order <span className="font-mono font-semibold">{pendingOrder.order.invoiceNumber}</span> •{' '}
              {pendingOrder.label} • Amount{' '}
              <span className="font-mono font-bold text-[#047857]">
                {formatINR(pendingOrder.order.amountPaise)}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleValidateAndApprove} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'yogi_upi', label: 'Yogi UPI Scan & Pay (QR + UTR)' },
                    { id: 'razorpay', label: 'Razorpay Signature (Live Keys)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setValidationMethod(m.id)}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${
                      validationMethod === m.id
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {validationMethod === 'yogi_upi' && (
                <div className="grid gap-5 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-12">
                  <div className="flex flex-col items-center justify-center space-y-2 sm:col-span-5">
                    {pendingOrder.order.metadata?.youpiSession?.qrDataUrl ? (
                      <img
                        src={pendingOrder.order.metadata.youpiSession.qrDataUrl}
                        alt="Yogi UPI Scan and Pay QR Code"
                        className="h-48 w-48 rounded-xl border border-[#E2E8F0] bg-white p-2"
                      />
                    ) : (
                      <div className="flex h-48 w-48 items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] text-xs text-slate-500">
                        Generating Yogi UPI QR...
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <p className="font-mono text-[11px] font-semibold text-[#0F172A]">
                        UPI ID:{' '}
                        <span className="text-[#047857]">
                          {pendingOrder.order.metadata?.youpiSession?.merchantVpa ??
                            'sid08022022@okaxis'}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          const vpa =
                            pendingOrder.order.metadata?.youpiSession?.merchantVpa ??
                            'sid08022022@okaxis';
                          try {
                            await navigator.clipboard.writeText(vpa);
                            toast.success(`Copied UPI ID: ${vpa}`);
                          } catch {
                            toast.info(`Pay to UPI ID: ${vpa}`);
                          }
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                    <p className="text-center text-[10px] text-slate-500">
                      Direct NPCI UPI payment to Admin Axis Bank account
                    </p>
                    {pendingOrder.order.metadata?.youpiSession?.upiUri && (
                      <a
                        href={pendingOrder.order.metadata.youpiSession.upiUri}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Open in UPI App <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-col justify-center space-y-3 sm:col-span-7">
                    <div className="rounded-lg bg-[#F8FAFC] p-3 text-xs text-slate-700">
                      <p className="font-semibold text-[#0F172A]">
                        How Yogi UPI Payment Validation Works:
                      </p>
                      <ol className="mt-1 list-inside list-decimal space-y-1 text-[11px]">
                        <li>
                          Scan the QR code with GPay, PhonePe, Paytm, or BHIM and pay exact{' '}
                          <span className="font-mono font-bold text-[#047857]">
                            {formatINR(pendingOrder.order.amountPaise)}
                          </span>
                          .
                        </li>
                        <li>Copy the 12-digit UPI UTR / Transaction Reference from your app.</li>
                        <li>
                          Submit the UTR below — your subscription or tokens will reflect within{' '}
                          <span className="font-semibold text-[#0F172A]">24 hours</span> after Admin
                          verifies the credit.
                        </li>
                      </ol>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        UPI UTR / Transaction Reference (8–24 alphanumeric chars)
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
                  </div>
                </div>
              )}

              {validationMethod === 'razorpay' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Razorpay Payment ID (pay_...)"
                    value={rzpPaymentId}
                    onChange={(e) => setRzpPaymentId(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Razorpay HMAC Signature"
                    value={rzpSignature}
                    onChange={(e) => setRzpSignature(e.target.value)}
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={validating}>
                  <CheckCircle2 className="h-4 w-4" />
                  {validating
                    ? 'Submitting for Validation...'
                    : validationMethod === 'yogi_upi'
                      ? 'Submit UTR for Payment Validation'
                      : 'Verify Signature & Activate'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setPendingOrder(null)}>
                  Cancel Order
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Latest Submitted Payment / Pending 24h Verification Tracker */}
      {(() => {
        const pendingPayments = payments.filter((p) => p.status === 'authorized');
        const highlighted =
          lastSubmittedPayment &&
          !pendingPayments.some((p) => p.id === lastSubmittedPayment.id)
            ? [lastSubmittedPayment, ...pendingPayments]
            : pendingPayments;
        if (highlighted.length === 0) return null;
        return (
          <Card className="border-[#BFDBFE] bg-white">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span>Payment Verification Status (Within 24 Hours)</span>
                <Badge variant="brand">
                  {pendingPayments.length > 0
                    ? `${pendingPayments.length} Pending Check`
                    : 'Updated'}
                </Badge>
              </CardTitle>
              <CardDescription>
                Real step-by-step progress backed by your submitted UTR — no tokens unlock before bank verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {highlighted.slice(0, 3).map((p) => (
                <div key={p.id} className="space-y-2 rounded-xl border border-[#E2E8F0] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#0F172A]">{p.invoiceNumber}</span>
                      <span className="capitalize text-[#64748B]">{p.purpose.replace(/_/g, ' ')}</span>
                      <StatusBadge status={p.status} />
                    </div>
                    <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                      {formatINR(p.amountPaise)}
                    </span>
                  </div>
                  <VerificationProgressTracker
                    kind="payment"
                    status={p.status}
                    reference={p.providerPaymentId}
                    submittedAt={p.createdAt}
                    rejectionReason={
                      typeof p.metadata?.rejectionReason === 'string'
                        ? p.metadata.rejectionReason
                        : null
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })()}

      {/* Subscription Approval History */}
      {subscriptionHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subscription Validation &amp; Approval History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {subscriptionHistory.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0F172A]">{sub.planName}</span>
                    <StatusBadge status={sub.status} />
                  </div>
                  <p className="mt-0.5 text-slate-500">
                    Method: {sub.paymentMethod} • Ref: {sub.paymentReference ?? '—'} •{' '}
                    {formatDateTime(sub.startsAt)}
                  </p>
                </div>
                <span className="font-mono font-bold text-[#047857] tabular-nums">
                  {sub.tokensAllocated} Tokens ({formatINR(sub.pricePaise)})
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Token Ledger & Invoices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
              Token Ledger
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-80 space-y-2 overflow-y-auto">
            {tokenTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{tx.reason}</p>
                  <p className="text-[11px] text-slate-500">
                    {tx.type} • {formatDateTime(tx.createdAt)}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className={`font-bold ${tx.amount >= 0 ? 'text-[#047857]' : 'text-[#1D4ED8]'}`}>
                    {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                  </p>
                  <p className="text-[11px] text-slate-500">Bal: {tx.balanceAfter}</p>
                </div>
              </div>
            ))}
            {tokenTransactions.length === 0 && (
              <p className="text-xs text-slate-500">No token transactions recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-[#047857]" />
              Invoices &amp; Payments
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-80 space-y-2 overflow-y-auto">
            {payments.map((p) => (
              <div
                key={p.id}
                className="space-y-2 rounded-xl border border-[#E2E8F0] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#0F172A]">{p.invoiceNumber}</span>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="mt-0.5 capitalize text-slate-600">
                      {p.purpose.replace(/_/g, ' ')} • GST incl. {formatINR(p.gstIncludedPaise)}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(p.createdAt)}</p>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                    {formatINR(p.amountPaise)}
                  </span>
                </div>
                {(p.status === 'authorized' || p.status === 'failed') && (
                  <VerificationProgressTracker
                    kind="payment"
                    status={p.status}
                    reference={p.providerPaymentId}
                    submittedAt={p.createdAt}
                    rejectionReason={
                      typeof p.metadata?.rejectionReason === 'string'
                        ? p.metadata.rejectionReason
                        : null
                    }
                    compact
                  />
                )}
              </div>
            ))}
            {payments.length === 0 && (
              <p className="text-xs text-slate-500">No invoices generated yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
