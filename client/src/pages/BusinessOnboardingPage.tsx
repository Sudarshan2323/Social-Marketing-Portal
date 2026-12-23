import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, LocateFixed, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { LocationSelector, StatusBadge } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { apiRequest } from '@/lib/api';
import { requestBrowserGeolocation } from '@/lib/geo';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setAuthenticatedUser } from '@/store/slices/authSlice';
import {
  fetchBusinessBootstrap,
  saveBusinessProfile,
  uploadBrandAsset,
} from '@/store/slices/businessSlice';
import type { Business, User } from '@/types';

export function BusinessOnboardingPage() {
  const dispatch = useAppDispatch();
  const { profile, categories, isSubscriptionActive } = useAppSelector((s) => s.business);
  const { user } = useAppSelector((s) => s.auth);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [loc, setLoc] = useState({ stateId: 'loc_mh', districtId: 'loc_mh_pune', cityId: 'loc_city_pune' });
  const [geoPin, setGeoPin] = useState<{ lat: number; lng: number } | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);

  const [assetKind, setAssetKind] = useState<'logo' | 'product' | 'banner'>('logo');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    dispatch(fetchBusinessBootstrap());
  }, [dispatch]);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setCategoryId(profile.categoryId);
      setDescription(profile.description);
      setContactEmail(profile.contactEmail);
      setContactPhone(profile.contactPhone);
      setWebsiteUrl(profile.websiteUrl);
      setAddressLine(profile.addressLine);
      setLoc({
        stateId: profile.location.stateId ?? '',
        districtId: profile.location.districtId ?? '',
        cityId: profile.location.cityId ?? '',
      });
      if (profile.geoCoordinates) {
        setGeoPin({ lat: profile.geoCoordinates.lat, lng: profile.geoCoordinates.lng });
      }
    } else if (user) {
      setContactEmail(user.email);
      setContactPhone(user.phone);
      if (categories[0] && !categoryId) setCategoryId(categories[0].id);
    }
  }, [profile, user, categories, categoryId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      categoryId: categoryId || categories[0]?.id || '',
      description,
      contactEmail,
      contactPhone,
      websiteUrl,
      addressLine,
      location: {
        stateId: loc.stateId || null,
        districtId: loc.districtId || null,
        cityId: loc.cityId || null,
      },
      ...(geoPin ? { geoCoordinates: geoPin } : {}),
    };
    try {
      if (user?.role === 'public') {
        const res = await apiRequest<{
          user: User;
          business: Business;
          publishingEnabled: boolean;
        }>('/api/users/me/upgrade-to-business', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        dispatch(setAuthenticatedUser(res.data.user));
        await dispatch(fetchBusinessBootstrap());
        toast.success(
          res.data.publishingEnabled
            ? 'Upgraded to Business Account! Publishing is now enabled.'
            : 'Business details saved! Select and activate a subscription to unlock publishing.',
        );
      } else {
        await dispatch(saveBusinessProfile(payload)).unwrap();
        toast.success('Business profile saved');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save business profile');
    }
  };

  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    try {
      await dispatch(
        uploadBrandAsset({
          businessId: profile.id,
          file,
          kind: assetKind,
          name: file.name,
        }),
      ).unwrap();
      toast.success('Brand asset uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            {user?.role === 'public'
              ? 'Upgrade to Business Account'
              : 'Business Profile & Brand Assets'}
          </h1>
          <p className="text-sm text-[#475569]">
            {user?.role === 'public'
              ? 'Keep your same login, existing referral links, wallet balance, and earnings while unlocking business publishing.'
              : 'Configure your storefront details, service location, and reusable logos/product imagery.'}
          </p>
        </div>
        {profile && <StatusBadge status={profile.verificationStatus} />}
      </div>

      {user?.role === 'public' && (
        <Card className="border-[#1D4ED8]/30 bg-rose-50/30">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-[#0F172A]">
                2-Step Account Upgrade (Preserves Wallet &amp; Referrals)
              </p>
              <div className="flex flex-wrap items-center gap-4 text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${profile ? 'text-[#047857]' : 'text-slate-400'}`}
                  />
                  1. Save Business Details &amp; Logo
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${isSubscriptionActive ? 'text-[#047857]' : 'text-slate-400'}`}
                  />
                  2. Activate Business Subscription
                </span>
              </div>
            </div>
            {profile && !isSubscriptionActive && (
              <Button size="sm" asChild>
                <Link to="/billing">
                  Select &amp; Activate Subscription <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Business Identity</CardTitle>
            <CardDescription>Displayed transparently to users viewing your promotional posts.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Business Name</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Kesar Heritage Mithai" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Category</label>
                  <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">Description</label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what your business offers..." />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Contact Email</label>
                  <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Contact Phone</label>
                  <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required pattern="[6-9][0-9]{9}" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Website URL</label>
                  <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://yourstore.in" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Address</label>
                  <Input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required placeholder="Shop / Street / Pincode" />
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#334155]">Shop GPS Pin (For Nearby Feed)</p>
                    <p className="text-[11px] text-[#64748B]">
                      {geoPin
                        ? `Pinned: ${geoPin.lat.toFixed(4)}Â° N, ${geoPin.lng.toFixed(4)}Â° E`
                        : 'Capture your shop coordinates so nearby users see your posts first.'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={capturingGps}
                    onClick={async () => {
                      setCapturingGps(true);
                      try {
                        const pos = await requestBrowserGeolocation();
                        setGeoPin({ lat: pos.lat, lng: pos.lng });
                        toast.success(`Shop GPS captured (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to capture GPS');
                      } finally {
                        setCapturingGps(false);
                      }
                    }}
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    {capturingGps ? 'Detecting...' : geoPin ? 'Update GPS Pin' : 'Capture Shop GPS'}
                  </Button>
                </div>
                <LocationSelector
                  compact
                  stateId={loc.stateId}
                  districtId={loc.districtId}
                  cityId={loc.cityId}
                  onChange={setLoc}
                />
              </div>

              <Button type="submit">Save Business Profile</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Brand Asset Library</CardTitle>
            <CardDescription>Upload PNG, JPEG, WebP, or SVG logos and product visuals (max 5 MB).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!profile ? (
              <p className="text-xs text-[#475569]">Save your business profile first to upload brand assets.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={assetKind} onChange={(e) => setAssetKind(e.target.value as 'logo' | 'product' | 'banner')} className="w-36">
                    <option value="logo">Logo</option>
                    <option value="product">Product Photo</option>
                    <option value="banner">Banner</option>
                  </Select>
                  <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]">
                    <Upload className="h-4 w-4" />
                    <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={handleAssetUpload}
                      disabled={uploading}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {profile.brandAssets.map((asset) => (
                    <div key={asset.id} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                      <img src={asset.url} alt={asset.name} className="h-24 w-full object-cover" />
                      <div className="p-2 text-[11px]">
                        <p className="truncate font-semibold text-[#0F172A]">{asset.name}</p>
                        <p className="uppercase text-[#64748B]">{asset.kind}</p>
                      </div>
                    </div>
                  ))}
                  {profile.brandAssets.length === 0 && (
                    <p className="col-span-2 text-xs text-[#64748B]">No assets uploaded yet.</p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
