import { BrandLogoIcon, CheckCircleIcon, LockIcon } from './Icons';
import ThemeToggle from './ThemeToggle';

const HIGHLIGHTS = [
  'Role-based access control for standard users and administrators',
  'Admin approval workflow before protected document downloads',
  'Zero public file exposure — verified server-side on every request',
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-2 relative transition-colors">
      {/* Left enterprise branding panel (desktop) */}
      <aside className="hidden lg:flex flex-col justify-between bg-slate-900/90 dark:bg-slate-950/80 backdrop-blur-md border-r border-slate-800/80 text-white p-12 relative overflow-hidden z-10">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-sm">
            <BrandLogoIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight">DocVault</div>
            <div className="text-xs text-slate-400">
              Document Access Control System
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-xs font-medium text-indigo-200">
            <LockIcon className="w-3.5 h-3.5" />
            Protected Document Governance
          </div>

          <h2 className="text-3xl font-bold tracking-tight leading-tight text-white">
            Controlled access to sensitive organizational documents.
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed">
            Discover shared files, submit tracked access requests, and enforce
            explicit administrator approval before any download occurs.
          </p>

          <ul className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-200">
                <CheckCircleIcon className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          Enterprise Document Security Portal
        </div>
      </aside>

      {/* Right form panel */}
      <main className="relative z-10 flex flex-col justify-between px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-xs">
              <BrandLogoIcon className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              DocVault
            </span>
          </div>

          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center py-6">
          <div className="animate-page-in w-full max-w-md bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-lg p-6 sm:p-8 space-y-6 transition-colors">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {title}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 dark:text-slate-500">
          Secured with JWT authentication &amp; role-based access control
        </div>
      </main>
    </div>
  );
}
