import { useState } from 'react';
import { CheckCircle2, LocateFixed, MapPin, Save, ShieldCheck } from 'lucide-react';
import { getRoleLabel, useReServe } from '../../context/ReServeContext';
import { DEFAULT_DONOR_AVATAR } from '../../data/demoData';
import { formatCoords, requestBrowserLocation } from '../../lib/location';
import type { DonorSector, UserProfile } from '../../types/reserve';

const SECTORS: DonorSector[] = ['Restaurant', 'Wedding Hall', 'Concert', 'Ceremony', 'Other'];
const VEHICLES: NonNullable<UserProfile['vehicleType']>[] = [
  'Electric Scooter',
  'Refrigerated Van',
  'Cargo Bike',
  'Hatchback',
];

export function RoleProfileSection() {
  const { currentUser, updateProfile, showToast } = useReServe();
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [latitude, setLatitude] = useState<number | null>(currentUser?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(currentUser?.longitude ?? null);
  const [organisationName, setOrganisationName] = useState(currentUser?.organisationName || '');
  const [donorSector, setDonorSector] = useState<DonorSector>(
    currentUser?.donorSector || 'Restaurant',
  );
  const [ngoRegistrationId, setNgoRegistrationId] = useState(currentUser?.ngoRegistrationId || '');
  const [ngoCapacityPlates, setNgoCapacityPlates] = useState(
    String(currentUser?.ngoCapacityPlates || 200),
  );
  const [vehicleType, setVehicleType] = useState<NonNullable<UserProfile['vehicleType']>>(
    currentUser?.vehicleType || 'Refrigerated Van',
  );
  const [licenseNumber, setLicenseNumber] = useState(currentUser?.licenseNumber || '');
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!currentUser) return null;

  const avatarSrc =
    currentUser.avatarUrl || (currentUser.role === 'donor' ? DEFAULT_DONOR_AVATAR : undefined);

  const handleDetectLocation = async () => {
    setLocating(true);
    const res = await requestBrowserLocation();
    setLocating(false);
    if (!res.ok || res.latitude == null || res.longitude == null) {
      showToast(res.error || 'Could not detect browser location.', 'warning');
      return;
    }
    setLatitude(res.latitude);
    setLongitude(res.longitude);
    showToast(`GPS coordinates captured: ${formatCoords(res.latitude, res.longitude)}`, 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({
      name: name.trim() || currentUser.name,
      phone: phone.trim(),
      location: location.trim(),
      latitude,
      longitude,
      organisationName: organisationName.trim() || currentUser.organisationName,
      donorSector: currentUser.role === 'donor' ? donorSector : currentUser.donorSector,
      ngoRegistrationId:
        currentUser.role === 'ngo' ? ngoRegistrationId.trim() : currentUser.ngoRegistrationId,
      ngoCapacityPlates:
        currentUser.role === 'ngo'
          ? Math.max(20, Number(ngoCapacityPlates) || 200)
          : currentUser.ngoCapacityPlates,
      vehicleType: currentUser.role === 'delivery' ? vehicleType : currentUser.vehicleType,
      licenseNumber:
        currentUser.role === 'delivery' ? licenseNumber.trim() : currentUser.licenseNumber,
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div className="reserve-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt={currentUser.name}
            className="w-20 h-20 rounded-2xl object-cover border border-[#E5ECE8]"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-[#145A43] text-white text-2xl font-display font-bold flex items-center justify-center shrink-0">
            {currentUser.avatarInitials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold text-[#10241C]">{currentUser.name}</h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#E8F5EE] text-[#145A43]">
              <ShieldCheck className="w-3.5 h-3.5" />
              {getRoleLabel(currentUser.role)}
            </span>
          </div>
          <p className="text-sm text-[#556960] mt-0.5">
            {currentUser.organisationName || currentUser.roleTitle || currentUser.email}
          </p>
          <p className="text-xs text-[#556960] mt-1 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#087F5B]" />
            {currentUser.location} · Joined {currentUser.joinedDate}
          </p>
        </div>
        {currentUser.reputationRating && (
          <div className="bg-[#F6F8F7] border border-[#E5ECE8] rounded-xl px-4 py-3 text-right shrink-0">
            <p className="text-[11px] uppercase tracking-wide text-[#556960] font-semibold">
              Reputation
            </p>
            <p className="font-mono-num text-xl font-bold text-[#145A43]">
              {currentUser.reputationRating.toFixed(1)} / 5.0
            </p>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="reserve-card rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-bold text-[#10241C]">
            Account &amp; Location Details
          </h3>
          <p className="text-xs text-[#556960] mt-0.5">
            Coordinates and address details are stored securely in Supabase for nearby matching and Google Maps navigation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#10241C] mb-1.5">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="reserve-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#10241C] mb-1.5">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="reserve-input"
            />
          </div>

          {(currentUser.role === 'donor' || currentUser.role === 'ngo') && (
            <div>
              <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                Organisation Name
              </label>
              <input
                type="text"
                value={organisationName}
                onChange={(e) => setOrganisationName(e.target.value)}
                className="reserve-input"
              />
            </div>
          )}

          {currentUser.role === 'donor' && (
            <div>
              <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                Donor Sector
              </label>
              <select
                value={donorSector}
                onChange={(e) => setDonorSector(e.target.value as DonorSector)}
                className="reserve-input"
              >
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {currentUser.role === 'ngo' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  NGO Registration ID
                </label>
                <input
                  type="text"
                  value={ngoRegistrationId}
                  onChange={(e) => setNgoRegistrationId(e.target.value)}
                  className="reserve-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Daily Plate Capacity
                </label>
                <input
                  type="number"
                  min={20}
                  value={ngoCapacityPlates}
                  onChange={(e) => setNgoCapacityPlates(e.target.value)}
                  className="reserve-input font-mono-num"
                />
              </div>
            </>
          )}

          {currentUser.role === 'delivery' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Vehicle Type
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) =>
                    setVehicleType(e.target.value as NonNullable<UserProfile['vehicleType']>)
                  }
                  className="reserve-input"
                >
                  {VEHICLES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  License / Vehicle Registration
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  className="reserve-input"
                />
              </div>
            </>
          )}
        </div>

        {/* Location & Browser GPS */}
        <div className="pt-2 border-t border-[#E5ECE8] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#10241C]">
              Primary Address &amp; Coordinates
            </label>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] hover:text-[#145A43] cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              {locating ? 'Requesting GPS...' : 'Use Browser GPS Coordinates'}
            </button>
          </div>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Street address, area, city"
            className="reserve-input"
          />
          {latitude != null && longitude != null && (
            <p className="text-xs font-mono-num text-[#145A43] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#087F5B]" />
              Saved coordinates: {formatCoords(latitude, longitude)}
            </p>
          )}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="reserve-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
