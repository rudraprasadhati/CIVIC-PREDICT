import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ArrowLeft, Shield, UserCheck, Wrench } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { ErrorBanner } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { getHomePathForRole } from '../../components/ProtectedRoute';

const DEMO_ACCOUNTS = [
  {
    role: 'Citizen',
    name: 'Aarav Mishra',
    email: 'citizen@civicpredict.in',
    password: 'Password@123',
    icon: UserCheck,
    badge: 'bg-emerald-50 text-[#16845B] border-emerald-200',
  },
  {
    role: 'Department Officer',
    name: 'Er. Pradeep Pattnaik (Roads)',
    email: 'officer.roads@civicpredict.in',
    password: 'Password@123',
    icon: Wrench,
    badge: 'bg-teal-50 text-[#168C91] border-teal-200',
  },
  {
    role: 'Administrator',
    name: 'Subhashis Mohanty (Commissioner)',
    email: 'admin@civicpredict.in',
    password: 'Password@123',
    icon: Shield,
    badge: 'bg-amber-50 text-[#F28C28] border-amber-200',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
    setSubmitting(true);
    try {
      const user = await login(acc.email, acc.password);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2] flex flex-col justify-center py-10 px-4">
      <div className="max-w-4xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#172B4D]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <BrandLogo size="sm" />
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-stretch">
          {/* Login Form */}
          <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-[#172B4D]">Sign in to CivicPredict</h1>
            <p className="text-sm text-slate-500 mt-1">
              Access your Citizen, Department Officer, or Smart City Command workspace.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <ErrorBanner message={error} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@civicpredict.in"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#F28C28]/40 focus:border-[#F28C28]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#F28C28]/40 focus:border-[#F28C28]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#172B4D] hover:bg-[#243B61] disabled:opacity-60 text-white font-semibold text-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-sm text-slate-600 text-center">
              New citizen in Bhubaneswar?{' '}
              <Link to="/register" className="font-semibold text-[#F28C28] hover:underline">
                Create a citizen account
              </Link>
            </p>
          </div>

          {/* Demo Credentials Panel */}
          <div className="md:col-span-5 bg-[#172B4D] text-white rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold">Demo Login Accounts</h2>
              <p className="text-xs text-slate-300 mt-1">
                Simulated Bhubaneswar municipal dataset. Click any role below to sign in instantly:
              </p>

              <div className="mt-4 space-y-3">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoFill(acc)}
                      className="w-full text-left p-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F28C28]">
                          <Icon className="w-3.5 h-3.5" />
                          {acc.role}
                        </span>
                        <span className="text-[11px] text-slate-300">Click to Sign In</span>
                      </div>
                      <div className="text-sm font-semibold mt-1">{acc.name}</div>
                      <div className="text-[11px] font-mono text-slate-300 mt-0.5">
                        {acc.email} / {acc.password}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/15 text-[11px] text-slate-300">
              Additional officers seeded: <span className="font-mono">officer.drainage@</span>,{' '}
              <span className="font-mono">officer.sanitation@</span>,{' '}
              <span className="font-mono">officer.water@</span>,{' '}
              <span className="font-mono">officer.lighting@civicpredict.in</span> (same password).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

