import { useEffect, useState } from 'react';
import { ArrowDownToLine, Clock, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, SkeletonGrid, StatusBadge, VerificationProgressTracker } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { formatDateTime, formatINR } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addPayoutMethod, fetchWalletOverview, submitWithdrawal } from '@/store/slices/walletSlice';

export function WalletPage() {
  const dispatch = useAppDispatch();
  const { wallet, minWithdrawalPaise, transactions, withdrawals, loading } = useAppSelector(
    (s) => s.wallet,
  );

  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [methodType, setMethodType] = useState<'upi' | 'bank'>('upi');
  const [holderName, setHolderName] = useState('');
  const [upiHandle, setUpiHandle] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  const [withdrawRupees, setWithdrawRupees] = useState('100');
  const [selectedMethodId, setSelectedMethodId] = useState('');

  useEffect(() => {
    dispatch(fetchWalletOverview());
  }, [dispatch]);

  useEffect(() => {
    if (wallet?.payoutMethods[0] && !selectedMethodId) {
      setSelectedMethodId(wallet.payoutMethods[0].id);
    }
  }, [wallet, selectedMethodId]);

  if (loading && !wallet) {
    return <SkeletonGrid count={3} />;
  }

  const handleSavePayoutMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload =
        methodType === 'upi'
          ? { type: 'upi' as const, accountHolderName: holderName, upiHandle }
          : { type: 'bank' as const, accountHolderName: holderName, accountNumber, ifscCode };
      const methods = await dispatch(addPayoutMethod(payload)).unwrap();
      if (methods[0]) setSelectedMethodId(methods[0].id);
      setPayoutModalOpen(false);
      setHolderName('');
      setUpiHandle('');
      setAccountNumber('');
      setIfscCode('');
      toast.success('Payout details saved with masked storage');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save payout method');
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const rupeesNum = Number(withdrawRupees);
    if (!Number.isFinite(rupeesNum) || rupeesNum <= 0) {
      toast.error('Enter a valid withdrawal amount');
      return;
    }
    const amountPaise = Math.round(rupeesNum * 100);
    try {
      await dispatch(
        submitWithdrawal({
          amountPaise,
          payoutMethodId: selectedMethodId,
        }),
      ).unwrap();
      await dispatch(fetchWalletOverview());
      toast.success('Withdrawal request submitted and funds reserved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Withdrawal failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-950">Earnings &amp; Wallet</h1>
          <p className="text-sm text-stone-600">
            All balances are calculated server-side in integer paise. Only approved available funds can
            be withdrawn.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setPayoutModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add UPI / Bank Method
        </Button>
      </div>

      {/* Wallet Buckets */}
      {wallet && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Card className="border-teal-200 bg-teal-50/60">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-teal-900">Available Balance</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                {formatINR(wallet.availablePaise)}
              </p>
              <p className="mt-1 text-[11px] text-teal-800">Withdrawable now</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-stone-500">Approved Earnings</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#111111] tabular-nums">
                {formatINR(wallet.approvedPaise ?? wallet.availablePaise + wallet.withdrawnTotalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Total approved milestones</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-stone-500">Pending Review</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {formatINR(wallet.pendingReviewPaise)}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Cannot withdraw yet</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-stone-500">Reserved for Payout</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {formatINR(wallet.reservedForWithdrawalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Awaiting settlement</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-stone-500">Withdrawn Total</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {formatINR(wallet.withdrawnTotalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Settled / simulated</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-stone-500">Rejected / Reversed</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-rose-700 tabular-nums">
                {formatINR(wallet.rejectedOrReversedPaise)}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Excluded from balance</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Withdrawal Form + Saved Payout Details */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownToLine className="h-5 w-5 text-[#F2541B]" />
              Request Withdrawal
            </CardTitle>
            <CardDescription>
              Minimum withdrawal: {formatINR(minWithdrawalPaise)}. Valid amounts are reserved immediately and paid manually within 24–48 hours (sandbox mode marks payouts as simulated_paid).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={handleWithdraw}>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Amount (₹ INR)
                </label>
                <Input
                  type="number"
                  min={minWithdrawalPaise / 100}
                  step="1"
                  value={withdrawRupees}
                  onChange={(e) => setWithdrawRupees(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Payout Method (Masked)
                </label>
                {wallet && wallet.payoutMethods.length > 0 ? (
                  <Select
                    value={selectedMethodId}
                    onChange={(e) => setSelectedMethodId(e.target.value)}
                    required
                  >
                    {wallet.payoutMethods.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.maskedLabel} — {m.accountHolderName}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="rounded-xl border border-dashed border-stone-300 p-3 text-xs text-stone-600">
                    No payout method added yet.{' '}
                    <button
                      type="button"
                      onClick={() => setPayoutModalOpen(true)}
                      className="font-semibold text-[#F2541B] hover:underline"
                    >
                      Add UPI or Bank details
                    </button>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={!wallet || wallet.payoutMethods.length === 0 || wallet.availablePaise < minWithdrawalPaise}
              >
                <Wallet className="h-4 w-4" />
                Submit Withdrawal Request
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Withdrawal History */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
            <CardDescription>Tracks reservation, admin approval, rejection release, or simulated payout.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {withdrawals.length === 0 ? (
              <EmptyState
                title="No withdrawal requests yet"
                description="Once your available balance meets the minimum threshold, withdrawal requests appear here."
              />
            ) : (
              withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="space-y-2.5 rounded-xl border border-stone-200 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-stone-900 tabular-nums">
                          {formatINR(w.amountPaise)}
                        </span>
                        <StatusBadge status={w.status} />
                        {w.status === 'simulated_paid' && <Badge variant="warning">Sandbox Payout</Badge>}
                      </div>
                      <p className="mt-0.5 text-stone-600">
                        {w.payoutMaskedLabel} • {formatDateTime(w.createdAt)}
                      </p>
                    </div>
                  </div>
                  <VerificationProgressTracker
                    kind="withdrawal"
                    status={w.status}
                    reference={w.payoutReference}
                    submittedAt={w.createdAt}
                    rejectionReason={w.failureOrRejectReason}
                    compact
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reward Ledger */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-[#0F766E]" />
            Reward Transaction Ledger
          </CardTitle>
          <CardDescription>
            Engagement rewards undergo anti-fraud review before becoming withdrawable (separate from paid subscription/wallet orders).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <EmptyState
              title="No reward transactions yet"
              description="Share reward-enabled campaigns to start earning verified like and view milestones."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 pr-3 font-medium">Campaign</th>
                    <th className="py-2 pr-3 font-medium">Metric</th>
                    <th className="py-2 pr-3 font-medium">Amount</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Reason</th>
                    <th className="py-2 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-3 font-medium text-stone-900">
                        {tx.campaignTitle ?? tx.campaignId}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-stone-600">
                        {tx.metricType.replace('_', ' ')} #{tx.milestoneNumber}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-stone-900 tabular-nums">
                        {formatINR(tx.amountPaise)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-stone-600">{tx.statusReason}</td>
                      <td className="py-2.5 text-stone-500">{formatDateTime(tx.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Payout Method Dialog */}
      <Dialog open={payoutModalOpen} onOpenChange={setPayoutModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
              Add Payout Details
            </DialogTitle>
            <DialogDescription>
              Raw bank account numbers and full UPI handles are masked on the server before storage.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={handleSavePayoutMethod}>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">Method Type</label>
              <Select value={methodType} onChange={(e) => setMethodType(e.target.value as 'upi' | 'bank')}>
                <option value="upi">UPI ID</option>
                <option value="bank">Bank Account (NEFT/IMPS)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">Account Holder Name</label>
              <Input value={holderName} onChange={(e) => setHolderName(e.target.value)} required />
            </div>
            {methodType === 'upi' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">UPI ID</label>
                <Input
                  value={upiHandle}
                  onChange={(e) => setUpiHandle(e.target.value)}
                  placeholder="yourname@okaxis"
                  required
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">Account Number</label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="9 to 18 digits"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">IFSC Code</label>
                  <Input
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="HDFC0001234"
                    maxLength={11}
                    required
                  />
                </div>
              </>
            )}
            <Button type="submit" className="w-full">
              Save Masked Payout Method
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
