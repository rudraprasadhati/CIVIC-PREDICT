import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, UploadCloud, AlertTriangle, MapPin } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner } from '../../components/StateViews';

export default function SubmitComplaint() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [meta, setMeta] = useState({ categories: [], severities: [], wards: [] });
  const [form, setForm] = useState({
    title: '',
    category: 'Roads and potholes',
    severity: 'Medium',
    ward: user?.ward || 'Ward 12 - Saheed Nagar',
    location: '',
    description: '',
    lat: '',
    lng: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/metadata')
      .then((res) => {
        setMeta(res.data);
        if (res.data.wards?.length) {
          const match = res.data.wards.find((w) => w.ward === (user?.ward || 'Ward 12 - Saheed Nagar'));
          if (match) {
            setForm((f) => ({ ...f, lat: String(match.lat), lng: String(match.lng) }));
          }
        }
      })
      .catch(() => {});
  }, [user?.ward]);

  // Check potential duplicates when category + ward + location are entered
  useEffect(() => {
    if (!form.category || !form.ward || form.location.trim().length < 3) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .post('/grievances/check-duplicates', {
          category: form.category,
          ward: form.ward,
          location: form.location,
          title: form.title,
          description: form.description,
          lat: form.lat,
          lng: form.lng,
        })
        .then((res) => setDuplicates(res.data.possibleDuplicates || []))
        .catch(() => {});
    }, 450);
    return () => clearTimeout(timer);
  }, [form.category, form.ward, form.location, form.title, form.description, form.lat, form.lng]);

  const handleWardChange = (wardName) => {
    const found = meta.wards?.find((w) => w.ward === wardName);
    setForm((prev) => ({
      ...prev,
      ward: wardName,
      lat: found ? String(found.lat) : prev.lat,
      lng: found ? String(found.lng) : prev.lng,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.');
      return;
    }
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('severity', form.severity);
      fd.append('ward', form.ward);
      fd.append('location', form.location);
      fd.append('description', form.description);
      if (form.lat) fd.append('lat', form.lat);
      if (form.lng) fd.append('lng', form.lng);
      if (imageFile) fd.append('image', imageFile);

      const { data } = await api.post('/grievances', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      navigate(`/grievances/${data.grievance._id}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to submit grievance.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">Submit Civic Grievance</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Your complaint will be auto-routed to the responsible municipal wing with an SLA deadline
          and heuristic breach risk assessment.
        </p>
      </div>

      <ErrorBanner message={error} />

      {duplicates.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            Similar Recent Complaints Detected Nearby ({duplicates.length})
          </div>
          <p className="text-xs text-amber-800">
            Submitting will automatically link this as a repeat indicator and raise escalation
            priority if recurring in this ward:
          </p>
          <ul className="space-y-1 text-xs">
            {duplicates.map((d) => (
              <li key={d.ticketId} className="font-mono">
                • <strong>{d.ticketId}</strong> — {d.location} ({d.status}, {d.similarityScore}%
                match)
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
            Complaint Subject / Title
          </label>
          <input
            type="text"
            maxLength={150}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Brief summary (e.g. Overflowing drain near Rupali Square)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#F28C28]/40 focus:border-[#F28C28]"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
              Category *
            </label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {(meta.categories?.length
                ? meta.categories
                : [
                    'Roads and potholes',
                    'Drainage and sewage',
                    'Sanitation and waste management',
                    'Water supply',
                    'Street lighting',
                    'Public infrastructure',
                    'Other civic issues',
                  ]
              ).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
              Severity Level *
            </label>
            <select
              required
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {(meta.severities?.length ? meta.severities : ['Low', 'Medium', 'High', 'Critical']).map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
              Bhubaneswar Ward *
            </label>
            <select
              required
              value={form.ward}
              onChange={(e) => handleWardChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {meta.wards?.map((w) => (
                <option key={w.ward} value={w.ward}>
                  {w.ward} ({w.zone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
              Exact Street / Landmark *
            </label>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Near Bhawani Mall Main Gate"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 bg-[#F8F7F2] p-3.5 rounded-xl border border-slate-200">
          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 uppercase mb-1">
              <MapPin className="w-3.5 h-3.5 text-[#168C91]" />
              Latitude (Optional / Ward Auto-filled)
            </label>
            <input
              type="number"
              step="any"
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Longitude (Optional / Ward Auto-filled)
            </label>
            <input
              type="number"
              step="any"
              value={form.lng}
              onChange={(e) => setForm({ ...form, lng: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
            Detailed Description * (min 10 characters)
          </label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe the civic issue, impact on commuters/residents, and duration..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
            Supporting Photo Evidence (JPEG, PNG, WebP · Max 5 MB)
          </label>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-5 cursor-pointer hover:border-[#F28C28] bg-[#F8F7F2]/60 transition-colors">
            <UploadCloud className="w-6 h-6 text-slate-400 mb-1.5" />
            <span className="text-xs font-medium text-slate-600">
              {imageFile ? imageFile.name : 'Click to upload complaint photo'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Preview"
              className="mt-3 h-36 w-auto rounded-lg border border-slate-200 object-cover"
            />
          )}
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F28C28] hover:bg-[#DE7A1A] disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting & Scoring...' : 'Submit Grievance'}
          </button>
        </div>
      </form>
    </div>
  );
}

