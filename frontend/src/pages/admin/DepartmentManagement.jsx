import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, Edit3, CheckCircle2 } from 'lucide-react';
import api from '../../api/client';
import { LoadingState, ErrorBanner } from '../../components/StateViews';

const INITIAL_FORM = {
  name: '',
  code: '',
  description: '',
  categories: [],
  contactEmail: '',
  contactPhone: '',
  historicalAvgResolutionHours: 40,
  historicalBreachRate: 15,
  activeWorkloadCapacity: 25,
};

export default function DepartmentManagement() {
  const [departments, setDepartments] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [deptRes, metaRes] = await Promise.all([
        api.get('/admin/departments'),
        api.get('/public/metadata'),
      ]);
      setDepartments(deptRes.data.departments || []);
      setAllCategories(metaRes.data.categories || []);
    } catch (err) {
      setError(err.message || 'Failed to load departments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const openCreate = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setShowForm(true);
    setMsg('');
  };

  const openEdit = (dept) => {
    setEditingId(dept._id);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      categories: dept.categories || [],
      contactEmail: dept.contactEmail || '',
      contactPhone: dept.contactPhone || '',
      historicalAvgResolutionHours: dept.historicalAvgResolutionHours || 40,
      historicalBreachRate: dept.historicalBreachRate || 15,
      activeWorkloadCapacity: dept.activeWorkloadCapacity || 25,
    });
    setShowForm(true);
    setMsg('');
  };

  const toggleCategory = (cat) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (editingId) {
        await api.patch(`/admin/departments/${editingId}`, form);
        setMsg(`Updated department ${form.name}.`);
      } else {
        await api.post('/admin/departments', form);
        setMsg(`Created department ${form.name}.`);
      }
      setShowForm(false);
      await loadDepartments();
    } catch (err) {
      setError(err.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#172B4D]" />
            Department Management
          </h2>
          <p className="text-sm text-slate-500">
            Configure municipal engineering wings, category routing, capacities, and historical
            baselines.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" />
          Add Department
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadDepartments} />
      {msg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold text-[#172B4D]">
            {editingId ? 'Edit Municipal Department' : 'Create New Department'}
          </h3>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              placeholder="Department Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
            />
            <input
              type="text"
              required
              placeholder="Code (e.g. ENG-RD)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
            />
          </div>
          <input
            type="text"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 font-semibold mb-1">
                Active Capacity (tickets)
              </label>
              <input
                type="number"
                min={1}
                value={form.activeWorkloadCapacity}
                onChange={(e) =>
                  setForm({ ...form, activeWorkloadCapacity: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">
                Hist. Avg Resolution (hrs)
              </label>
              <input
                type="number"
                min={1}
                value={form.historicalAvgResolutionHours}
                onChange={(e) =>
                  setForm({ ...form, historicalAvgResolutionHours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">
                Hist. Breach Rate (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.historicalBreachRate}
                onChange={(e) =>
                  setForm({ ...form, historicalBreachRate: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-600 mb-1.5">
              Handled Grievance Categories:
            </div>
            <div className="flex flex-wrap gap-2">
              {allCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCategory(c)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                    form.categories.includes(c)
                      ? 'bg-[#172B4D] text-white border-[#172B4D]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#172B4D] text-white text-xs font-semibold"
            >
              {editingId ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {departments.map((d) => (
            <div
              key={d._id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#172B4D] text-white">
                    {d.code}
                  </span>
                  <h3 className="text-base font-bold text-[#172B4D] mt-1.5">{d.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(d)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
              <p className="text-xs text-slate-600">{d.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {(d.categories || []).map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded bg-[#E6F4F5] text-[#168C91] text-[11px] font-semibold"
                  >
                    {c}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">Officers</span>
                  <span className="font-mono font-bold text-[#172B4D]">{d.officerCount}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Active / Cap</span>
                  <span className="font-mono font-bold text-[#172B4D]">
                    {d.activeTickets} / {d.activeWorkloadCapacity}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hist. Breach</span>
                  <span className="font-mono font-bold text-[#F28C28]">
                    {d.historicalBreachRate}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

