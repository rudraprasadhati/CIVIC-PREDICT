// Indian Date (DD/MM/YYYY), IST Timezone, and Indian Numbering Formatters

const IST_TIMEZONE = 'Asia/Kolkata';

export function formatDateIN(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTimeIN(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart} IST`;
}

export function formatNumberIN(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('en-IN').format(num);
}

export function formatCurrencyINR(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function getSlaCountdown(slaDeadline, status, slaBreached) {
  if (status === 'Resolved') {
    return {
      text: slaBreached ? 'Resolved (Past SLA)' : 'Resolved Within SLA',
      isBreached: Boolean(slaBreached),
      isUrgent: false,
    };
  }
  if (status === 'Rejected') {
    return { text: 'Closed (Rejected)', isBreached: false, isUrgent: false };
  }
  if (!slaDeadline) {
    return { text: '—', isBreached: false, isUrgent: false };
  }

  const diffMs = new Date(slaDeadline).getTime() - Date.now();
  const absHours = Math.floor(Math.abs(diffMs) / 3600000);
  const absMins = Math.floor((Math.abs(diffMs) % 3600000) / 60000);

  if (diffMs <= 0) {
    const days = Math.floor(absHours / 24);
    const remHours = absHours % 24;
    const label = days > 0 ? `${days}d ${remHours}h overdue` : `${absHours}h ${absMins}m overdue`;
    return { text: label, isBreached: true, isUrgent: true };
  }

  const days = Math.floor(absHours / 24);
  const remHours = absHours % 24;
  const label =
    days > 0 ? `${days}d ${remHours}h left` : `${absHours}h ${absMins}m left`;
  return {
    text: label,
    isBreached: false,
    isUrgent: diffMs <= 6 * 3600 * 1000,
  };
}

export const RISK_STYLES = {
  Low: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    dot: 'bg-[#16845B]',
    hex: '#16845B',
  },
  Medium: {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    hex: '#D97706',
  },
  High: {
    bg: 'bg-orange-50',
    text: 'text-orange-800',
    border: 'border-orange-200',
    dot: 'bg-[#F28C28]',
    hex: '#F28C28',
  },
  Critical: {
    bg: 'bg-red-50',
    text: 'text-red-800',
    border: 'border-red-200',
    dot: 'bg-red-600',
    hex: '#DC2626',
  },
};

export const STATUS_STYLES = {
  Open: 'bg-slate-100 text-slate-800 border-slate-300',
  Assigned: 'bg-sky-50 text-sky-800 border-sky-200',
  'In Progress': 'bg-teal-50 text-[#168C91] border-teal-200',
  'On Hold': 'bg-amber-50 text-amber-800 border-amber-200',
  Escalated: 'bg-red-50 text-red-800 border-red-200',
  Resolved: 'bg-emerald-50 text-[#16845B] border-emerald-200',
  Reopened: 'bg-orange-50 text-orange-800 border-orange-200',
  Rejected: 'bg-gray-100 text-gray-600 border-gray-300',
};

