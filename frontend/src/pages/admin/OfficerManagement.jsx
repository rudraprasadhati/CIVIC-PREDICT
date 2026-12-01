import React, { useEffect, useState, useCallback } from 'react';
import { Users, Plus, CheckCircle2 } from 'lucide-react';
import api from '../../api/client';
import { LoadingState, ErrorBanner } from '../../components/StateViews';

export default function OfficerManagement() {
  const [officers, setOfficers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: 'Password@123',
    phone: '',
    department: '',
    designation: 'Assistant Municipal Engineer',
    employeeId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [offRes, deptRes] = await Promise.all([
        api.get('/admin/officers'),
        api.get('/admin/departments'),
      ]);
      setOfficers(offRes.data.officers || []);
      const depts = deptRes.data.departments || [];
      setDepartments(depts);
      if (!form.department && depts.length) {
        setForm((f) => ({ ...f, department: depts[0]._id }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load officers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post('/admin/officers', form);
      setMsg(`Officer ${form.name} created.`);
      setShowCreate(false);
      setForm({
        name: '',
        email: '',
        password: 'Password@123',
        phone: '',
        department: departments[0]?._id || '',
        designation: 'Assistant Municipal Engineer',
        employeeId: '',
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (officer) => {
    try {
      await api.patch(`/admin/officers/${officer._id}`, { isActive: !officer.isActive });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#172B4D]" />
            Officer Management &amp; Workloads
          </h2>
          <p className="text-sm text-slate-500">
            Manage municipal field officers, department assignments, and active ticket loads.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Add Officer
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadData} />
      {msg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid sm:grid-cols-3 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Officer Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300"
          />
          <input
            type="email"
            required
            placeholder="Official Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Initial Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300"
          />
          <select
            required
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Designation"
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300"
          />
          <input
            type="text"
            placeholder="Employee ID (optional)"
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
          />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#172B4D] text-white font-semibold"
            >
              Create Officer
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F2] text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3">Officer</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Active Load</th>
                  <th className="px-4 py-3">Resolved</th>
                  <th className="px-4 py-3">Breached</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {officers.map((o) => (
                  <tr key={o._id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#172B4D]">{o.name}</div>
                      <div className="text-slate-500">
                        {o.designation} · <span className="font-mono">{o.employeeId}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{o.email}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {o.department?.name || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#F28C28]">
                      {o.workload?.activeCount || 0}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#16845B]">
                      {o.workload?.resolvedCount || 0}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-red-600">
                      {o.workload?.breachedCount || 0}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          o.isActive
                            ? 'bg-emerald-50 text-[#16845B]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {o.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleActive(o)}
                        className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 font-semibold"
                      >
                        {o.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

