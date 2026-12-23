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
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Wallet &amp; payouts
          </h1>
          <p className="text-sm text-[#64748B]">
            Withdraw approved campaign earnings directly to your verified UPI ID or bank account.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setPayoutModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add payout method
        </Button>
      </div>

      {/* Wallet KPI Strip */}
      {wallet && (
        <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" stagger={0.04}>
          <StaggerItem>
            <Card className="border-[#BFDBFE] bg-[#EFF6FF]/65 h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#1E40AF]">Available</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                  <AnimatedNumber value={wallet.availablePaise} formatter={(v) => formatINR(v)} />
                </p>
                <p className="mt-1 text-[11px] text-[#3B82F6]">Withdrawable now</p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#64748B]">Approved</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber
                    value={wallet.approvedPaise ?? wallet.availablePaise + wallet.withdrawnTotalPaise}
                    formatter={(v) => formatINR(v)}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Verified milestones</p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#64748B]">Pending review</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
                  <AnimatedNumber value={wallet.pendingReviewPaise} formatter={(v) => formatINR(v)} />
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Under verification</p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#64748B]">Reserved</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                  <AnimatedNumber
                    value={wallet.reservedForWithdrawalPaise}
                    formatter={(v) => formatINR(v)}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Awaiting settlement</p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#64748B]">Withdrawn</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#047857] tabular-nums">
                  <AnimatedNumber
                    value={wallet.withdrawnTotalPaise}
                    formatter={(v) => formatINR(v)}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Settled payouts</p>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="h-full">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-[#64748B]">Reversed</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#BE123C] tabular-nums">
                  <AnimatedNumber
                    value={wallet.rejectedOrReversedPaise}
                    formatter={(v) => formatINR(v)}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Excluded from balance</p>
              </CardContent>
            </Card>
          </StaggerItem>
        </StaggerGroup>
      )}

      {/* Withdrawal Form + History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownToLine className="h-4.5 w-4.5 text-[#1D4ED8]" />
              Request withdrawal
            </CardTitle>
            <CardDescription>
              Minimum {formatINR(minWithdrawalPaise)}. Amounts are reserved immediately and settled
              within 24–48 hours.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleWithdraw}>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                  Amount (INR)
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
                <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                  Payout method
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
                  <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs text-[#475569]">
                    No payout method added yet.{' '}
                    <button
                      type="button"
                      onClick={() => setPayoutModalOpen(true)}
                      className="cursor-pointer font-semibold text-[#1D4ED8] hover:underline"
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
                  className="space-y-3 rounded-xl border border-[#E2E8F0] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                          {formatINR(w.amountPaise)}
                        </span>
                        <StatusBadge status={w.status} />
                        {w.status === 'simulated_paid' && (
                          <Badge variant="warning">Sandbox payout</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[#64748B]">
                        {w.payoutMaskedLabel} · {formatDateTime(w.createdAt)}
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
            <Clock className="h-4.5 w-4.5 text-[#1D4ED8]" />
            Reward transaction ledger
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
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2.5 pr-4 font-medium">Campaign</th>
                    <th className="py-2.5 pr-4 font-medium">Metric</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Amount</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 font-medium">Details</th>
                    <th className="py-2.5 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="transition-colors hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-4 font-medium text-[#0F172A]">
                        {tx.campaignTitle ?? tx.campaignId}
                      </td>
                      <td className="py-3 pr-4 capitalize text-[#475569]">
                        {tx.metricType.replace('_', ' ')} #{tx.milestoneNumber}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                        {formatINR(tx.amountPaise)}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="py-3 pr-4 text-[#475569]">{tx.statusReason}</td>
                      <td className="py-3 whitespace-nowrap font-mono text-[11px] text-[#64748B] tabular-nums">
                        {formatDateTime(tx.createdAt)}
                      </td>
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
              <ShieldCheck className="h-4.5 w-4.5 text-[#1D4ED8]" />
              Add payout details
            </DialogTitle>
            <DialogDescription>
              Bank account numbers and UPI handles are masked on the server before storage.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3.5" onSubmit={handleSavePayoutMethod}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#334155]">Method type</label>
              <Select
                value={methodType}
                onChange={(e) => setMethodType(e.target.value as 'upi' | 'bank')}
              >
                <option value="upi">UPI ID</option>
                <option value="bank">Bank account (NEFT/IMPS)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                Account holder name
              </label>
              <Input value={holderName} onChange={(e) => setHolderName(e.target.value)} required />
            </div>
            {methodType === 'upi' ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#334155]">UPI ID</label>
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
                  <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                    Account number
                  </label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="9 to 18 digits"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                    IFSC code
                  </label>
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
