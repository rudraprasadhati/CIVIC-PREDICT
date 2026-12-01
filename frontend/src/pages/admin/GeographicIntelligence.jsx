import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapPin, Flame } from 'lucide-react';
import api from '../../api/client';
import RiskBadge from '../../components/RiskBadge';
import StatusBadge from '../../components/StatusBadge';
import { RISK_STYLES } from '../../utils/formatters';
import { LoadingState, ErrorBanner, DisclaimerBanner } from '../../components/StateViews';

export default function GeographicIntelligence() {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  const [meta, setMeta] = useState({ departments: [], categories: [], statuses: [] });
  const [filters, setFilters] = useState({
    department: '',
    category: '',
    status: '',
    riskCategory: '',
  });
  const [geoData, setGeoData] = useState({ markers: [], wardHotspots: [] });
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/metadata')
      .then((res) => setMeta(res.data))
      .catch(() => {});
  }, []);

  const loadGeo = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.department) params.set('department', filters.department);
      if (filters.category) params.set('category', filters.category);
      if (filters.status) params.set('status', filters.status);
      if (filters.riskCategory) params.set('riskCategory', filters.riskCategory);
      const { data } = await api.get(`/admin/geographic?${params.toString()}`);
      setGeoData(data);
    } catch (err) {
      setError(err.message || 'Failed to load geographic data.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadGeo();
  }, [loadGeo]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.2961, 85.8245],
      zoom: 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Update markers whenever geoData changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    (geoData.markers || []).forEach((m) => {
      if (!m.coordinates?.lat || !m.coordinates?.lng) return;
      const color = RISK_STYLES[m.riskCategory]?.hex || '#16845B';

      const marker = L.circleMarker([m.coordinates.lat, m.coordinates.lng], {
        radius: m.riskCategory === 'Critical' ? 9 : m.riskCategory === 'High' ? 8 : 6.5,
        fillColor: color,
        color: '#172B4D',
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.85,
      });

      marker.bindPopup(
        `<div style="font-family: Inter, sans-serif; min-width: 190px;">
          <div style="font-weight: 700; color: #172B4D;">${m.ticketId}</div>
          <div style="font-size: 12px; margin-top: 2px;">${m.category}</div>
          <div style="font-size: 11px; color: #475569;">${m.location}, ${m.ward}</div>
          <div style="font-size: 11px; margin-top: 4px;">
            <strong>Status:</strong> ${m.status} | <strong>Risk:</strong> ${m.riskCategory} (${m.riskScore})
          </div>
        </div>`
      );

      marker.on('click', () => {
        setSelectedMarker(m);
      });

      marker.addTo(layer);
    });
  }, [geoData.markers]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D] flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[#168C91]" />
          Bhubaneswar Geographic Intelligence &amp; Hotspots
        </h2>
        <p className="text-sm text-slate-500">
          Spatial distribution of civic grievances color-coded by predictive SLA breach risk.
        </p>
      </div>

      <DisclaimerBanner compact />

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={filters.department}
          onChange={(e) => setFilters({ ...filters, department: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Departments</option>
          {meta.departments?.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Categories</option>
          {meta.categories?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Statuses</option>
          {meta.statuses?.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value="Breached">SLA Breached</option>
        </select>

        <select
          value={filters.riskCategory}
          onChange={(e) => setFilters({ ...filters, riskCategory: e.target.value })}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
        >
          <option value="">All Risk Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={loadGeo} />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-3 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <span className="font-semibold text-[#172B4D]">
              Showing {geoData.markers?.length || 0} mapped complaints
            </span>
            <div className="flex items-center gap-3">
              {[
                ['Low', '#16845B'],
                ['Medium', '#D97706'],
                ['High', '#F28C28'],
                ['Critical', '#DC2626'],
              ].map(([label, hex]) => (
                <span key={label} className="inline-flex items-center gap-1 font-medium text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hex }} />
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div
            ref={mapContainerRef}
            className="w-full h-[460px] rounded-lg border border-slate-200 overflow-hidden"
          />
          {loading && <LoadingState label="Updating map markers..." />}
        </div>

        {/* Selected Marker + Ward Hotspots */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-sm font-bold text-[#172B4D] mb-2">Selected Grievance Detail</h3>
            {selectedMarker ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#172B4D]">
                    {selectedMarker.ticketId}
                  </span>
                  <RiskBadge
                    category={selectedMarker.riskCategory}
                    score={selectedMarker.riskScore}
                  />
                </div>
                <div className="font-semibold text-slate-800">{selectedMarker.title}</div>
                <div className="text-slate-600">
                  {selectedMarker.category} · {selectedMarker.location}
                </div>
                <div className="text-slate-500">{selectedMarker.ward}</div>
                <StatusBadge
                  status={selectedMarker.status}
                  slaBreached={selectedMarker.slaBreached}
                />
                <div className="pt-2">
                  <Link
                    to={`/grievances/${selectedMarker._id}`}
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#172B4D] text-white text-xs font-semibold hover:bg-[#243B61]"
                  >
                    Open Full Ticket →
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Click any colored marker on the Bhubaneswar map to inspect grievance and SLA
                details.
              </p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-sm font-bold text-[#172B4D] flex items-center gap-1.5 mb-3">
              <Flame className="w-4 h-4 text-[#F28C28]" />
              Ward-Level Complaint Density
            </h3>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
              {(geoData.wardHotspots || []).map((w) => (
                <div key={w.ward} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#172B4D]">{w.ward}</div>
                    <div className="text-[11px] text-slate-500">
                      Active: {w.active} · High/Crit: {w.criticalOrHigh} · Breached: {w.breached}
                    </div>
                  </div>
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#F8F7F2] border border-slate-200">
                    {w.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

