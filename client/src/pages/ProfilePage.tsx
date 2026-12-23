import { useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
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

export function ProfileSettingsContent() {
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

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Personal Details &amp; Preferred Location</CardTitle>
            <CardDescription>
              Feed ranking prioritizes posts matching your selected state, district, and city.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSave}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#475569]">Full Name</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#475569]">Mobile Number</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#475569]">Bio</label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="mb-2 text-xs font-semibold text-[#475569]">Preferred Feed Region</p>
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
                Verify your mobile number with a one-time code.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {user.phoneVerified ? (
                <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                  <CheckCircle2 className="h-4 w-4 text-[#047857]" />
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

          <Card>
            <CardHeader>
              <CardTitle>Account Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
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

export function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">Account Settings</h1>
        <p className="mt-0.5 text-sm text-[#475569]">
          Manage your personal details, phone verification, and account controls.
        </p>
      </div>
      <ProfileSettingsContent />
    </div>
  );
}
