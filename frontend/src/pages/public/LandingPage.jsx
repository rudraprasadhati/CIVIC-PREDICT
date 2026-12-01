import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Activity,
  MapPin,
  ArrowRight,
  Clock,
  CheckCircle2,
  BrainCircuit,
  Building2,
} from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { DisclaimerBanner } from '../../components/StateViews';
import api from '../../api/client';
import { formatNumberIN } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { getHomePathForRole } from '../../components/ProtectedRoute';

export default function LandingPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api
      .get('/public/landing-summary')
      .then((res) => setSummary(res.data.summary))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#172B4D] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <BrandLogo showTagline />
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={getHomePathForRole(user.role)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#172B4D] text-white text-sm font-semibold hover:bg-[#243B61] transition-colors"
              >
                Open {user.role === 'admin' ? 'Command Center' : 'Portal'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-[#172B4D] hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F28C28] text-white text-sm font-semibold hover:bg-[#DE7A1A] transition-colors shadow-sm"
                >
                  Citizen Register
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-[#172B4D] text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-amber-200">
              <Building2 className="w-3.5 h-3.5 text-[#F28C28]" />
              Bhubaneswar Smart City Corporation · Problem Statement TX-MGT-03
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Predict SLA Breaches <span className="text-[#F28C28]">Before</span> Citizens Are Kept
              Waiting.
            </h1>
            <p className="text-slate-200 text-base sm:text-lg max-w-2xl leading-relaxed">
              CivicPredict pairs automated municipal grievance routing with an explainable heuristic
              SLA risk engine and proactive escalation workflows—empowering citizens, ward
              engineers, and Smart City administrators.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F28C28] hover:bg-[#DE7A1A] text-white font-semibold text-sm shadow-md transition-colors"
              >
                Launch Demo Portal
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-colors"
              >
                Register as Citizen
              </Link>
            </div>
          </div>

          {/* Live DB Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                  Live Platform Snapshot (Synthetic Demo DB)
                </span>
                <span className="w-2 h-2 rounded-full bg-[#16845B]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#0F1D36]/70 rounded-xl p-4 border border-white/10">
                  <div className="text-xs text-slate-300">Total Grievances</div>
                  <div className="text-2xl font-bold font-mono mt-1">
                    {summary ? formatNumberIN(summary.totalGrievances) : '—'}
                  </div>
                </div>
                <div className="bg-[#0F1D36]/70 rounded-xl p-4 border border-white/10">
                  <div className="text-xs text-slate-300">Resolved Tickets</div>
                  <div className="text-2xl font-bold font-mono text-emerald-300 mt-1">
                    {summary ? formatNumberIN(summary.resolvedGrievances) : '—'}
                  </div>
                </div>
                <div className="bg-[#0F1D36]/70 rounded-xl p-4 border border-white/10">
                  <div className="text-xs text-slate-300">Proactive Risk Watch</div>
                  <div className="text-2xl font-bold font-mono text-[#F28C28] mt-1">
                    {summary ? formatNumberIN(summary.proactivelyMonitored) : '—'}
                  </div>
                </div>
                <div className="bg-[#0F1D36]/70 rounded-xl p-4 border border-white/10">
                  <div className="text-xs text-slate-300">Municipal Wings</div>
                  <div className="text-2xl font-bold font-mono text-teal-300 mt-1">
                    {summary ? formatNumberIN(summary.activeDepartments) : '—'}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Includes 12 Bhubaneswar wards, 5 municipal departments, explainable 6-factor breach
                scoring, and automated idempotent escalation rules.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8 flex-1">
        <DisclaimerBanner />

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: BrainCircuit,
              color: 'text-[#168C91] bg-[#E6F4F5]',
              title: 'Explainable Risk Estimator',
              desc: 'Scores every active ticket 0–100 across 6 weighted factors—remaining SLA, workload, history, severity, and repeat clusters.',
            },
            {
              icon: Activity,
              color: 'text-[#F28C28] bg-[#FFF4E8]',
              title: 'Proactive Escalation Engine',
              desc: 'Automatically flags tickets at risk >= 50, notifies supervisors at >= 75, and triggers urgent admin intervention at >= 90.',
            },
            {
              icon: Clock,
              color: 'text-[#172B4D] bg-slate-100',
              title: 'Role-Enforced Workflows',
              desc: 'Dedicated portals for Citizens, Department Officers, and Smart City Administrators with strict backend authorization.',
            },
            {
              icon: MapPin,
              color: 'text-[#16845B] bg-[#E7F5EF]',
              title: 'Bhubaneswar Ward GIS',
              desc: 'Interactive OpenStreetMap intelligence visualizing risk-coded grievance markers and ward-level complaint hotspots.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow transition-shadow"
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base text-[#172B4D] mt-4">{card.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>

        {/* How it works strip */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <h2 className="text-lg font-bold text-[#172B4D] mb-4">
            End-to-End Civic Resolution Lifecycle
          </h2>
          <div className="grid sm:grid-cols-3 gap-6 text-sm">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#16845B] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#172B4D]">1. Citizen Registration &amp; Routing</div>
                <p className="text-slate-600 mt-1">
                  Auto-generates ticket ID, detects nearby repeat complaints, routes to the right
                  department, and assigns SLA deadlines.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#168C91] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#172B4D]">2. Continuous Risk Scoring</div>
                <p className="text-slate-600 mt-1">
                  Recalculates heuristic risk on every status or workload change and surfaces human
                  explanations and interventions.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <AlertTriangleIconWrapper />
              <div>
                <div className="font-semibold text-[#172B4D]">3. Preventive Intervention</div>
                <p className="text-slate-600 mt-1">
                  Supervisors and admins intervene before SLA breach—rebalancing workloads and
                  recording verified resolution evidence.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-white border-t border-slate-200 py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>CivicPredict — Predict. Prevent. Resolve. (Bhubaneswar Smart City Demo)</span>
          <span>Heuristic SLA Risk Estimator · IST (UTC+05:30)</span>
        </div>
      </footer>
    </div>
  );
}

function AlertTriangleIconWrapper() {
  return <Activity className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />;
}

