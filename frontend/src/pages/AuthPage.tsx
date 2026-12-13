import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface DemoAccount {
  label: string;
  email: string;
  password: string;
  badge: string;
}

const DEMO_ACCOUNTS: ReadonlyArray<DemoAccount> = [
  {
    label: 'Admin Box Office',
    email: 'admin@ticketledger.local',
    password: 'AdminPassword123!',
    badge: 'ADMIN',
  },
  {
    label: 'Aarav Mehta',
    email: 'aarav@ticketledger.local',
    password: 'UserPassword123!',
    badge: 'USER',
  },
  {
    label: 'Priya Sharma',
    email: 'priya@ticketledger.local',
    password: 'UserPassword123!',
    badge: 'USER',
  },
  {
    label: 'Rohan Kapoor',
    email: 'rohan@ticketledger.local',
    password: 'UserPassword123!',
    badge: 'USER',
  },
];

export function AuthPage({
  defaultMode = 'login',
}: {
  defaultMode?: 'login' | 'register';
}): React.ReactElement {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/events', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleDemoFill = (account: DemoAccount) => {
    setMode('login');
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
      navigate('/events');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication request failed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B0D14] px-3.5 py-2.5 text-sm text-[#F6F4EE] placeholder-[#F6F4EE]/35 focus:border-[#FF5A3C] focus:outline-none';

  return (
    <main className="mx-auto grid min-h-[calc(100vh-65px)] max-w-6xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8">
      {/* Left Spotlight & Demo Credentials */}
      <section className="space-y-6">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF5A3C]/40 bg-[#FF5A3C]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#FF5A3C]">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Box Office Access</span>
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold text-[#F6F4EE]">
            Enter the Stage Ledger.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#F6F4EE]/70">
            Sign in with your account or test immediately using one of the
            seeded PostgreSQL demo accounts below.
          </p>
        </div>

        <div className="ticket-surface rounded-2xl p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#F5B942]">
            One-Click Demo Auto-Fill
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => handleDemoFill(account)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0D14]/80 px-3.5 py-2.5 text-left transition hover:border-[#FF5A3C]/60"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F6F4EE]">
                    {account.badge === 'ADMIN' ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-[#F5B942]" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5 text-[#2EE59D]" />
                    )}
                    <span>{account.label}</span>
                  </div>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-[#F6F4EE]/55">
                    {account.email}
                  </p>
                </div>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#F6F4EE]/80">
                  {account.badge}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right Auth Form Card */}
      <section className="ticket-surface rounded-2xl p-7">
        <div className="flex rounded-xl border border-white/10 bg-[#0B0D14] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-[#FF5A3C] text-[#0B0D14]'
                : 'text-[#F6F4EE]/70 hover:text-[#F6F4EE]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'register'
                ? 'bg-[#FF5A3C] text-[#0B0D14]'
                : 'text-[#F6F4EE]/70 hover:text-[#F6F4EE]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Craft"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8+ chars with a letter & number"
              className={inputClass}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FF5A3C]/40 bg-[#FF5A3C]/15 px-3.5 py-2.5 text-sm text-[#FF5A3C]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#FF5A3C] px-4 py-3 text-sm font-semibold text-[#0B0D14] transition hover:bg-[#ff7157] disabled:opacity-50"
          >
            {submitting
              ? 'Processing...'
              : mode === 'login'
                ? 'Sign In'
                : 'Register Account'}
          </button>
        </form>
      </section>
    </main>
  );
}
