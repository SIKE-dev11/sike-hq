import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  Eye,
  EyeOff,
  Github,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { OFFICIAL_REPO_URL } from '../../services/auth/buildConfigCheck';
import { SikeOrbitCanvas } from './SikeOrbitCanvas';

export const AuthScreen: React.FC = () => {
  const {
    buildCheckStatus,
    buildCheckReason,
    loadingAction,
    error,
    notice,
    retryBuildCheck,
  } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [manualRecoveryOpen, setManualRecoveryOpen] = useState(false);

  const repoLinkRef = useRef<HTMLAnchorElement | null>(null);
  const busy = loadingAction === 'build-check' || buildCheckStatus === 'checking';
  const configInvalid = buildCheckStatus === 'invalid';
  const showRecoveryModal = configInvalid || manualRecoveryOpen;

  useEffect(() => {
    if (!showRecoveryModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    repoLinkRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !configInvalid) {
        setManualRecoveryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showRecoveryModal, configInvalid]);

  const handleCredentialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setManualRecoveryOpen(true);
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col justify-center items-center px-5 py-8 lg:px-12 xl:px-16 relative overflow-hidden"
      style={{ backgroundColor: '#09100b' }}
    >
      {/* Emerald & Sage core atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 58% 54% at 32% 48%, rgba(94, 139, 105, 0.24), transparent 64%), radial-gradient(ellipse 42% 44% at 80% 72%, rgba(52, 211, 153, 0.09), transparent 62%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1380px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left: Generous Hero Column with Enlarged Faceted Wireframe Sphere & SK Monogram */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col items-center justify-center text-center">
          <div className="w-full max-w-xl lg:max-w-2xl xl:max-w-[700px]">
            <div className="hidden lg:block">
              <SikeOrbitCanvas />
            </div>
            <div className="block lg:hidden">
              <SikeOrbitCanvas compact />
            </div>
          </div>
          <div className="-mt-2 lg:-mt-4 flex flex-col items-center max-w-md">
            <span
              className="font-headline text-2xl lg:text-3xl font-bold tracking-[0.34em] pl-[0.34em] text-[#e4f0e7] select-none mb-2"
              style={{
                textShadow: '0 0 18px rgba(142, 196, 153, 0.48)',
              }}
            >
              SIKE
            </span>
            <h1 className="font-headline text-xl lg:text-2xl font-semibold text-on-surface tracking-tight text-balance">
              AI Company Control Center
            </h1>
            <p className="text-xs lg:text-sm text-primary/85 tracking-wide mt-1.5">
              Autonomous Social Media &amp; AI Workflow Engine
            </p>
          </div>
        </section>

        {/* Right: Glassmorphic Session Locked Login Card positioned to the right */}
        <section
          aria-label="SIKE login and session status"
          className="lg:col-span-5 xl:col-span-4 w-full max-w-md mx-auto lg:ml-auto lg:mr-0 glass-panel border rounded-2xl p-6 sm:p-7 flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {configInvalid ? 'Configuration Required' : 'Session Locked'}
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {configInvalid
                ? 'The built-in configuration file could not be verified. Download the official repository to restore access.'
                : 'Sign in with your configured credentials or re-run the automated build check to unlock the dashboard.'}
            </p>
          </div>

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

          {/* Username & Password Form */}
          <form onSubmit={handleCredentialSubmit} className="flex flex-col gap-3.5" noValidate>
            <div className="flex flex-col gap-1.5 text-xs">
              <label htmlFor="sike-username" className="text-on-surface-variant font-medium">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="sike-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant/65 focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-xs">
              <label htmlFor="sike-password" className="text-on-surface-variant font-medium">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="sike-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-1 h-11 px-4 rounded-xl glass-btn-primary text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          </form>

          {/* Subtle divider + automated build check unlock */}
          <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
            <span className="h-px flex-1 bg-white/[0.09]" />
            <span>Automated build check</span>
            <span className="h-px flex-1 bg-white/[0.09]" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void retryBuildCheck()}
            className="h-10 px-4 rounded-xl border border-primary/40 bg-[#18241b]/90 hover:bg-[#1f3023] hover:border-primary/70 text-xs font-medium text-on-surface inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary ${busy ? 'animate-spin' : ''}`} />
            <span>{busy ? 'Verifying Build Config…' : 'Verify Build & Enter Dashboard'}</span>
          </button>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
              Automated startup check
            </span>
            <span className="font-mono text-emerald-300/90">
              {buildCheckStatus === 'valid'
                ? 'Verified'
                : buildCheckStatus === 'checking'
                ? 'Checking…'
                : 'Blocked'}
            </span>
          </div>
        </section>
      </div>

      {/* Prominent Recovery Overlay Modal (config invalid OR manual login attempted) */}
      {showRecoveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="config-recovery-title"
          aria-describedby="config-recovery-desc"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060a07]/82 backdrop-blur-md"
          onClick={(e) => {
            if (!configInvalid && e.target === e.currentTarget) {
              setManualRecoveryOpen(false);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-emerald-400/35 bg-[#101912]/95 p-6 sm:p-7 flex flex-col gap-5 relative"
            style={{
              boxShadow:
                '0 24px 64px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(142, 196, 153, 0.14), inset 0 1px 0 rgba(208, 232, 212, 0.12)',
            }}
          >
            {!configInvalid && (
              <button
                type="button"
                onClick={() => setManualRecoveryOpen(false)}
                aria-label="Close modal"
                className="absolute right-4 top-4 w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-white/[0.08] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <div className="flex items-start gap-3.5 pr-8">
              <div className="w-11 h-11 rounded-xl border border-primary/45 bg-primary-container/70 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="flex flex-col gap-1">
                <h3
                  id="config-recovery-title"
                  className="font-headline text-base sm:text-lg font-semibold text-on-surface"
                >
                  {configInvalid ? 'Internal Configuration Invalid' : 'Access Configuration Required'}
                </h3>
                <p
                  id="config-recovery-desc"
                  className="text-xs sm:text-sm text-on-surface-variant leading-relaxed"
                >
                  Please download the official repository from GitHub to configure your access.
                </p>
              </div>
            </div>

            {configInvalid && buildCheckReason && (
              <div className="rounded-lg border border-error/35 bg-error-container/45 px-3 py-2 text-[11px] text-on-error-container leading-relaxed">
                {buildCheckReason}
              </div>
            )}

            <div className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2.5 flex items-center gap-2.5 text-[11px] text-on-surface-variant font-mono break-all">
              <Github className="w-4 h-4 text-primary shrink-0" />
              <span>https://github.com/SIKE-dev11/sike-hq</span>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              {configInvalid ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void retryBuildCheck()}
                  className="h-10 px-4 rounded-xl border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-on-surface inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>Retry Check</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setManualRecoveryOpen(false)}
                  className="h-10 px-4 rounded-xl border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-on-surface transition-colors cursor-pointer"
                >
                  Close
                </button>
              )}
              <a
                ref={repoLinkRef}
                href={OFFICIAL_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-xl glass-btn-primary text-on-primary text-xs font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
              >
                <Github className="w-4 h-4" />
                <span>Download Official Repo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
