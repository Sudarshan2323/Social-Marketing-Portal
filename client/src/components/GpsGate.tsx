import { useEffect, type ReactNode } from 'react';
import { LocateFixed, MapPinOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { requestDeviceGps } from '@/store/slices/geoSlice';

export function GpsGate({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { coords, status, error } = useAppSelector((s) => s.geo);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(requestDeviceGps());
    }
  }, [dispatch, status]);

  if (status === 'granted' && coords) {
    return <>{children}</>;
  }

  const isLoading = status === 'idle' || status === 'requesting';

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md items-center justify-center py-8">
      <Card className="relative w-full border-brand-line bg-sheet pt-6 text-center shadow-none">
        <div className="absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border border-brand-line bg-sheet p-1 shadow-sm">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-brand-deep text-accent-ink">
            {isLoading ? (
              <LocateFixed className="h-5 w-5 animate-pulse" />
            ) : (
              <MapPinOff className="h-5 w-5" />
            )}
          </div>
        </div>

        <CardHeader className="space-y-2 pb-3">
          <CardTitle className="text-xl text-ink">
            {isLoading ? 'Detecting Location...' : 'Enable GPS to Continue'}
          </CardTitle>
          <CardDescription>
            Turn on device GPS location access to open PracharSetu and browse the feed.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && !isLoading && (
            <div className="rounded-xl border border-danger-line bg-danger-soft px-3.5 py-2.5 text-left text-xs text-danger">
              {error}
            </div>
          )}

          {!isLoading && (
            <p className="text-center text-[11px] text-muted">
              Allow <span className="font-semibold text-ink">Location</span> permission in
              your browser settings, then tap Retry.
            </p>
          )}

          <Button
            type="button"
            className="w-full"
            disabled={isLoading}
            onClick={() => void dispatch(requestDeviceGps())}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            {isLoading ? 'Waiting for GPS Permission...' : 'Enable GPS & Retry'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
