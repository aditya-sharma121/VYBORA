import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Info, Lock, Mail, User } from 'lucide-react';
import { VyboraLogo } from '@/components/VyboraLogo';
import { useAuth } from '@/context/AuthContext';
import { validateEmail, validatePassword } from '@/lib/validation';

type AuthTab = 'login' | 'signup' | 'forgot';

export const AuthScreen: React.FC = () => {
  const { signIn, signUp, resetPassword, enterLocalPreview, mode } = useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setFormError(emailErr);
      return;
    }

    if (tab !== 'forgot') {
      const passErr = validatePassword(password);
      if (passErr) {
        setFormError(passErr);
        return;
      }
    }

    if (tab === 'signup' && displayName.trim().length < 2) {
      setFormError('Display name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        const res = await signIn(email, password);
        if (res.error) setFormError(res.error);
      } else if (tab === 'signup') {
        const res = await signUp(email, password, displayName);
        if (res.error) {
          setFormError(res.error);
        } else if (res.needsConfirmation) {
          setNotice('Account created! Check your email to confirm your address before signing in.');
          setTab('login');
        }
      } else {
        const res = await resetPassword(email);
        if (res.error) setFormError(res.error);
        else setNotice('Password reset instructions have been sent to your email.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#050508] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-violet-700/20 blur-[140px]" />
      <div className="pointer-events-none absolute -bottom-32 right-1/4 h-96 w-96 rounded-full bg-fuchsia-700/15 blur-[140px]" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-[#0b0b12]/90 p-7 sm:p-8 shadow-2xl backdrop-blur-2xl">
        <div className="flex flex-col items-center text-center">
          <VyboraLogo size={54} showWordmark showTagline />
          <p className="mt-4 text-sm text-zinc-400">
            Private high-clarity streaming for your circle of friends.
          </p>
        </div>

        {mode === 'local-preview' && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-violet-500/25 bg-violet-500/10 p-3.5 text-xs text-violet-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <div>
              <p className="font-semibold text-violet-100">Supabase env vars not set yet</p>
              <p className="mt-0.5 text-violet-200/80">
                Running in local preview mode with built-in CC0 audio tracks. Add{' '}
                <code className="rounded bg-black/40 px-1 py-0.5">VITE_SUPABASE_URL</code> and{' '}
                <code className="rounded bg-black/40 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code> to
                enable cloud auth and syncing.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 rounded-xl bg-white/[0.04] p-1 border border-white/5">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setFormError(null);
              setNotice(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === 'login'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setFormError(null);
              setNotice(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === 'signup'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {tab === 'signup' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">Display Name</span>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aditya"
                  autoComplete="name"
                  className="w-full rounded-xl border border-white/10 bg-black/40 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-violet-500 transition"
                />
              </div>
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">Email Address</span>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-white/10 bg-black/40 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-violet-500 transition"
              />
            </div>
          </label>

          {tab !== 'forgot' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">Password</span>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-xl border border-white/10 bg-black/40 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-violet-500 transition"
                />
              </div>
            </label>
          )}

          {formError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {formError}
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl vyb-accent-gradient py-3 text-sm font-semibold text-white shadow-[0_0_24px_var(--vyb-accent-glow)] hover:brightness-110 active:scale-[0.99] transition disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                ? 'Enter VYBORA'
                : tab === 'signup'
                ? 'Create Account'
                : 'Send Reset Link'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
          {tab === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setTab('forgot');
                setFormError(null);
              }}
              className="hover:text-violet-300 transition"
            >
              Forgot password?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setFormError(null);
              }}
              className="hover:text-violet-300 transition"
            >
              Back to Sign In
            </button>
          )}
          <span className="text-zinc-600">Private Circle • 2–4 Friends</span>
        </div>

        {mode === 'local-preview' && (
          <div className="mt-5 pt-5 border-t border-white/10">
            <button
              type="button"
              onClick={() => enterLocalPreview('Aditya')}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] hover:border-violet-500/40 transition"
            >
              Launch Local Preview Now (No Backend Needed)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
