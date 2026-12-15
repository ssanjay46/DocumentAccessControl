export default function FeedbackBanner({ type = 'info', message, onClose }) {
  if (!message) return null;

  const styles = {
    success:
      'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-200',
    error:
      'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-200',
    info: 'bg-sky-50 border-sky-200 text-sky-800 dark:bg-sky-500/15 dark:border-sky-500/30 dark:text-sky-200',
  };

  return (
    <div
      role="alert"
      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
        styles[type] || styles.info
      }`}
    >
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold opacity-75 hover:opacity-100 cursor-pointer shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
