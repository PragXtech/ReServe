import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  HandHeart,
  Loader2,
  Lock,
  Mail,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react';
import { getDashboardPathForRole, useReServe } from '../context/ReServeContext';
import { ReServeLogo } from '../components/shared/ReServeLogo';
import type { UserRole } from '../types/reserve';

const DEMO_ROLES: Array<{
  role: UserRole;
  title: string;
  email: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'donor',
    title: 'Donor',
    email: 'pragathi@reserve.org',
    subtitle: 'Emerald Courtyard Kitchen · Donate & Sell Surplus',
    icon: HandHeart,
  },
  {
    role: 'ngo',
    title: 'NGO Partner',
    email: 'ananya@hopefoundation.org',
    subtitle: 'Hope Foundation · Coordinate & Accept Food',
    icon: Users,
  },
  {
    role: 'delivery',
    title: 'Delivery Partner',
    email: 'karthik.runner@reserve.org',
    subtitle: 'Refrigerated Van · Route & Handover',
    icon: Truck,
  },
  {
    role: 'buyer',
    title: 'Buyer',
    email: 'meera.nair@gmail.com',
    subtitle: '14/15 Late-Night Orders · Discounted Meals',
    icon: ShoppingBag,
  },
];

export function LoginPage() {
  const {
    login,
    loginWithDemoRole,
    requestPasswordReset,
    isSupabaseAuthActive,
    supabaseState,
    supabaseMessage,
  } = useReServe();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (supabaseState === 'unconfigured') {
      setEmail((prev) => prev || 'pragathi@reserve.org');
      setPassword((prev) => prev || 'password123');
    } else if (isSupabaseAuthActive) {
      setEmail((prev) => (prev === 'pragathi@reserve.org' ? '' : prev));
      setPassword((prev) => (prev === 'password123' ? '' : prev));
    }
  }, [supabaseState, isSupabaseAuthActive]);

  // Forgot password state
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetNotice, setResetNotice] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);

    if (!result.ok || !result.role) {
      setError(result.error || 'Unable to sign in.');
      return;
    }
    navigate(getDashboardPathForRole(result.role), { replace: true });
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetNotice('');
    setResetSubmitting(true);
    const result = await requestPasswordReset(resetEmail || email);
    setResetSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Unable to send password reset email.');
      return;
    }
    setResetNotice(result.message || 'Password reset link sent.');
  };

  const handleDemoSignIn = (role: UserRole) => {
    const user = loginWithDemoRole(role);
    if (user) {
      navigate(getDashboardPathForRole(user.role), { replace: true });
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center py-6 px-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Login / Forgot Password Card */}
        <div className="lg:col-span-6 reserve-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <ReServeLogo size="md" showTagline />

            {!showReset ? (
              <>
                <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white mt-6">
                  Sign in to ReServe
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Your registered role automatically routes you to your authorized dashboard.
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus-within:border-emerald-600">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@organisation.org"
                        className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowReset(true);
                          setResetEmail(email);
                          setError('');
                          setResetNotice('');
                        }}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus-within:border-emerald-600">
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Signing In...
                      </>
                    ) : (
                      <>
                        Sign In &amp; Open Dashboard
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white mt-6">
                  Reset Password
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Enter your account email and we will send you a password recovery link.
                </p>

                <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Account Email Address
                    </label>
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus-within:border-emerald-600">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@organisation.org"
                        className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2">
                      {error}
                    </p>
                  )}

                  {resetNotice && (
                    <p className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{resetNotice}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="w-full py-2.5 px-4 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    {resetSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending Reset Link...
                      </>
                    ) : (
                      'Send Password Reset Link'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowReset(false);
                      setError('');
                      setResetNotice('');
                    }}
                    className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>New to ReServe?</span>
            <Link to="/register" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
              Create Role Account
            </Link>
          </div>
        </div>

        {/* Right Panel: Live Supabase Info OR Isolated Sample Preview Accounts */}
        <div className="lg:col-span-6 reserve-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between bg-[#FAFDFB] dark:bg-[#111D18]">
          {isSupabaseAuthActive ? (
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Database className="w-4 h-4" />
                <span>Live Supabase Authentication Active</span>
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-2">
                Automatic Role Routing
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                ReServe verifies your email and credentials with Supabase Auth and loads your assigned
                role automatically. You are routed directly to your permitted dashboard without
                re-selecting your role.
              </p>
              {supabaseState === 'schema_pending' && (
                <p className="mt-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                  {supabaseMessage}
                </p>
              )}

              <div className="mt-5 space-y-2.5">
                {DEMO_ROLES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.role}
                      className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5EFE9] dark:border-slate-800 flex items-center gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title} Dashboard
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Sample Data Preview Mode · {supabaseState === 'schema_pending' ? 'SQL Migration Pending' : 'Supabase Not Configured'}
              </p>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-1">
                Quick Role Preview
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {supabaseMessage} Explore any of the four role-protected dashboards locally using
                isolated sample accounts (default password: <span className="font-mono-num">password123</span>).
              </p>

              <div className="mt-5 space-y-2.5">
                {DEMO_ROLES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => handleDemoSignIn(item.role)}
                      className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5EFE9] dark:border-slate-800 hover:border-emerald-500 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="mt-5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Role isolation is strictly enforced: signing in as one role prevents direct URL access
            to other roles&apos; dashboards until you sign out.
          </p>
        </div>
      </div>
    </div>
  );
}
