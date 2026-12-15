const STATUS_CONFIG = {
  NONE: {
    label: 'Not Requested',
    dot: 'bg-slate-400 dark:bg-slate-400',
    classes:
      'bg-slate-100 text-slate-700 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40',
  },
  PENDING: {
    label: 'Pending',
    dot: 'bg-amber-500 dark:bg-amber-400',
    classes:
      'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30',
  },
  APPROVED: {
    label: 'Approved',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    classes:
      'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30',
  },
  REJECTED: {
    label: 'Rejected',
    dot: 'bg-rose-500 dark:bg-rose-400',
    classes:
      'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30',
  },
};

export default function StatusBadge({ status = 'NONE' }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.NONE;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${config.classes}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
