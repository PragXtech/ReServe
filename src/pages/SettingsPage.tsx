import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Database,
  Eye,
  LocateFixed,
  Lock,
  Palette,
  RefreshCw,
  Shield,
  User,
} from 'lucide-react';
import { getRoleLabel, useReServe } from '../context/ReServeContext';
import { requestBrowserLocation } from '../lib/location';
import { getSupabaseReadiness } from '../lib/supabase/config';
import type { AccentColor, ThemeMode } from '../types/reserve';

const SETTINGS_SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'accessibility', label: 'Accessibility', icon: Eye },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'connected', label: 'Connected Services', icon: Database },
] as const;

const ACCENTS: Array<{ id: AccentColor; label: string; hex: string }> = [
  { id: 'emerald', label: 'Emerald', hex: '#087F5B' },
  { id: 'teal', label: 'Teal', hex: '#0F766E' },
  { id: 'amber', label: 'Amber', hex: '#B45309' },
  { id: 'forest', label: 'Forest', hex: '#145A43' },
  { id: 'sage', label: 'Sage', hex: '#2F6F4E' },
];

export function SettingsPage() {
  const {
    currentUser,
    isLiveSupabase,
    supabaseState,
    supabaseMessage,
    mapsConfigured,
    aiConfigured,
    appearance,
    updateAppearance,
    updateProfile,
    refreshWorkspace,
    resetDemoWorkspace,
    showToast,
  } = useReServe();

  const [section, setSection] = useState<(typeof SETTINGS_SECTIONS)[number]['id']>('profile');
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [latitude, setLatitude] = useState<number | null>(currentUser?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(currentUser?.longitude ?? null);
  const [organisationName, setOrganisationName] = useState(currentUser?.organisationName || '');
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState({
    urgentFailover: true,
    runnerArrival: true,
    lateNightDeals: true,
    dailyOperationsDigest: false,
  });

  useEffect(() => {
    setName(currentUser?.name || '');
    setPhone(currentUser?.phone || '');
    setLocation(currentUser?.location || '');
    setLatitude(currentUser?.latitude ?? null);
    setLongitude(currentUser?.longitude ?? null);
    setOrganisationName(currentUser?.organisationName || '');
  }, [currentUser]);

  const readiness = getSupabaseReadiness();

  const handleDetectGps = async () => {
    setLocating(true);
    const res = await requestBrowserLocation();
    setLocating(false);
    if (!res.ok || res.latitude === undefined || res.longitude === undefined) {
      showToast(res.error || 'Could not detect browser location.', 'warning');
      return;
    }
    setLatitude(res.latitude);
    setLongitude(res.longitude);
    if (!location.trim()) {
      setLocation(`${res.latitude.toFixed(4)}, ${res.longitude.toFixed(4)}`);
    }
    showToast('GPS coordinates captured. Save Profile Changes to persist.', 'success');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      showToast('Sign in to save account profile changes.', 'info');
      return;
    }
    setSaving(true);
    await updateProfile({ name, phone, location, latitude, longitude, organisationName });
    setSaving(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshWorkspace();
    setRefreshing(false);
    showToast('Workspace synchronized with backend.', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          Profile &amp; System Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your profile, theme preferences, alerts, and live Supabase database status.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Settings Left Nav */}
        <div className="lg:col-span-3 reserve-card rounded-2xl p-3 space-y-1">
          {SETTINGS_SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Settings Detail Panel */}
        <div className="lg:col-span-9 reserve-card rounded-2xl p-6">
          {section === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3.5">
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.name}
                      className="w-14 h-14 rounded-full object-cover border border-[#D8E7DF]"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full reserve-accent-bg text-white flex items-center justify-center font-display font-bold text-lg">
                      {currentUser?.avatarInitials || 'RS'}
                    </div>
                  )}
                  <div>
                    <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      {currentUser?.name || 'Not Signed In'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {currentUser?.email || 'Sign in to manage your role account'} ·{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {currentUser ? getRoleLabel(currentUser.role) : 'Visitor'}
                      </strong>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  {currentUser ? 'Account Active' : 'Guest Mode'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Organisation / Kitchen Name
                  </label>
                  <input
                    type="text"
                    value={organisationName}
                    onChange={(e) => setOrganisationName(e.target.value)}
                    placeholder="Organisation name (Donor / NGO)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Operating Location
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={locating}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      <LocateFixed className="w-3 h-3" />
                      {locating ? 'Locating...' : 'Use Browser GPS'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Neighbourhood, City"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                  {latitude !== null && longitude !== null && (
                    <p className="text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400 mt-1">
                      GPS: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>
          )}

          {section === 'appearance' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Appearance &amp; Theme
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Personalize surface brightness, primary emerald accent shade, and motion settings.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Color Mode
                </p>
                <div className="grid grid-cols-3 gap-2 max-w-sm p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  {(['light', 'dark', 'auto'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateAppearance({ theme: mode })}
                      className={`py-2 text-xs font-semibold capitalize rounded-lg transition-colors cursor-pointer ${
                        appearance.theme === mode
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Accent Colour
                </p>
                <div className="flex flex-wrap gap-3">
                  {ACCENTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateAppearance({ accent: item.id })}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                        appearance.accent === item.id
                          ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between max-w-md pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Interface Animations
                  </p>
                  <p className="text-xs text-slate-500">
                    Smooth transitions and animated dashboard progress bars
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.animationsEnabled}
                  onClick={() =>
                    updateAppearance({ animationsEnabled: !appearance.animationsEnabled })
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    appearance.animationsEnabled ? 'reserve-accent-bg' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      appearance.animationsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Notification Preferences
              </h2>
              {[
                {
                  key: 'urgentFailover' as const,
                  title: 'Urgent Rescue Continuity Alerts',
                  desc: 'Immediate alerts when a primary NGO declines and backup routing triggers.',
                },
                {
                  key: 'runnerArrival' as const,
                  title: 'Delivery Pickup & Arrival Updates',
                  desc: 'Status updates, GPS checkpoints, and handover verification codes.',
                },
                {
                  key: 'lateNightDeals' as const,
                  title: 'Late-Night Discounted Meal Drops',
                  desc: 'Notify when nearby restaurants publish late-night surplus boxes.',
                },
                {
                  key: 'dailyOperationsDigest' as const,
                  title: 'Daily Operations Summary',
                  desc: 'Daily digest of completed donations, deliveries, and buyer orders.',
                },
              ].map((pref) => (
                <div
                  key={pref.key}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[#E5EFE9] dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {pref.title}
                    </p>
                    <p className="text-xs text-slate-500">{pref.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifPrefs[pref.key]}
                    onChange={(e) => {
                      setNotifPrefs((prev) => ({ ...prev, [pref.key]: e.target.checked }));
                      showToast('Notification preference updated.', 'info');
                    }}
                    className="w-4 h-4 accent-emerald-700 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          )}

          {section === 'accessibility' && (
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Accessibility Controls
              </h2>
              <div className="flex items-center justify-between p-4 rounded-xl border border-[#E5EFE9] dark:border-slate-800">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Reduce Motion
                  </p>
                  <p className="text-xs text-slate-500">
                    Disables page entrance and transition animations globally.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={!appearance.animationsEnabled}
                  onChange={(e) => updateAppearance({ animationsEnabled: !e.target.checked })}
                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between p-4 rounded-xl border border-[#E5EFE9] dark:border-slate-800">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Compact Data Tables
                  </p>
                  <p className="text-xs text-slate-500">
                    Increases row density for donation, delivery, and order logs.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={appearance.compactTables}
                  onChange={(e) => updateAppearance({ compactTables: e.target.checked })}
                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                />
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Privacy &amp; Role Security
              </h2>
              <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
                <Shield className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Row Level Security &amp; Role Isolation Active
                  </p>
                  <p>
                    ReServe enforces dashboard route guards for Donor, NGO, Delivery Partner, and
                    Buyer accounts, backed by PostgreSQL Row Level Security policies in Supabase.
                    Service-role keys and Gemini API keys are never exposed to the browser.
                  </p>
                </div>
              </div>
            </div>
          )}

          {section === 'connected' && (
            <div className="space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Connected Services &amp; Supabase Status
              </h2>

              <div
                className={`p-4 rounded-xl border space-y-2 text-xs ${
                  isLiveSupabase
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30'
                    : 'border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  {isLiveSupabase ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  )}
                  <span>
                    Supabase Status:{' '}
                    {supabaseState === 'connected'
                      ? 'Connected (Live PostgreSQL + Auth + Storage + Realtime)'
                      : supabaseState === 'schema_pending'
                        ? 'Connected — SQL Migration Pending'
                        : supabaseState === 'error'
                          ? 'Connection Error'
                          : 'Not Configured (Sample Data Preview Mode)'}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {supabaseMessage}
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  SQL Migration Path:{' '}
                  <code className="font-mono-num">{readiness.schemaPath}</code>
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  Google Maps JavaScript API:{' '}
                  <strong>
                    {mapsConfigured
                      ? 'Configured (Interactive Maps, Markers, Routes & Places)'
                      : 'Not configured — using verified GPS checkpoints + Google Maps directions links'}
                  </strong>
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  Gemini AI Assistant &amp; Matching:{' '}
                  <strong>
                    {aiConfigured
                      ? 'Configured (Server-side Gemini API active)'
                      : 'Not configured — labeled heuristic fallback active'}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {isLiveSupabase ? (
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl reserve-accent-strong-bg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    {refreshing ? 'Syncing...' : 'Refresh Live Data from Supabase'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resetDemoWorkspace}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reset Sample Preview Data
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
