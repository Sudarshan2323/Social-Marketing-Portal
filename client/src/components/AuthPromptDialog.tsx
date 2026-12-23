import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandMark } from '@/components/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getOrCreateVisitorSessionId } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loginUser } from '@/store/slices/authSlice';

export function AuthPromptDialog({
  open,
  onOpenChange,
  actionLabel = 'continue',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionLabel?: string;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { status } = useAppSelector((s) => s.auth);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const shareCode =
    localStorage.getItem('pracharsetu_pending_share') ??
    localStorage.getItem('pracharsetu_pending_ref') ??
    undefined;

  const submitLogin = async (idValue: string, passValue: string) => {
    try {
      const user = await dispatch(
        loginUser({
          identifier: idValue,
          password: passValue,
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode,
        }),
      ).unwrap();
      toast.success(`Signed in as ${user.name}`);
      onOpenChange(false);
      if (user.role === 'admin') {
        navigate('/admin');
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'Unable to sign in';
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader className="items-center text-center">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F172A]">
            <BrandMark color="#FFFFFF" size={18} />
          </div>
          <DialogTitle>Sign in to {actionLabel}</DialogTitle>
          <DialogDescription>
            Log in or try a demo account to like, comment, and share posts.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submitLogin(identifier, password);
          }}
        >
          <Input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Email or phone"
            required
          />
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
          />
          <Button type="submit" className="w-full" disabled={status === 'loading'}>
            {status === 'loading' ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-4 space-y-2.5 border-t border-[#E2E8F0] pt-4">
          <p className="text-xs font-medium text-[#64748B]">Quick demo access</p>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void submitLogin('user@pracharsetu.in', 'Demo@1234')}
            >
              Public
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void submitLogin('business@pracharsetu.in', 'Demo@1234')}
            >
              Business
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void submitLogin('admin@pracharsetu.in', 'Demo@1234')}
            >
              Admin
            </Button>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-[#64748B]">
          New here?{' '}
          <Link
            to="/register"
            onClick={() => onOpenChange(false)}
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
