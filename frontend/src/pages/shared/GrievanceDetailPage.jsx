import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  Clock,
  MapPin,
  ShieldAlert,
  CheckCircle2,
  RotateCcw,
  Star,
  RefreshCw,
  UserCheck,
  Send,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import SLACountdown from '../../components/SLACountdown';
import { formatDateTimeIN } from '../../utils/formatters';
import { LoadingState, ErrorBanner } from '../../components/StateViews';

const ALLOWED_TRANSITIONS = {
  Open: ['Assigned', 'In Progress', 'Escalated', 'Rejected'],
  Assigned: ['In Progress', 'On Hold', 'Escalated', 'Resolved', 'Rejected'],
  'In Progress': ['On Hold', 'Escalated', 'Resolved', 'Rejected'],
  'On Hold': ['In Progress', 'Escalated', 'Resolved', 'Rejected'],
  Escalated: ['Assigned', 'In Progress', 'On Hold', 'Resolved', 'Rejected'],
  Resolved: ['Reopened'],
  Reopened: ['Assigned', 'In Progress', 'Escalated', 'Resolved'],
  Rejected: ['Reopened'],
};

export default function GrievanceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [detail, setDetail] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Citizen forms
  const [reopenReason, setReopenReason] = useState('');
  const [feedbackForm, setFeedbackForm] = useState({
    rating: 5,
    timelinessRating: 5,
    communicationRating: 5,
    resolvedSatisfactorily: true,
    comment: '',
  });

  // Officer forms
  const [statusForm, setStatusForm] = useState({ status: '', remarks: '' });
  const [resolutionFile, setResolutionFile] = useState(null);
  const [reassignReq, setReassignReq] = useState({ reason: '', suggestedDepartment: '' });

  // Admin forms
  const [adminAssign, setAdminAssign] = useState({ departmentId: '', officerId: '', remarks: '' });
  const [manualEscReason, setManualEscReason] = useState('');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/grievances/${id}`);
      setDetail(data);
      const g = data.grievance;
      const nextOpts = ALLOWED_TRANSITIONS[g.status] || [];
      setStatusForm({ status: nextOpts[0] || g.status, remarks: '' });
      setAdminAssign({
        departmentId: g.department?._id || '',
        officerId: g.assignedOfficer?._id || '',
        remarks: '',
      });
    } catch (err) {
      setError(err.message || 'Unable to load grievance details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
    if (user?.role === 'officer' || user?.role === 'admin') {
      api
        .get('/public/departments-basic')
        .then((res) => setDepartments(res.data.departments || []))
        .catch(() => {});
    }
    if (user?.role === 'admin') {
      api
        .get('/admin/officers')
        .then((res) => setOfficers(res.data.officers || []))
        .catch(() => {});
    }
  }, [fetchDetail, user?.role]);

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setError('');
    setActionMsg('');
    try {
      await fn();
      if (successMsg) setActionMsg(successMsg);
      await fetchDetail();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading grievance audit trail & prediction..." />;
  if (error && !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172B4D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <ErrorBanner message={error} onRetry={fetchDetail} />
      </div>
    );
  }

  const g = detail.grievance;
  const prediction = g.latestPrediction || detail.predictions?.[0];
  const escalations = detail.escalations || [];
  const feedback = detail.feedback;
  const nextStatuses = ALLOWED_TRANSITIONS[g.status] || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#172B4D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to List
        </button>
        <div className="flex items-center gap-2">
          <StatusBadge status={g.status} slaBreached={g.slaBreached} />
          <RiskBadge category={g.riskCategory} score={g.riskScore} />
        </div>
      </div>

      <ErrorBanner message={error} />
      {actionMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {actionMsg}
        </div>
      )}

      {/* Header Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-sm font-bold px-2.5 py-1 rounded bg-[#172B4D] text-white">
                {g.ticketId}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F8F7F2] border border-slate-200 text-slate-700">
                {g.category}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800">
                Severity: {g.severity}
              </span>
            </div>
            <h2 className="text-xl font-bold text-[#172B4D] mt-3">{g.title || g.category}</h2>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{g.description}</p>
          </div>

          <div className="bg-[#F8F7F2] rounded-xl border border-slate-200 p-4 min-w-[240px] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">SLA Status</span>
              <SLACountdown
                slaDeadline={g.slaDeadline}
                status={g.status}
                slaBreached={g.slaBreached}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">SLA Target</span>
              <span className="font-semibold text-[#172B4D]">{g.slaDurationHours} hours</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Deadline</span>
              <span className="font-mono text-slate-700">{formatDateTimeIN(g.slaDeadline)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Created</span>
              <span className="font-mono text-slate-700">{formatDateTimeIN(g.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-400 uppercase font-semibold block">Location &amp; Ward</span>
            <span className="inline-flex items-center gap-1 text-sm font-medium text-[#172B4D] mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-[#168C91]" />
              {g.location}, {g.ward}
            </span>
          </div>
          <div>
            <span className="text-slate-400 uppercase font-semibold block">Assigned Department</span>
            <span className="text-sm font-medium text-[#172B4D] mt-0.5 block">
              {g.department?.name || 'Pending Routing'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 uppercase font-semibold block">Assigned Officer</span>
            <span className="text-sm font-medium text-[#172B4D] mt-0.5 block">
              {g.assignedOfficer
                ? `${g.assignedOfficer.name} (${g.assignedOfficer.designation || 'Officer'})`
                : 'Awaiting Officer Assignment'}
            </span>
          </div>
        </div>

        {(g.imageUrl || g.resolutionImageUrl) && (
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            {g.imageUrl && (
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase mb-1.5">
                  Citizen Evidence Photo
                </div>
                <img
                  src={resolveMediaUrl(g.imageUrl)}
                  alt="Complaint evidence"
                  className="h-44 w-full object-cover rounded-xl border border-slate-200"
                />
              </div>
            )}
            {g.resolutionImageUrl && (
              <div>
                <div className="text-xs font-semibold text-[#16845B] uppercase mb-1.5">
                  Officer Resolution Evidence
                </div>
                <img
                  src={resolveMediaUrl(g.resolutionImageUrl)}
                  alt="Resolution evidence"
                  className="h-44 w-full object-cover rounded-xl border border-emerald-200"
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Column: Prediction Explanation + Role Actions */}
        <div className="lg:col-span-7 space-y-6">
          {/* Predictive SLA Intelligence Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-[#168C91]" />
                <h3 className="text-base font-bold text-[#172B4D]">
                  Predictive SLA Risk Intelligence
                </h3>
              </div>
              <RiskBadge category={g.riskCategory} score={g.riskScore} />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed bg-[#F8F7F2] p-3.5 rounded-xl border border-slate-200">
              {prediction?.explanation || g.riskSummary?.explanation}
            </p>

            <div className="text-xs bg-[#E6F4F5] text-[#172B4D] p-3 rounded-lg border border-[#168C91]/25">
              <strong>Recommended Intervention:</strong>{' '}
              {prediction?.recommendedIntervention || g.riskSummary?.recommendedIntervention}
            </div>

            {prediction?.contributingFactors?.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Contributing Heuristic Factors
                </div>
                {prediction.contributingFactors.map((f) => (
                  <div key={f.factor} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172B4D]">
                        {f.label} <span className="text-slate-400">({f.weight}% weight)</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-700">
                        Raw {f.rawScore}/100 · +{f.weightedContribution} pts
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          f.rawScore >= 75
                            ? 'bg-red-500'
                            : f.rawScore >= 50
                            ? 'bg-[#F28C28]'
                            : f.rawScore >= 30
                            ? 'bg-amber-400'
                            : 'bg-[#16845B]'
                        }`}
                        style={{ width: `${Math.min(100, f.rawScore)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">{f.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ROLE-SPECIFIC ACTION PANELS */}
          {user?.role === 'citizen' && ['Resolved', 'Rejected'].includes(g.status) && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              {g.status === 'Resolved' && (
                <div>
                  <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2">
                    <Star className="w-4 h-4 text-[#F28C28]" />
                    Resolution Feedback
                  </h3>
                  {feedback ? (
                    <div className="mt-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm space-y-1">
                      <div className="font-bold text-[#16845B]">
                        Submitted Rating: {feedback.rating}/5 (
                        {feedback.resolvedSatisfactorily ? 'Satisfied' : 'Unsatisfied'})
                      </div>
                      {feedback.comment && <p className="text-slate-700">{feedback.comment}</p>}
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        runAction(
                          () => api.post(`/grievances/${g._id}/feedback`, feedbackForm),
                          'Feedback submitted! Thank you.'
                        );
                      }}
                      className="mt-3 space-y-3"
                    >
                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Overall Rating (1–5)
                          </label>
                          <select
                            value={feedbackForm.rating}
                            onChange={(e) =>
                              setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} Stars
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Timeliness (1–5)
                          </label>
                          <select
                            value={feedbackForm.timelinessRating}
                            onChange={(e) =>
                              setFeedbackForm({
                                ...feedbackForm,
                                timelinessRating: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Satisfied?
                          </label>
                          <select
                            value={String(feedbackForm.resolvedSatisfactorily)}
                            onChange={(e) =>
                              setFeedbackForm({
                                ...feedbackForm,
                                resolvedSatisfactorily: e.target.value === 'true',
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                          >
                            <option value="true">Yes, Resolved</option>
                            <option value="false">No, Unsatisfactory</option>
                          </select>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={feedbackForm.comment}
                        onChange={(e) =>
                          setFeedbackForm({ ...feedbackForm, comment: e.target.value })
                        }
                        placeholder="Share feedback on work quality or officer communication..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-lg bg-[#16845B] hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Submit Feedback
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-[#172B4D] flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#F28C28]" />
                  Issue Not Properly Resolved? Reopen Complaint
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () => api.post(`/grievances/${g._id}/reopen`, { reason: reopenReason }),
                      'Complaint reopened and sent back to department.'
                    ).then(() => setReopenReason(''));
                  }}
                  className="mt-2.5 flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Explain why the issue persists..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-xs font-semibold shrink-0"
                  >
                    Reopen Ticket
                  </button>
                </form>
              </div>
            </div>
          )}

          {user?.role === 'officer' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#172B4D]">Officer Action Desk</h3>
                {!g.acceptedByOfficer && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => api.post(`/officer/grievances/${g._id}/accept`),
                        'Assignment accepted.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16845B] text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Accept Assignment
                  </button>
                )}
              </div>

              {nextStatuses.length > 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData();
                    fd.append('status', statusForm.status);
                    fd.append('remarks', statusForm.remarks);
                    if (resolutionFile) fd.append('resolutionImage', resolutionFile);
                    runAction(
                      () =>
                        api.patch(`/officer/grievances/${g._id}/status`, fd, {
                          headers: { 'Content-Type': 'multipart/form-data' },
                        }),
                      `Status updated to ${statusForm.status}.`
                    ).then(() => setResolutionFile(null));
                  }}
                  className="space-y-3"
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                        Update Status
                      </label>
                      <select
                        value={statusForm.status}
                        onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value={g.status}>Add Remark Only ({g.status})</option>
                        {nextStatuses.map((st) => (
                          <option key={st} value={st}>
                            Transition → {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                        Resolution Evidence Photo (Optional)
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => setResolutionFile(e.target.files?.[0] || null)}
                        className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={statusForm.remarks}
                    onChange={(e) => setStatusForm({ ...statusForm, remarks: e.target.value })}
                    placeholder="Field inspection findings, crew action, or resolution notes..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Update Grievance
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase text-slate-600 mb-2">
                  Request Reassignment (With Justification)
                </h4>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () => api.post(`/officer/grievances/${g._id}/reassignment-request`, reassignReq),
                      'Reassignment request submitted to Administrator.'
                    ).then(() => setReassignReq({ reason: '', suggestedDepartment: '' }));
                  }}
                  className="space-y-2.5"
                >
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <select
                      value={reassignReq.suggestedDepartment}
                      onChange={(e) =>
                        setReassignReq({ ...reassignReq, suggestedDepartment: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="">Suggest target department (optional)</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      minLength={8}
                      value={reassignReq.reason}
                      onChange={(e) => setReassignReq({ ...reassignReq, reason: e.target.value })}
                      placeholder="Justification (min 8 chars)..."
                      className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                  >
                    Submit Reassignment Request
                  </button>
                </form>
              </div>
            </div>
          )}

          {user?.role === 'admin' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#172B4D]">Administrator Controls</h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => api.post(`/admin/predictions/${g._id}/recalculate`),
                      'Predictive risk recalculated.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F4F5] text-[#168C91] text-xs font-semibold hover:bg-teal-100"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Recalculate Risk
                </button>
              </div>

              {g.reassignmentRequest?.status === 'Pending' && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Pending Reassignment Request:</strong> {g.reassignmentRequest.reason}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => api.patch(`/admin/grievances/${g._id}/assign`, adminAssign),
                    'Grievance assigned/reassigned.'
                  );
                }}
                className="space-y-3"
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Department
                    </label>
                    <select
                      value={adminAssign.departmentId}
                      onChange={(e) =>
                        setAdminAssign({ ...adminAssign, departmentId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Assign Officer
                    </label>
                    <select
                      value={adminAssign.officerId}
                      onChange={(e) =>
                        setAdminAssign({ ...adminAssign, officerId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Select officer</option>
                      {officers
                        .filter(
                          (o) =>
                            !adminAssign.departmentId ||
                            String(o.department?._id || o.department) === adminAssign.departmentId
                        )
                        .map((o) => (
                          <option key={o._id} value={o._id}>
                            {o.name} ({o.workload?.activeCount || 0} active)
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={adminAssign.remarks}
                  onChange={(e) => setAdminAssign({ ...adminAssign, remarks: e.target.value })}
                  placeholder="Assignment directive / note..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#172B4D] hover:bg-[#243B61] text-white text-xs font-semibold"
                >
                  Save Assignment
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        api.post('/admin/escalations', {
                          grievanceId: g._id,
                          reason: manualEscReason,
                        }),
                      'Manual administrative escalation created.'
                    ).then(() => setManualEscReason(''));
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={manualEscReason}
                    onChange={(e) => setManualEscReason(e.target.value)}
                    placeholder="Flag urgent manual escalation reason..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0"
                  >
                    Escalate Manually
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Audit Trail & Escalations */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-[#F28C28]" />
              Progress &amp; Audit Timeline
            </h3>
            <ol className="relative border-l-2 border-slate-200 ml-2 space-y-5">
              {(g.history || []).map((item, idx) => (
                <li key={idx} className="ml-5 relative">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#172B4D] border-2 border-white absolute -left-[27px] top-1" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#172B4D]">{item.action}</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatDateTimeIN(item.timestamp)}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#168C91] mt-0.5">
                    Status: {item.status} · By {item.performedByName} ({item.performedByRole})
                  </div>
                  {item.remarks && <p className="text-xs text-slate-600 mt-1">{item.remarks}</p>}
                </li>
              ))}
            </ol>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-[#172B4D] flex items-center gap-2 mb-3">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Escalation History ({escalations.length})
            </h3>
            {escalations.length === 0 ? (
              <p className="text-xs text-slate-500">No escalation triggers recorded for this ticket.</p>
            ) : (
              <div className="space-y-3">
                {escalations.map((esc) => (
                  <div
                    key={esc._id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                      esc.isActive
                        ? 'bg-red-50/60 border-red-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#172B4D]">{esc.level}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          esc.isActive
                            ? 'bg-red-600 text-white'
                            : 'bg-emerald-100 text-[#16845B]'
                        }`}
                      >
                        {esc.status}
                      </span>
                    </div>
                    <div className="text-slate-600">{esc.reason}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Rule: {esc.triggerRule} · {formatDateTimeIN(esc.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

