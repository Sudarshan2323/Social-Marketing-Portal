import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandMark, LocationSelector } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { getOrCreateVisitorSessionId } from '@/lib/format';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loginUser, registerUser } from '@/store/slices/authSlice';

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { status, error } = useAppSelector((s) => s.auth);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const shareCode =
    searchParams.get('share') ??
    localStorage.getItem('pracharsetu_pending_share') ??
    searchParams.get('ref') ??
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
      navigate(user.role === 'admin' ? '/admin' : user.role === 'business' ? '/business' : '/feed');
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
    <div className="mx-auto max-w-md py-12">
      <Card className="relative pt-6">
        <div className="absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border border-[#FFD5BE] bg-white p-1 shadow-sm">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-[#F2541B]">
            <BrandMark color="#FFFFFF" size={18} />
          </div>
        </div>
        <CardHeader className="text-center">
          <CardTitle>Sign in to PracharSetu</CardTitle>
          <CardDescription>Access your public feed, business studio, or admin console.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submitLogin(identifier, password);
            }}
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">Email or Phone</label>
              <Input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@example.com or 98XXXXXXXX"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">Password</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={status === 'loading'}>
              {status === 'loading' ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="border-t border-[#E8E8EC] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#374151]">One-Click Demo Accounts</span>
              <Badge variant="warning">Demo Seed</Badge>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => submitLogin('user@pracharsetu.in', 'Demo@1234')}
              >
                Public User
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => submitLogin('business@pracharsetu.in', 'Demo@1234')}
              >
                Business
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => submitLogin('admin@pracharsetu.in', 'Demo@1234')}
              >
                Super Admin
              </Button>
            </div>
          </div>

          <p className="text-center text-xs text-[#4B5563]">
            New to PracharSetu?{' '}
            <Link to="/register" className="font-semibold text-[#F2541B] hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { status } = useAppSelector((s) => s.auth);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'public' | 'business'>('public');
  const [loc, setLoc] = useState({ stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune' });

  const shareCode =
    searchParams.get('share') ??
    localStorage.getItem('pracharsetu_pending_share') ??
    searchParams.get('ref') ??
    localStorage.getItem('pracharsetu_pending_ref') ??
    undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const user = await dispatch(
        registerUser({
          name,
          email,
          phone,
          password,
          role,
          consentMarketing: true,
          preferredLocation: {
            stateId: loc.stateId || null,
            districtId: loc.districtId || null,
            cityId: loc.cityId || null,
          },
          visitorSessionId: getOrCreateVisitorSessionId(),
          shareCode,
        }),
      ).unwrap();
      toast.success('Account created successfully');
      navigate(user.role === 'business' ? '/business/onboarding' : '/feed');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'Registration failed';
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-10">
      <Card className="relative pt-6">
        <div className="absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border border-[#FFD5BE] bg-white p-1 shadow-sm">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-[#18181B]">
            <BrandMark color="#FFFFFF" size={18} />
          </div>
        </div>
        <CardHeader className="text-center">
          <CardTitle>Create your PracharSetu account</CardTitle>
          <CardDescription>
            Join as a Public User to earn from verified shares, or Business Owner to launch campaigns.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Full Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Rohan Sharma" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Account Type</label>
                <Select value={role} onChange={(e) => setRole(e.target.value as 'public' | 'business')}>
                  <option value="public">Public User (Browse &amp; Earn)</option>
                  <option value="business">Business Owner (Studio &amp; Campaigns)</option>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Email</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="rohan@example.com" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Indian Mobile (10 digits)</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="9876543210" pattern="[6-9][0-9]{9}" />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">Password (min 8 chars)</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>

            <div className="rounded-xl border border-[#E8E8EC] bg-[#F8F8FA] p-3.5">
              <p className="mb-2 text-xs font-semibold text-[#374151]">Preferred Location (State / District / City)</p>
              <LocationSelector
                compact
                stateId={loc.stateId}
                districtId={loc.districtId}
                cityId={loc.cityId}
                onChange={setLoc}
              />
            </div>

            <Button type="submit" className="w-full" disabled={status === 'loading'}>
              {status === 'loading' ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-[#4B5563]">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#F2541B] hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
