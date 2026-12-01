import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';

import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';

import CitizenDashboard from './pages/citizen/CitizenDashboard';
import SubmitComplaint from './pages/citizen/SubmitComplaint';

import OfficerDashboard from './pages/officer/OfficerDashboard';
import RiskMonitoring from './pages/officer/RiskMonitoring';
import OfficerEscalations from './pages/officer/OfficerEscalations';

import AdminCommandCenter from './pages/admin/AdminCommandCenter';
import PredictiveIntelligence from './pages/admin/PredictiveIntelligence';
import EscalationManagement from './pages/admin/EscalationManagement';
import DepartmentManagement from './pages/admin/DepartmentManagement';
import OfficerManagement from './pages/admin/OfficerManagement';
import SLAConfiguration from './pages/admin/SLAConfiguration';
import GeographicIntelligence from './pages/admin/GeographicIntelligence';
import AnalyticsReports from './pages/admin/AnalyticsReports';

import GrievanceListView from './pages/shared/GrievanceListView';
import GrievanceDetailPage from './pages/shared/GrievanceDetailPage';
import NotificationsPage from './pages/shared/NotificationsPage';
import ProfilePage from './pages/shared/ProfilePage';

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Citizen Routes */}
      <Route element={<ProtectedRoute allowedRoles={['citizen']} />}>
        <Route element={<AppShell />}>
          <Route path="/citizen" element={<CitizenDashboard />} />
          <Route path="/citizen/submit" element={<SubmitComplaint />} />
          <Route
            path="/citizen/complaints"
            element={
              <GrievanceListView
                title="My Complaints"
                subtitle="Search, filter, and track all municipal grievances you have submitted."
              />
            }
          />
        </Route>
      </Route>

      {/* Officer Routes */}
      <Route element={<ProtectedRoute allowedRoles={['officer']} />}>
        <Route element={<AppShell />}>
          <Route path="/officer" element={<OfficerDashboard />} />
          <Route
            path="/officer/complaints"
            element={
              <GrievanceListView
                title="Department Grievance Queue"
                subtitle="Manage grievances routed to your municipal wing and track SLA deadlines."
                defaultAssignedToMe={false}
              />
            }
          />
          <Route path="/officer/risk" element={<RiskMonitoring />} />
          <Route path="/officer/escalations" element={<OfficerEscalations />} />
        </Route>
      </Route>

      {/* Admin Routes */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<AppShell />}>
          <Route path="/admin" element={<AdminCommandCenter />} />
          <Route
            path="/admin/grievances"
            element={
              <GrievanceListView
                title="All Municipal Grievances"
                subtitle="Global grievance registry across all Bhubaneswar wards and departments."
                showDepartmentFilter
              />
            }
          />
          <Route path="/admin/predictions" element={<PredictiveIntelligence />} />
          <Route path="/admin/escalations" element={<EscalationManagement />} />
          <Route path="/admin/departments" element={<DepartmentManagement />} />
          <Route path="/admin/officers" element={<OfficerManagement />} />
          <Route path="/admin/sla" element={<SLAConfiguration />} />
          <Route path="/admin/map" element={<GeographicIntelligence />} />
          <Route path="/admin/reports" element={<AnalyticsReports />} />
        </Route>
      </Route>

      {/* Shared Authenticated Routes */}
      <Route element={<ProtectedRoute allowedRoles={['citizen', 'officer', 'admin']} />}>
        <Route element={<AppShell />}>
          <Route path="/grievances/:id" element={<GrievanceDetailPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

