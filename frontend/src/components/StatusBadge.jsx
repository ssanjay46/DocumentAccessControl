const STATUS_CONFIG = {
  NONE: {
    label: 'Not Requested',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  PENDING: {
    label: 'Pending',
    classes: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  APPROVED: {
    label: 'Approved',
    classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

export default function StatusBadge({ status = 'NONE' }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.NONE;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.classes}`}
    >
      {config.label}
    </span>
  );
}
