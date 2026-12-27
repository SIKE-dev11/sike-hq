import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { SikeOrbitCanvas } from './SikeOrbitCanvas';

type EmailMode = 'signin' | 'signup' | 'reset';

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.27v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29a7.18 7.18 0 0 1 0-4.58v-3.1H1.27a12 12 0 0 0 0 10.78l4.01-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.1c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

export const AuthScreen: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendRecoveryEmail,
    loadingAction,
    error,
    notice,
    clearMessages,
  } = useAuth();

  const [mode, setMode] = useState<EmailMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const busy = loadingAction !== null;

  const switchMode = (next: EmailMode) => {
    setMode(next);
    clearMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signin') {
      await signInWithEmail(email, password);
    } else if (mode === 'signup') {
      await registerWithEmail(email, password, displayName);
    } else {
      await sendRecoveryEmail(email);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col justify-center items-center px-4 py-8 lg:px-10 relative overflow-hidden"
      style={{ backgroundColor: '#0c120d' }}
    >
      {/* Subtle botanical sage ambient glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 56% 48% at 24% 38%, rgba(94, 139, 105, 0.22), transparent 64%), radial-gradient(ellipse 46% 44% at 82% 72%, rgba(142, 196, 153, 0.12), transparent 62%)',
        }}
      />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        {/* Left: 3D Glowing SIKE Orbit Centerpiece */}
        <section className="lg:col-span-6 flex flex-col items-center text-center">
          <div className="w-full max-w-md lg:max-w-lg">
            <div className="hidden lg:block">
              <SikeOrbitCanvas />
            </div>
            <div className="block lg:hidden">
              <SikeOrbitCanvas compact />
            </div>
          </div>
          <div className="mt-1 lg:mt-2 max-w-sm">
            <h1 className="font-headline text-xl lg:text-2xl font-semibold text-on-surface tracking-tight text-balance">
              AI Company Control Center
            </h1>
            <p className="text-xs lg:text-sm text-on-surface-variant mt-1.5 leading-relaxed">
              Sign in to access the 3D indoor studio, 20 permanent employee roles, and handle performance analytics.
            </p>
          </div>
        </section>

        {/* Right: Dark Olive & Sage Glassmorphic Auth Card */}
        <section
          aria-label="Sign in to SIKE"
          className="lg:col-span-6 w-full max-w-md mx-auto glass-panel border rounded-2xl p-6 sm:p-7 flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Welcome back
            </h2>
            <p className="text-xs text-on-surface-variant">
              Continue with Google or use your backup email and password for account recovery.
            </p>
          </div>

          {/* Primary Google Sign-In */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            className="w-full h-11 px-4 rounded-xl border border-primary/40 bg-[#18241b]/90 hover:bg-[#1f3023] hover:border-primary/70 text-sm font-medium text-on-surface inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60 cursor-pointer"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(208, 232, 212, 0.14), 0 6px 18px -8px rgba(94, 139, 105, 0.38)',
            }}
          >
            {loadingAction === 'google' ? (
              <span className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            ) : (
              <GoogleMark />
            )}
            <span>{loadingAction === 'google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
          </button>

          {/* Subtle divider */}
          <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
            <span className="h-px flex-1 bg-white/[0.09]" />
            <span>Backup email recovery</span>
            <span className="h-px flex-1 bg-white/[0.09]" />
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Backup email options"
            className="grid grid-cols-3 rounded-lg border glass-inset p-0.5 text-xs"
          >
            {(
              [
                { id: 'signin', label: 'Sign In' },
                { id: 'signup', label: 'Create' },
                { id: 'reset', label: 'Reset' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => switchMode(tab.id)}
                className={`py-1.5 rounded-md font-medium transition-colors border whitespace-nowrap ${
                  mode === tab.id
                    ? 'glass-nav-active text-primary'
                    : 'text-on-surface-variant hover:text-on-surface border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Inline Error or Recovery Notice */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-error/45 bg-error-container/75 px-3 py-2 text-xs text-on-error-container leading-relaxed"
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="rounded-lg border border-primary/45 bg-primary-container/75 px-3 py-2 text-xs text-on-primary-container leading-relaxed"
            >
              {notice}
            </div>
          )}

          {/* Backup Email / Password Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
            {mode === 'signup' && (
              <label className="flex flex-col gap-1.5 text-xs">
                <span className="text-on-surface-variant font-medium">Display name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="h-10 px-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant/65 focus:border-primary"
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5 text-xs">
              <span className="text-on-surface-variant font-medium">Email address</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant/65 focus:border-primary"
                />
              </div>
            </label>

            {mode !== 'reset' && (
              <label className="flex flex-col gap-1.5 text-xs">
                <span className="flex items-center justify-between">
                  <span className="text-on-surface-variant font-medium">Password</span>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-[11px] text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                    className="w-full h-10 pl-9 pr-10 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant/65 focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 h-11 px-4 rounded-xl glass-btn-primary text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
            >
              {loadingAction === 'email-signin' ||
              loadingAction === 'email-signup' ||
              loadingAction === 'reset' ? (
                <span className="w-4 h-4 rounded-full border-2 border-on-primary/30 border-t-on-primary animate-spin" />
              ) : mode === 'reset' ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
              <span>
                {mode === 'signin'
                  ? 'Sign in with Email'
                  : mode === 'signup'
                  ? 'Create Backup Account'
                  : 'Send Recovery Email'}
              </span>
            </button>
          </form>

          {/* Session persistence assurance */}
          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
              Session stays signed in on this device
            </span>
            <span className="font-mono text-primary/90">Persistent</span>
          </div>
        </section>
      </div>
    </div>
  );
};
