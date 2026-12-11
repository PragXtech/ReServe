import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  HandHeart,
  Loader2,
  LocateFixed,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react';
import { getDashboardPathForRole, useReServe } from '../context/ReServeContext';
import { ReServeLogo } from '../components/shared/ReServeLogo';
import { requestBrowserLocation } from '../lib/location';
import type { DonorSector, UserProfile, UserRole } from '../types/reserve';

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { role: 'donor', label: 'Donor', desc: 'Restaurants, weddings, events', icon: HandHeart },
  { role: 'ngo', label: 'NGO Partner', desc: 'Shelters & community kitchens', icon: Users },
  { role: 'delivery', label: 'Delivery Partner', desc: 'Independent rescue runners', icon: Truck },
  { role: 'buyer', label: 'Buyer', desc: 'Discounted & late-night meals', icon: ShoppingBag },
];

const DONOR_SECTORS: DonorSector[] = [
  'Restaurant',
  'Wedding Hall',
  'Concert',
  'Ceremony',
  'Other',
];

export function RegisterPage() {
  const { register, showToast } = useReServe();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>('donor');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const [organisationName, setOrganisationName] = useState('');
  const [donorSector, setDonorSector] = useState<DonorSector>('Restaurant');
  const [ngoRegistrationId, setNgoRegistrationId] = useState('');
  const [ngoCapacityPlates, setNgoCapacityPlates] = useState(250);
  const [vehicleType, setVehicleType] =
    useState<NonNullable<UserProfile['vehicleType']>>('Refrigerated Van');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');

  const handleDetectLocation = async () => {
    setLocating(true);
    const result = await requestBrowserLocation();
    setLocating(false);
    if (!result.ok || result.latitude === undefined || result.longitude === undefined) {
      showToast(result.error || 'Unable to detect browser location.', 'warning');
      return;
    }
    setLatitude(result.latitude);
    setLongitude(result.longitude);
    if (!location.trim()) {
      setLocation(`${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`);
    }
    showToast('GPS coordinates captured accurately.', 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setConfirmationMessage('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await register({
      name: name.trim(),
      email: email.trim(),
      password,
      role,
      phone: phone.trim(),
      location: location.trim() || 'Bengaluru',
      latitude,
      longitude,
      organisationName:
        role === 'donor' || role === 'ngo'
          ? organisationName.trim() || `${name.trim()}'s Organisation`
          : undefined,
      donorSector: role === 'donor' ? donorSector : undefined,
      ngoRegistrationId: role === 'ngo' ? ngoRegistrationId.trim() || 'NGO-REG-2026' : undefined,
      ngoCapacityPlates: role === 'ngo' ? ngoCapacityPlates : undefined,
      vehicleType: role === 'delivery' ? vehicleType : undefined,
      licenseNumber: role === 'delivery' ? licenseNumber.trim() || 'PENDING-PLATE' : undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }

    if (!res.user && res.message) {
      setConfirmationMessage(res.message);
      return;
    }

    if (res.user) {
      navigate(getDashboardPathForRole(res.user.role), { replace: true });
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4">
      <div className="reserve-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <ReServeLogo size="md" />
            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white mt-3">
              Register Your ReServe Account
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Select your role once. Future logins automatically open your assigned dashboard.
            </p>
          </div>
          <Link
            to="/login"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Already registered? Sign In
          </Link>
        </div>

        {confirmationMessage ? (
          <div className="mt-6 p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                  Account Created
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                  {confirmationMessage}
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl reserve-accent-strong-bg text-white text-xs font-semibold"
            >
              Continue to Sign In
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Role Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                Select Your Role
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = role === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => setRole(opt.role)}
                      className={`relative p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full reserve-accent-bg text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <Icon className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mb-2" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Base Account Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Menon"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.org"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Primary Operating Location
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={locating}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    {locating ? 'Detecting GPS...' : 'Detect My GPS Coordinates'}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Neighbourhood, Street, City (e.g. Koramangala 4th Block, Bengaluru)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                />
                {latitude !== null && longitude !== null && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono-num mt-1">
                    Verified GPS attached: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                  </p>
                )}
              </div>
            </div>

            {/* Role-Specific Fields */}
            {role === 'donor' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Organisation / Venue Name
                  </label>
                  <input
                    type="text"
                    required
                    value={organisationName}
                    onChange={(e) => setOrganisationName(e.target.value)}
                    placeholder="e.g. Emerald Courtyard Kitchen"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Donor Sector
                  </label>
                  <select
                    value={donorSector}
                    onChange={(e) => setDonorSector(e.target.value as DonorSector)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  >
                    {DONOR_SECTORS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {role === 'ngo' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    NGO Organisation Name
                  </label>
                  <input
                    type="text"
                    required
                    value={organisationName}
                    onChange={(e) => setOrganisationName(e.target.value)}
                    placeholder="e.g. Hope Foundation"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Registration ID
                  </label>
                  <input
                    type="text"
                    value={ngoRegistrationId}
                    onChange={(e) => setNgoRegistrationId(e.target.value)}
                    placeholder="NGO-KA-2026-1042"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Daily Plate Capacity
                  </label>
                  <input
                    type="number"
                    min={20}
                    value={ngoCapacityPlates}
                    onChange={(e) => setNgoCapacityPlates(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            {role === 'delivery' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Delivery Vehicle Type
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) =>
                      setVehicleType(e.target.value as NonNullable<UserProfile['vehicleType']>)
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  >
                    <option value="Refrigerated Van">Refrigerated Van</option>
                    <option value="Electric Scooter">Electric Scooter</option>
                    <option value="Cargo Bike">Cargo Bike</option>
                    <option value="Hatchback">Hatchback</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Vehicle Plate / License ID
                  </label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="e.g. KA-01-MM-4829"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  Create Account &amp; Enter Dashboard
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
