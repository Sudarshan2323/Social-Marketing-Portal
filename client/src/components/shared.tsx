import { useEffect } from 'react';
import { AlertTriangle, Check, Inbox, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { formatStatusLabel } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLocationTree } from '@/store/slices/locationsSlice';

export function BrandMark({
  color = '#F2541B',
  size = 22,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M5.5 19L10 5" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M10.5 19L15 5" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M15.5 19L20 5" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const positive = ['active', 'verified', 'available', 'approved', 'paid', 'ready', 'resolved_action_taken'];
  const warning = ['pending', 'pending_approval', 'pending_review', 'requested', 'estimated', 'simulated_paid', 'draft', 'under_review'];
  const danger = ['suspended', 'rejected', 'failed', 'budget_exhausted', 'reversed', 'expired', 'cancelled'];

  const variant = positive.includes(status)
    ? 'emerald'
    : warning.includes(status)
      ? 'warning'
      : danger.includes(status)
        ? 'danger'
        : 'neutral';

  return <Badge variant={variant}>{formatStatusLabel(status)}</Badge>;
}

export function VerificationProgressTracker({
  kind,
  status,
  reference,
  submittedAt,
  rejectionReason,
  compact = false,
}: {
  kind: 'payment' | 'withdrawal';
  status: string;
  reference?: string | null;
  submittedAt?: string | null;
  rejectionReason?: string | null;
  compact?: boolean;
}) {
  const isPayment = kind === 'payment';
  const isRejected = status === 'failed' || status === 'rejected' || status === 'refunded';
  const isComplete = status === 'paid' || status === 'simulated_paid';

  const baseDate = submittedAt ? new Date(submittedAt) : new Date();
  const safeBaseMs = Number.isNaN(baseDate.getTime()) ? Date.now() : baseDate.getTime();
  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  const fmtExpected = (hoursAhead: number) => {
    const dt = new Date(safeBaseMs + hoursAhead * 3600_000);
    const datePart = dt.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = dt.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} by ${timePart}`;
  };

  const baseDateLabel = submittedAt ? fmtDate(safeBaseMs) : null;

  // Determine exact vertical timeline progress (0-indexed)
  let completedThrough = -1;
  let activeRow = 0; // Highlighted tinted band row

  if (isPayment) {
    if (status === 'created') {
      completedThrough = 0;
      activeRow = 0;
    } else if (status === 'authorized') {
      completedThrough = 2; // Steps 0,1,2 checked visually with active band on step 2 (Bank Check) & soft dot below toward Step 3
      activeRow = 2;
    } else if (isComplete) {
      completedThrough = 3;
      activeRow = 3;
    } else if (isRejected) {
      completedThrough = reference ? 1 : 0;
      activeRow = reference ? 2 : 1;
    }
  } else {
    if (status === 'requested') {
      completedThrough = 1; // Step 0 reserved + Step 1 Admin Review active band, soft dot below toward Step 2
      activeRow = 1;
    } else if (status === 'approved' || status === 'processing') {
      completedThrough = 2;
      activeRow = 2;
    } else if (isComplete) {
      completedThrough = 3;
      activeRow = 3;
    } else if (isRejected) {
      completedThrough = 0;
      activeRow = 1;
    }
  }

  const steps = isPayment
    ? [
      {
        label: baseDateLabel ? `Order Created, ${baseDateLabel}` : 'Order Created',
        sublabel: null,
      },
      {
        label: baseDateLabel ? `UTR Submitted, ${baseDateLabel}` : 'UTR Submitted',
        sublabel: reference ? `Ref/UTR: ${reference}` : null,
      },
      {
        label:
          isRejected && activeRow === 2
            ? 'Bank Verification Rejected'
            : status === 'authorized'
              ? 'Verifying within 24 Hours'
              : isComplete
                ? 'Bank Verification Confirmed'
                : 'Verify within 24 Hours',
        sublabel:
          isRejected && activeRow === 2
            ? rejectionReason || 'Could not confirm bank credit for this UTR.'
            : status === 'authorized'
              ? 'Verify and reflect payment within 24 hours'
              : null,
      },
      {
        label: isComplete
          ? status === 'simulated_paid'
            ? `Credited (Sandbox Simulated), ${baseDateLabel ?? 'Completed'}`
            : `Credited & Active, ${baseDateLabel ?? 'Completed'}`
          : `Credited & Active, Expected ${fmtExpected(24)}`,
        sublabel:
          status === 'simulated_paid'
            ? 'Sandbox mode — no real bank transfer occurred.'
            : null,
      },
    ]
    : [
      {
        label: baseDateLabel ? `Amount Reserved, ${baseDateLabel}` : 'Amount Reserved',
        sublabel: 'Validated against available wallet balance',
      },
      {
        label:
          isRejected && activeRow === 1
            ? 'Admin Review Rejected'
            : status === 'requested'
              ? 'Admin Review In Progress'
              : 'Admin Review Completed',
        sublabel:
          isRejected && activeRow === 1
            ? rejectionReason
              ? `${rejectionReason} — funds returned to available balance.`
              : 'Reserved funds returned to available balance.'
            : null,
      },
      {
        label:
          status === 'approved' || status === 'processing'
            ? 'Bank Transfer In Progress (24–48 hrs)'
            : isComplete
              ? 'Bank Transfer Completed'
              : 'Bank Transfer (24–48 hrs)',
        sublabel: reference && isComplete ? `Ref: ${reference}` : null,
      },
      {
        label: isComplete
          ? status === 'simulated_paid'
            ? `Simulated Paid (Sandbox), ${baseDateLabel ?? 'Completed'}`
            : `Paid, ${baseDateLabel ?? 'Completed'}`
          : `Paid, Expected ${fmtExpected(48)}`,
        sublabel:
          status === 'simulated_paid'
            ? 'Sandbox test payout — no real bank debit occurred.'
            : null,
      },
    ];

  // Cohesive Montra theme palette: orange during active verification, emerald once settled, rose if rejected
  const accentBg = isRejected ? 'bg-[#B91C1C]' : isComplete ? 'bg-[#0D7A52]' : 'bg-[#F2541B]';
  const accentLine = isRejected ? 'bg-[#B91C1C]' : isComplete ? 'bg-[#0D7A52]' : 'bg-[#F2541B]';
  const accentHalo = isRejected
    ? 'bg-[#B91C1C]/20'
    : isComplete
      ? 'bg-[#0D7A52]/20'
      : 'bg-[#F2541B]/20';
  const activeRowBg = isRejected
    ? 'bg-rose-50/90'
    : isComplete
      ? 'bg-[#ECFDF5]'
      : 'bg-[#FFF3ED]';

  const showTransitionDotAfterActive = !isComplete && !isRejected && activeRow < steps.length - 1;

  return (
    <div
      className={`min-w-0 rounded-2xl border border-[#E8E8EC] bg-white ${compact ? 'px-3 py-3' : 'px-4 py-4 sm:px-5'
        }`}
    >
      <ol
        aria-label={isPayment ? 'Payment verification progress' : 'Withdrawal payout progress'}
        className="relative"
      >
        {steps.map((step, idx) => {
          const isLast = idx === steps.length - 1;
          const isFailNode = isRejected && idx === activeRow;
          const isDone = idx <= completedThrough && !isFailNode;
          const isHighlighted = idx === activeRow && !isComplete;
          const isAfterTransitionDot = showTransitionDotAfterActive && idx === activeRow + 1;

          // Color of the rail segment directly above the circle and directly below the circle
          const topRailColor =
            idx === 0
              ? null
              : isAfterTransitionDot
                ? 'bg-[#E8E8EC]'
                : isComplete || (idx <= activeRow && !isRejected)
                  ? accentLine
                  : 'bg-[#E8E8EC]';

          const bottomRailColor = isLast
            ? null
            : isComplete || (idx <= activeRow && !isRejected)
              ? accentLine
              : 'bg-[#E8E8EC]';

          return (
            <li
              key={`${step.label}-${idx}`}
              aria-current={idx === activeRow && !isComplete ? 'step' : undefined}
              className="relative"
            >
              <div
                className={`relative flex items-stretch gap-3.5 rounded-xl px-2.5 ${isHighlighted ? activeRowBg : ''
                  }`}
              >
                {/* Left vertical rail column (stretches to exact row height — zero gaps on mobile wrap) */}
                <div className="relative flex w-6 shrink-0 flex-col items-center">
                  {/* Top connector from row top edge down to circle */}
                  <span
                    aria-hidden="true"
                    className={`w-[2.5px] ${compact ? 'h-2.5' : 'h-3'} ${topRailColor ?? 'bg-transparent'}`}
                  />

                  {/* Step node circle */}
                  <span
                    className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-[0_1px_2px_rgba(17,17,17,0.08)] ${isFailNode
                      ? 'bg-[#B91C1C] text-white'
                      : isDone
                        ? `${accentBg} text-white`
                        : 'border-2 border-[#D4D4D8] bg-white'
                      }`}
                  >
                    {isFailNode ? (
                      <X className="h-3.5 w-3.5 stroke-[3]" />
                    ) : isDone ? (
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-transparent" />
                    )}
                  </span>

                  {/* Bottom connector from circle straight to row bottom edge */}
                  <span
                    aria-hidden="true"
                    className={`min-h-[10px] w-[2.5px] flex-1 ${bottomRailColor ?? 'bg-transparent'}`}
                  />
                </div>

                {/* Right step text */}
                <div
                  className={`min-w-0 flex-1 ${compact ? 'py-2' : 'py-2.5'
                    }`}
                >
                  <p
                    className={`text-[13px] leading-snug sm:text-sm ${isFailNode
                      ? 'font-semibold text-[#B91C1C]'
                      : isDone
                        ? isHighlighted
                          ? 'font-semibold text-[#111111]'
                          : 'font-medium text-[#111111]'
                        : 'font-normal text-[#71717A]'
                      }`}
                  >
                    {step.label}
                  </p>
                  {step.sublabel && (
                    <p
                      className={`mt-0.5 break-words text-[11px] leading-snug ${isFailNode
                        ? 'text-rose-800'
                        : step.sublabel.startsWith('Ref')
                          ? 'font-mono text-[#6B7280]'
                          : 'text-[#6B7280]'
                        }`}
                    >
                      {step.sublabel}
                    </p>
                  )}
                </div>
              </div>

              {/* Seamless inter-row spacer / transition halo dot row matching reference image */}
              {!isLast && (
                <div aria-hidden="true" className="relative flex px-2.5">
                  <div
                    className={`flex w-6 shrink-0 flex-col items-center ${showTransitionDotAfterActive && idx === activeRow ? 'h-9' : compact ? 'h-2.5' : 'h-3.5'
                      }`}
                  >
                    {showTransitionDotAfterActive && idx === activeRow ? (
                      <>
                        <span className={`w-[2.5px] flex-1 ${accentLine}`} />
                        <span
                          className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${accentHalo}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${accentBg}`} />
                        </span>
                        <span className="w-[2.5px] flex-1 bg-[#E8E8EC]" />
                      </>
                    ) : (
                      <span
                        className={`h-full w-[2.5px] ${bottomRailColor ?? 'bg-transparent'
                          }`}
                      />
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-stone-100 p-3 text-stone-600">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="font-display text-base font-semibold text-stone-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-stone-600">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function SkeletonGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-stone-200 bg-white p-5">
          <div className="h-40 rounded-xl bg-stone-200/70" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-200" />
          <div className="mt-2 h-3 w-1/2 rounded bg-stone-100" />
        </div>
      ))}
    </div>
  );
}

export function LocationSelector({
  stateId,
  districtId,
  cityId,
  onChange,
  compact = false,
}: {
  stateId: string;
  districtId: string;
  cityId: string;
  onChange: (next: { stateId: string; districtId: string; cityId: string }) => void;
  compact?: boolean;
}) {
  const dispatch = useAppDispatch();
  const { tree, loaded } = useAppSelector((s) => s.locations);

  useEffect(() => {
    if (!loaded) {
      dispatch(fetchLocationTree());
    }
  }, [dispatch, loaded]);

  const allDistricts = tree?.districts ?? [];
  const allCities = tree?.cities ?? [];

  const districts = stateId
    ? allDistricts.filter((d) => d.parentId === stateId || d.stateId === stateId)
    : allDistricts;

  const cities = districtId
    ? allCities.filter((c) => c.parentId === districtId || c.districtId === districtId)
    : stateId
      ? allCities.filter((c) => c.stateId === stateId)
      : allCities;

  return (
    <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 md:grid-cols-3'}`}>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-700">State</label>
        <Select
          aria-label="State"
          value={stateId}
          onChange={(e) => onChange({ stateId: e.target.value, districtId: '', cityId: '' })}
        >
          <option value="">All India / Any State</option>
          {(tree?.states ?? []).map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone-700">District</label>
        <Select
          aria-label="District"
          value={districtId}
          onChange={(e) => {
            const dist = tree.districts.find((d) => d.id === e.target.value);
            onChange({
              stateId: dist?.stateId ?? stateId,
              districtId: e.target.value,
              cityId: '',
            });
          }}
        >
          <option value="">All Districts</option>
          {districts.map((dist) => (
            <option key={dist.id} value={dist.id}>
              {dist.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone-700">City</label>
        <Select
          aria-label="City"
          value={cityId}
          onChange={(e) => {
            const city = tree.cities.find((c) => c.id === e.target.value);
            onChange({
              stateId: city?.stateId ?? stateId,
              districtId: city?.districtId ?? districtId,
              cityId: e.target.value,
            });
          }}
        >
          <option value="">All Cities</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
