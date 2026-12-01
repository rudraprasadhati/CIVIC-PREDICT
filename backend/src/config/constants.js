const COMPLAINT_CATEGORIES = [
  'Roads and potholes',
  'Drainage and sewage',
  'Sanitation and waste management',
  'Water supply',
  'Street lighting',
  'Public infrastructure',
  'Other civic issues',
];

const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'];

const GRIEVANCE_STATUSES = [
  'Open',
  'Assigned',
  'In Progress',
  'On Hold',
  'Escalated',
  'Resolved',
  'Reopened',
  'Rejected',
];

const ALLOWED_STATUS_TRANSITIONS = {
  Open: ['Assigned', 'In Progress', 'Escalated', 'Rejected'],
  Assigned: ['In Progress', 'On Hold', 'Escalated', 'Resolved', 'Rejected'],
  'In Progress': ['On Hold', 'Escalated', 'Resolved', 'Rejected'],
  'On Hold': ['In Progress', 'Escalated', 'Resolved', 'Rejected'],
  Escalated: ['Assigned', 'In Progress', 'On Hold', 'Resolved', 'Rejected'],
  Resolved: ['Reopened'],
  Reopened: ['Assigned', 'In Progress', 'Escalated', 'Resolved'],
  Rejected: ['Reopened'],
};

const USER_ROLES = ['citizen', 'officer', 'admin'];

const RISK_CATEGORIES = ['Low', 'Medium', 'High', 'Critical'];

const BHUBANESWAR_WARDS = [
  { ward: 'Ward 01 - Chandrasekharpur', zone: 'North', lat: 20.3264, lng: 85.8189 },
  { ward: 'Ward 05 - Patia', zone: 'North', lat: 20.3533, lng: 85.8266 },
  { ward: 'Ward 08 - Jayadev Vihar', zone: 'North', lat: 20.2995, lng: 85.8245 },
  { ward: 'Ward 12 - Saheed Nagar', zone: 'Central', lat: 20.2896, lng: 85.8453 },
  { ward: 'Ward 15 - Nayapalli', zone: 'Central', lat: 20.2879, lng: 85.8065 },
  { ward: 'Ward 19 - Kharavela Nagar', zone: 'Central', lat: 20.2735, lng: 85.8404 },
  { ward: 'Ward 24 - Bapuji Nagar', zone: 'Central', lat: 20.2587, lng: 85.8387 },
  { ward: 'Ward 29 - Khandagiri', zone: 'South-West', lat: 20.2569, lng: 85.7792 },
  { ward: 'Ward 34 - Rasulgarh', zone: 'East', lat: 20.2921, lng: 85.8685 },
  { ward: 'Ward 41 - Old Town (Lingaraj)', zone: 'South', lat: 20.2382, lng: 85.8338 },
  { ward: 'Ward 47 - Laxmisagar', zone: 'East', lat: 20.2712, lng: 85.8562 },
  { ward: 'Ward 53 - Baramunda', zone: 'West', lat: 20.2768, lng: 85.7958 },
];

const DEFAULT_CATEGORY_SLA_HOURS = {
  'Roads and potholes': 72,
  'Drainage and sewage': 48,
  'Sanitation and waste management': 24,
  'Water supply': 24,
  'Street lighting': 36,
  'Public infrastructure': 96,
  'Other civic issues': 72,
};

const DEFAULT_PREDICTION_WEIGHTS = {
  remainingSlaWeight: 25,
  historicalCategoryWeight: 20,
  departmentWorkloadWeight: 20,
  historicalBreachRateWeight: 15,
  severityWeight: 10,
  repeatIndicatorWeight: 10,
};

const DEFAULT_ESCALATION_THRESHOLDS = {
  mediumRisk: 30,
  atRiskMonitoring: 50,
  supervisorEscalation: 75,
  urgentAdminIntervention: 90,
  repeatComplaintThreshold: 2,
};

module.exports = {
  COMPLAINT_CATEGORIES,
  SEVERITY_LEVELS,
  GRIEVANCE_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  USER_ROLES,
  RISK_CATEGORIES,
  BHUBANESWAR_WARDS,
  DEFAULT_CATEGORY_SLA_HOURS,
  DEFAULT_PREDICTION_WEIGHTS,
  DEFAULT_ESCALATION_THRESHOLDS,
};

