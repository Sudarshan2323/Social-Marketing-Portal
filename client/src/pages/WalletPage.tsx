import { useEffect, useState } from 'react';
import { ArrowDownToLine, Clock, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedNumber, StaggerGroup, StaggerItem } from '@/components/motion';
import { EmptyState, SkeletonGrid, StatusBadge, VerificationProgressTracker } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
      toast.success('Payout details saved securely');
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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Earnings &amp; Wallet</h1>
          <p className="mt-0.5 text-sm text-ink-2">
            Only approved available earnings can be withdrawn to your UPI or bank account.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setPayoutModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add payout method
        </Button>
      </div>

      {/* Wallet KPI Strip */}
      {wallet && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Card className="border-success-line bg-success-soft/60">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-success">Available Balance</p>
              <p className="mt-1.5 text-2xl font-bold text-success tabular-nums">
                {formatINR(wallet.availablePaise)}
              </p>
              <p className="mt-1 text-[11px] text-success">Withdrawable now</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted">Approved Earnings</p>
              <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
                {formatINR(wallet.approvedPaise ?? wallet.availablePaise + wallet.withdrawnTotalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-muted">Total approved milestones</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted">Pending Review</p>
              <p className="mt-1.5 text-2xl font-bold text-warning tabular-nums">
                {formatINR(wallet.pendingReviewPaise)}
              </p>
              <p className="mt-1 text-[11px] text-muted">Cannot withdraw yet</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted">Reserved for Payout</p>
              <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
                {formatINR(wallet.reservedForWithdrawalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-muted">Awaiting settlement</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted">Withdrawn Total</p>
              <p className="mt-1.5 text-2xl font-bold text-ink tabular-nums">
                {formatINR(wallet.withdrawnTotalPaise)}
              </p>
              <p className="mt-1 text-[11px] text-muted">Settled payouts</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted">Rejected / Reversed</p>
              <p className="mt-1.5 text-2xl font-bold text-danger tabular-nums">
                {formatINR(wallet.rejectedOrReversedPaise)}
              </p>
              <p className="mt-1 text-[11px] text-muted">Excluded from balance</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Withdrawal Form + History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownToLine className="h-5 w-5 text-accent" />
              Request Withdrawal
            </CardTitle>
            <CardDescription>
              Minimum withdrawal: {formatINR(minWithdrawalPaise)}. Valid amounts are reserved immediately and paid manually within 24Ã¢â‚¬â€œ48 hours (sandbox mode marks payouts as simulated_paid).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleWithdraw}>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">
                  Amount (Ã¢â€šÂ¹ INR)
                </label>
                <Input
                  type="number"
                  min={minWithdrawalPaise / 100}
                  step="1"
                  value={withdrawRupees}
                  onChange={(e) => setWithdrawRupees(e.target.value)}
                  className="font-mono tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">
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
                        {m.maskedLabel} Ã¢â‚¬â€ {m.accountHolderName}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="rounded-xl border border-dashed border-rule p-3 text-xs text-ink-2">
                    No payout method added yet.{' '}
                    <button
                      type="button"
                      onClick={() => setPayoutModalOpen(true)}
                      className="font-semibold text-accent hover:underline"
                    >
                      Add UPI or bank details
                    </button>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                variant="accent"
                className="w-full"
                disabled={
                  !wallet ||
                  wallet.payoutMethods.length === 0 ||
                  wallet.availablePaise < minWithdrawalPaise
                }
              >
                <Wallet className="h-4 w-4" />
                Submit withdrawal request
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Withdrawal history</CardTitle>
            <CardDescription>
              Track reservation, review approval, or payout completion.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {withdrawals.length === 0 ? (
              <EmptyState
                title="No withdrawal requests yet"
                description="Once your available balance meets the minimum threshold, your payout requests will appear here."
              />
            ) : (
              withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="space-y-2.5 rounded-xl border border-rule p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {formatINR(w.amountPaise)}
                        </span>
                        <StatusBadge status={w.status} />
                        {w.status === 'simulated_paid' && (
                          <Badge variant="warning">Sandbox payout</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-ink-2">
                        {w.payoutMaskedLabel} Ã¢â‚¬Â¢ {formatDateTime(w.createdAt)}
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
            <Clock className="h-5 w-5 text-success" />
            Reward Transaction Ledger
          </CardTitle>
          <CardDescription>
            Engagement rewards undergo verification review before becoming withdrawable.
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
                  <tr className="border-b border-rule text-muted">
                    <th className="py-2 pr-3 font-medium">Campaign</th>
                    <th className="py-2 pr-3 font-medium">Metric</th>
                    <th className="py-2 pr-3 font-medium">Amount</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Reason</th>
                    <th className="py-2 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-3 font-medium text-ink">
                        {tx.campaignTitle ?? tx.campaignId}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-ink-2">
                        {tx.metricType.replace('_', ' ')} #{tx.milestoneNumber}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-ink tabular-nums">
                        {formatINR(tx.amountPaise)}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-ink-2">{tx.statusReason}</td>
                      <td className="py-2.5 text-muted">{formatDateTime(tx.createdAt)}</td>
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
              <ShieldCheck className="h-5 w-5 text-success" />
              Add Payout Details
            </DialogTitle>
            <DialogDescription>
              Bank account numbers and UPI handles are masked on the server before storage.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3.5" onSubmit={handleSavePayoutMethod}>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Method Type</label>
              <Select value={methodType} onChange={(e) => setMethodType(e.target.value as 'upi' | 'bank')}>
                <option value="upi">UPI ID</option>
                <option value="bank">Bank account (NEFT/IMPS)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">Account Holder Name</label>
              <Input value={holderName} onChange={(e) => setHolderName(e.target.value)} required />
            </div>
            {methodType === 'upi' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-2">UPI ID</label>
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
                  <label className="mb-1 block text-xs font-medium text-ink-2">Account Number</label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="9 to 18 digits"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-2">IFSC Code</label>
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
            <Button type="submit" variant="accent" className="w-full">
              Save payout method
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
