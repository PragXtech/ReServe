import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { EmailOtpType } from '@supabase/supabase-js';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { ReServeLogo } from '../components/shared/ReServeLogo';
import { getDashboardPathForRole, getRoleLabel, useReServe } from '../context/ReServeContext';
import { sanitizeInternalPath } from '../lib/supabase/authRedirect';
import { getSupabaseClient, initializeSupabase } from '../lib/supabase/client';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'email',
  'recovery',
  'magiclink',
  'invite',
  'email_change',
]);

type CallbackStatus = 'verifying' | 'success' | 'error';

export function AuthCallbackPage() {
  const { syncSupabaseSession, showToast } = useReServe();
  const navigate = useNavigate();

  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [message, setMessage] = useState('Confirming your email address and loading your ReServe role...');
  const [targetRoute, setTargetRoute] = useState<string>('/login');
  const executedRef = useRef(false);

  useEffect(() => {
    if (executedRef.current) return;
    executedRef.current = true;

    let active = true;

    (async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '',
        );

        const urlError =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');

        if (urlError) {
          if (!active) return;
          setStatus('error');
          setMessage(
            `Email confirmation could not be completed: ${urlError}. Please request a fresh confirmation link or sign in.`,
          );
          return;
        }

        let client = getSupabaseClient();
        if (!client) {
          const init = await initializeSupabase();
          client = init.client;
        }

        if (!client) {
          if (!active) return;
          setStatus('error');
          setMessage(
            'Supabase authentication is not configured in this environment. Please verify SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.',
          );
          return;
        }

        const code = searchParams.get('code');
        const tokenHash = searchParams.get('token_hash');
        const rawType = searchParams.get('type') || hashParams.get('type');
        const safeNext = sanitizeInternalPath(searchParams.get('next'));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        // 1. PKCE authorization code exchange (?code=...)
        if (code) {
          const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            // Check whether detectSessionInUrl already exchanged the code cleanly
            const { data: existingData } = await client.auth.getSession();
            if (!existingData.session) {
              if (!active) return;
              setStatus('error');
              setMessage(
                `Confirmation link expired or already used (${exchangeError.message}). If your email is already confirmed, sign in directly.`,
              );
              return;
            }
          }
        }
        // 2. Email OTP / token_hash verification (?token_hash=...&type=signup|email|recovery)
        else if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
          const { error: otpError } = await client.auth.verifyOtp({
            token_hash: tokenHash,
            type: rawType as EmailOtpType,
          });
          if (otpError) {
            if (!active) return;
            setStatus('error');
            setMessage(
              `Verification link expired or invalid (${otpError.message}). Please sign in or request a new link.`,
            );
            return;
          }
        }
        // 3. Implicit hash token fallback (#access_token=...&refresh_token=...)
        else if (accessToken && refreshToken) {
          const { error: sessionError } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            if (!active) return;
            setStatus('error');
            setMessage(`Could not restore verified session: ${sessionError.message}`);
            return;
          }
        }

        // Handle password recovery flow first
        if (rawType === 'recovery' || safeNext === '/reset-password') {
          if (!active) return;
          setStatus('success');
          setTargetRoute('/reset-password');
          setMessage('Recovery link verified! Redirecting you to set a new password...');
          navigate('/reset-password', { replace: true });
          return;
        }

        // Sync verified session into ReServeContext & load/create role profile
        const syncRes = await syncSupabaseSession();
        if (!active) return;

        if (!syncRes.ok || !syncRes.user) {
          setStatus('error');
          setMessage(
            syncRes.error ||
              'Your email was verified, but no active browser session was found. Please sign in to open your dashboard.',
          );
          return;
        }

        const roleDashboard = getDashboardPathForRole(syncRes.user.role);
        setStatus('success');
        setTargetRoute(roleDashboard);
        setMessage(
          `Email verified! Opening your ${getRoleLabel(syncRes.user.role)} dashboard...`,
        );
        showToast(
          `Email confirmed! Welcome to ReServe, ${syncRes.user.name} (${getRoleLabel(syncRes.user.role)}).`,
          'success',
        );
        navigate(roleDashboard, { replace: true });
      } catch (err: unknown) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Unexpected authentication callback error.';
        setStatus('error');
        setMessage(msg);
      }
    })();

    return () => {
      active = false;
    };
  }, [navigate, showToast, syncSupabaseSession]);

  return (
    <div className="min-h-[78vh] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md reserve-card rounded-2xl p-6 sm:p-8 text-center">
        <div className="flex justify-center">
          <ReServeLogo size="md" showTagline />
        </div>

        <div className="mt-6 flex flex-col items-center">
          {status === 'verifying' && (
            <div className="w-12 h-12 rounded-xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          )}
          {status === 'success' && (
            <div className="w-12 h-12 rounded-xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          )}
          {status === 'error' && (
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
          )}

          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-4">
            {status === 'verifying'
              ? 'Verifying Your Email'
              : status === 'success'
                ? 'Email Confirmed'
                : 'Verification Needs Attention'}
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            {message}
          </p>
        </div>

        {status === 'success' && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate(targetRoute, { replace: true })}
              className="w-full py-2.5 px-4 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
            >
              Continue Now
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <Link
              to="/login"
              className="w-full sm:w-auto flex-1 py-2.5 px-4 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="w-full sm:w-auto flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Register Again
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
