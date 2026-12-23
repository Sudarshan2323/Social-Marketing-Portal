import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Download, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { LocationSelector } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser, requestPhoneOtp, updateProfile, verifyPhoneOtp } from '@/store/slices/authSlice';

export function ProfilePage() {
  const dispatch = useAppDispatch();
  const { user, otpChallenge } = useAppSelector((s) => s.auth);

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [loc, setLoc] = useState({
    stateId: user?.preferredLocation.stateId ?? '',
    districtId: user?.preferredLocation.districtId ?? '',
    cityId: user?.preferredLocation.cityId ?? '',
  });
  const [otpCode, setOtpCode] = useState('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dispatch(
        updateProfile({
          name,
          phone,
          bio,
          preferredLocation: {
            stateId: loc.stateId || null,
            districtId: loc.districtId || null,
            cityId: loc.cityId || null,
          },
        }),
      ).unwrap();
      toast.success('Profile and preferred location updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleExport = async () => {
    try {
      const res = await apiRequest<Record<string, unknown>>('/api/users/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pracharsetu-export-${user.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Account data exported');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleDeactivate = async () => {
    try {
      await apiRequest('/api/users/me', { method: 'DELETE' });
      await dispatch(logoutUser());
      toast.success('Account deactivated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to deactivate');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-stone-950">Profile &amp; Settings</h1>
        <p className="text-sm text-stone-600">
          Manage your location preferences, phone verification, and privacy controls.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Personal Details &amp; Preferred Location</CardTitle>
            <CardDescription>
              Feed ranking prioritizes campaigns matching your selected state, district, and city.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSave}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">Full Name</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">Mobile Number</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">Bio</label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                <p className="mb-2 text-xs font-semibold text-stone-700">Preferred Feed Region</p>
                <LocationSelector
                  compact
                  stateId={loc.stateId}
                  districtId={loc.districtId}
                  cityId={loc.cityId}
                  onChange={setLoc}
                />
              </div>
              <Button type="submit">Save Profile Changes</Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Phone OTP Verification</CardTitle>
              <CardDescription>
                Optional verification powered by mock OTP adapter in development mode.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {user.phoneVerified ? (
                <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
                  <span>Phone number {user.phone} is verified.</span>
                </div>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => dispatch(requestPhoneOtp(phone))}
                  >
                    Send Verification OTP
                  </Button>
                  {otpChallenge && (
                    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span>OTP sent to {otpChallenge.phoneMasked}</span>
                        <Badge variant="warning">Mock OTP</Badge>
                      </div>
                      {otpChallenge.devPreviewOtp && (
                        <p className="font-mono font-semibold">
                          Dev Preview Code: {otpChallenge.devPreviewOtp}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Input
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="6-digit OTP"
                          maxLength={6}
                        />
                        <Button
                          size="sm"
                          onClick={async () => {
                            try {
                              await dispatch(
                                verifyPhoneOtp({ challengeId: otpChallenge.challengeId, code: otpCode }),
                              ).unwrap();
                              toast.success('Phone number verified');
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : 'Invalid OTP');
                            }
                          }}
                        >
                          Verify
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {user.role === 'public' && (
            <Card className="border-[#F2541B]/30 bg-rose-50/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-[#F2541B]" />
                  Upgrade to Business Account
                </CardTitle>
                <CardDescription>
                  Convert your existing account into a Business publishing account. Your login,
                  referral links, wallet balance, and earnings stay intact.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" asChild>
                  <Link to="/upgrade-business">Create Business Account</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Privacy &amp; Account Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button variant="outline" className="w-full justify-start" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export My Data (JSON)
              </Button>
              <Button
                variant="destructive"
                className="w-full justify-start"
                onClick={() => setConfirmDeactivate(true)}
              >
                <ShieldAlert className="h-4 w-4" /> Deactivate Account
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={confirmDeactivate} onOpenChange={setConfirmDeactivate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Account Deactivation</DialogTitle>
            <DialogDescription>
              This revokes active sessions and suspends access to your account. Contact Super Admin
              to reactivate later.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDeactivate(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeactivate}>
              Yes, Deactivate Account
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
