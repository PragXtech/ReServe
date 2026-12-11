import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HandHeart,
  Heart,
  HelpCircle,
  Home,
  Info,
  MapPin,
  Package,
  Plus,
  Settings,
  Shield,
  ShoppingBag,
  Truck,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getDashboardPathForRole, getRoleLabel, useReServe } from '../context/ReServeContext';
import { CommunityNeedRadar } from '../components/shared/CommunityNeedRadar';
import { ReServeAIAssistant } from '../components/shared/ReServeAIAssistant';
import {
  GreenerTomorrowCard,
  HeroRescueArtwork,
  ReServeLogo,
} from '../components/shared/ReServeLogo';
import { RescueContinuityEngine } from '../components/shared/RescueContinuityEngine';
import type { AccentColor, ThemeMode, UserRole } from '../types/reserve';

const ACCENT_SWATCHES: Array<{ id: AccentColor; color: string; label: string }> = [
  { id: 'emerald', color: '#087F5B', label: 'Emerald' },
  { id: 'teal', color: '#0F766E', label: 'Teal' },
  { id: 'amber', color: '#D97706', label: 'Amber' },
  { id: 'forest', color: '#145A43', label: 'Forest' },
  { id: 'sage', color: '#2F6F4E', label: 'Sage' },
];

export function LandingHomePage() {
  const {
    currentUser,
    isSupabaseAuthActive,
    appearance,
    updateAppearance,
    donations,
    ngoRequirements,
    deliveries,
    sellListings,
    notifications,
    loginWithDemoRole,
    showToast,
  } = useReServe();
  const navigate = useNavigate();

  const [nowLabel, setNowLabel] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  );
  const [activeSettingsTab, setActiveSettingsTab] = useState<string>('Profile');

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const displayName = currentUser?.name || (isSupabaseAuthActive ? 'Guest' : 'Pragathi');
  const displayEmail =
    currentUser?.email || (isSupabaseAuthActive ? 'Sign in to access your role' : 'pragathi@reserve.org');
  const displayRole = currentUser ? getRoleLabel(currentUser.role) : 'Visitor';

  const activeDonationsCount = donations.filter((d) => d.status !== 'Completed' && d.status !== 'NGO Rejected').length;
  const openNgoNeedsCount = ngoRequirements.filter((r) => r.status !== 'Fulfilled').length;
  const activeDeliveriesCount = deliveries.filter(
    (d) => d.status !== 'Handed Over' && d.status !== 'Rejected',
  ).length;
  const activeOffersCount = sellListings.filter((l) => l.availableQuantity > 0).length;
  const totalPlatesRescued = donations.reduce((sum, d) => sum + d.estimatedPlates, 0);

  const recentAlerts = notifications.slice(0, 3);

  const handlePrimaryCta = () => {
    if (currentUser) {
      navigate(getDashboardPathForRole(currentUser.role));
    } else {
      navigate('/register');
    }
  };

  const handleRoleQuickEnter = (role: UserRole) => {
    if (currentUser && currentUser.role !== role) {
      showToast(
        `Signed in as ${getRoleLabel(currentUser.role)}. Sign out first to switch to ${getRoleLabel(role)}.`,
        'warning',
      );
      navigate(getDashboardPathForRole(currentUser.role));
      return;
    }
    if (!currentUser) {
      if (isSupabaseAuthActive) {
        navigate('/login');
        return;
      }
      const user = loginWithDemoRole(role);
      if (!user) {
        navigate('/login');
        return;
      }
    }
    navigate(getDashboardPathForRole(role));
  };

  return (
    <div className="space-y-5">
      {/* ROW 1: Hero Section (Left 7 cols) + Welcome Panel & Compact Radar/Alerts (Right 5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Hero Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="xl:col-span-7 reserve-card rounded-2xl p-6 flex flex-col justify-between overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-6 space-y-4">
              <ReServeLogo size="md" />
              <div className="space-y-2">
                <h1 className="font-display font-bold text-3xl sm:text-[34px] leading-[1.15] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  Every Meal Matters.
                  <br />
                  Every Minute Counts.
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Serving What&apos;s Needed. Saving What&apos;s Wasted. Connect surplus food donors,
                  NGOs, independent delivery partners, and local buyers in one live rescue network.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handlePrimaryCta}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full reserve-accent-strong-bg text-white text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  {currentUser ? `Open ${displayRole} Hub` : 'Get Started'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#role-workspaces"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Explore Roles
                </a>
              </div>
            </div>

            <div className="md:col-span-6 h-full">
              <HeroRescueArtwork />
            </div>
          </div>

          {/* 3 operational workflow pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#E9F1EC] dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleRoleQuickEnter('donor')}
              className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F3F8F5] dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Utensils className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Donate</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Surplus Food</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleRoleQuickEnter('buyer')}
              className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F3F8F5] dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Buy &amp; Sell</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Discounted Meals</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleRoleQuickEnter('ngo')}
              className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F3F8F5] dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Coordinate</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">NGO Distribution</p>
              </div>
            </button>
          </div>
        </motion.section>

        {/* Right Column: Welcome Panel + Compact Radar & Urgent Alerts */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Welcome Panel with Operational Counts */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
            className="reserve-card rounded-2xl p-5"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <HandHeart className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
                    Welcome{currentUser ? ` back, ${displayName}` : ' to ReServe'}!
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Live operational overview across all four roles.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono-num font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                <Clock className="w-3.5 h-3.5" />
                {nowLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl p-3 bg-[#EFF9F3] dark:bg-emerald-950/40">
                <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mb-2" />
                <p className="font-display font-bold text-lg text-slate-900 dark:text-white tabular-nums">
                  {activeDonationsCount}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Active Donations</p>
              </div>

              <div className="rounded-xl p-3 bg-[#FEF7E8] dark:bg-amber-950/35">
                <Users className="w-4 h-4 text-amber-600 dark:text-amber-400 mb-2" />
                <p className="font-display font-bold text-lg text-slate-900 dark:text-white tabular-nums">
                  {openNgoNeedsCount}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Open NGO Needs</p>
              </div>

              <div className="rounded-xl p-3 bg-[#EEF8F2] dark:bg-teal-950/35">
                <Truck className="w-4 h-4 text-teal-700 dark:text-teal-400 mb-2" />
                <p className="font-display font-bold text-lg text-slate-900 dark:text-white tabular-nums">
                  {activeDeliveriesCount}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Active Deliveries</p>
              </div>

              <div className="rounded-xl p-3 bg-[#F4F9F5] dark:bg-slate-800/60">
                <ShoppingBag className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mb-2" />
                <p className="font-display font-bold text-lg text-slate-900 dark:text-white tabular-nums">
                  {activeOffersCount}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Live Food Offers</p>
              </div>
            </div>
          </motion.section>

          {/* Compact Radar + Urgent Alerts Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            <CommunityNeedRadar variant="compact" onViewMap={() => navigate('/community')} />

            {/* Urgent Alerts Card */}
            <div className="reserve-card rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Recent Activity Alerts
                  </h3>
                  <Link
                    to="/notifications"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    View All
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {recentAlerts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No active operational alerts right now. New donations, dispatches, and orders will appear here.
                  </p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {recentAlerts.map((alert) => (
                      <div key={alert.id} className="flex items-start gap-2">
                        {alert.category === 'urgent' ? (
                          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        ) : alert.category === 'delivery' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 leading-snug truncate">
                            {alert.title}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400 line-clamp-1">
                            {alert.message}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleRoleQuickEnter('donor')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/50 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  New Donation
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleQuickEnter('delivery')}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  Track Delivery
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: Rescue Continuity Engine + Expanded Community Need Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-6">
          <RescueContinuityEngine onViewDetails={() => navigate('/notifications')} />
        </div>

        <div className="xl:col-span-6">
          <CommunityNeedRadar variant="expanded" onViewMap={() => navigate('/community')} />
        </div>
      </div>

      {/* ROW 3: Profile & Appearance Settings + Mobile Preview + ReServe AI Assistant + Mission Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Profile & Appearance Settings Module */}
        <section className="xl:col-span-5 reserve-card rounded-2xl p-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 h-full">
            <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-r border-slate-100 dark:border-slate-800 pb-3 sm:pb-0 sm:pr-3 space-y-1">
              <p className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-2">
                Settings
              </p>
              {['Profile', 'Appearance', 'Notifications', 'Security'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveSettingsTab(tab)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeSettingsTab === tab
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
              <Link
                to="/settings"
                className="inline-flex items-center gap-1 pt-2 px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Manage All
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={displayName}
                      className="w-10 h-10 rounded-full object-cover border border-[#D8E7DF] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full reserve-accent-bg text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
                      {currentUser?.avatarInitials || 'RS'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{displayEmail}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Role Information
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {displayRole} · {currentUser?.roleTitle || 'Not Signed In'}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1 pt-0.5">
                    <Shield className="w-3.5 h-3.5" />
                    {currentUser ? 'Role Session Active' : 'Role-Protected Access'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Appearance
                  </p>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(['dark', 'light', 'auto'] as ThemeMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateAppearance({ theme: mode })}
                        className={`py-1 text-[11px] font-medium capitalize rounded-md transition-colors cursor-pointer ${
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

                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Accent Colour
                  </p>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => updateAppearance({ accent: swatch.id })}
                        title={swatch.label}
                        aria-label={`Accent ${swatch.label}`}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          appearance.accent === swatch.id
                            ? 'ring-2 ring-offset-2 ring-emerald-700 scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.color }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Animations
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={appearance.animationsEnabled}
                    onClick={() =>
                      updateAppearance({ animationsEnabled: !appearance.animationsEnabled })
                    }
                    className={`w-10 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                      appearance.animationsEnabled ? 'reserve-accent-bg' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                        appearance.animationsEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Dashboard Quick Preview */}
        <section className="xl:col-span-2 reserve-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <span className="font-display font-bold text-xs text-emerald-800 dark:text-emerald-300">
              ReServe Mobile
            </span>
            <Settings className="w-3.5 h-3.5 text-slate-400" />
          </div>

          <div className="space-y-3 my-3">
            <div className="rounded-xl bg-[#EFF9F3] dark:bg-emerald-950/40 p-3 flex items-center justify-between">
              <div>
                <p className="font-display font-bold text-base text-slate-900 dark:text-white tabular-nums">
                  {totalPlatesRescued.toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Plates Listed</p>
              </div>
              <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>

            <div className="rounded-xl bg-[#EEF8F2] dark:bg-teal-950/35 p-3 flex items-center justify-between">
              <div>
                <p className="font-display font-bold text-base text-slate-900 dark:text-white tabular-nums">
                  {activeDeliveriesCount}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Live Routes</p>
              </div>
              <Truck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-slate-500">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex flex-col items-center text-[10px] hover:text-emerald-700 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/community')}
              className="flex flex-col items-center text-[10px] hover:text-emerald-700 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>NGOs</span>
            </button>
            <button
              type="button"
              onClick={() => handleRoleQuickEnter('donor')}
              className="w-7 h-7 rounded-full reserve-accent-strong-bg text-white flex items-center justify-center cursor-pointer"
              aria-label="Quick donate"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/help')}
              className="flex flex-col items-center text-[10px] hover:text-emerald-700 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Support</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex flex-col items-center text-[10px] hover:text-emerald-700 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Profile</span>
            </button>
          </div>
        </section>

        {/* ReServe AI Assistant */}
        <div className="xl:col-span-3">
          <ReServeAIAssistant compact />
        </div>

        {/* Mission Card */}
        <div className="xl:col-span-2">
          <GreenerTomorrowCard />
        </div>
      </div>

      {/* Four Interconnected Role Dashboards Directory */}
      <section id="role-workspaces" className="reserve-card rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              Four Interconnected Role Dashboards
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Every action syncs across one shared operational database. Sign in with your role to begin.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            Register Your Account
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              role: 'donor' as UserRole,
              title: 'Donation Dashboard',
              audience: 'Restaurants · Wedding Halls · Concerts',
              desc: 'List multi-item surplus batches with photos, match nearby NGOs, sell discounted surplus meals, and track ratings.',
              icon: HandHeart,
            },
            {
              role: 'ngo' as UserRole,
              title: 'NGO Dashboard',
              audience: 'Community Kitchens · Shelters · Trusts',
              desc: 'Post plate requirements, combine multiple donors toward one target, assign delivery partners, and verify handover.',
              icon: Users,
            },
            {
              role: 'delivery' as UserRole,
              title: 'Delivery Partner Hub',
              audience: 'Independent Runners · Cold-Chain Vans',
              desc: 'Accept rescue dispatches, share opt-in GPS checkpoints, verify OTP handover, and track delivery earnings.',
              icon: Truck,
            },
            {
              role: 'buyer' as UserRole,
              title: 'Buyer Marketplace',
              audience: 'Local Customers · Late-Night Diners',
              desc: 'Discover nearby discounted meals & late-night offers, track orders live, and unlock Free Delivery at 15 orders.',
              icon: ShoppingBag,
            },
          ].map((card) => {
            const Icon = card.icon;
            const isCurrent = currentUser?.role === card.role;
            return (
              <div
                key={card.role}
                className="rounded-xl border border-[#E5EFE9] dark:border-slate-800 bg-[#FAFDFB] dark:bg-slate-900/50 p-4 flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {card.audience}
                  </p>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mt-0.5">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-2">
                    {card.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRoleQuickEnter(card.role)}
                  className={`mt-4 w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'reserve-accent-bg text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-600 hover:text-emerald-700'
                  }`}
                >
                  {isCurrent
                    ? 'Open My Workspace'
                    : isSupabaseAuthActive
                      ? `Sign In as ${getRoleLabel(card.role)}`
                      : `Preview as ${getRoleLabel(card.role)}`}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
