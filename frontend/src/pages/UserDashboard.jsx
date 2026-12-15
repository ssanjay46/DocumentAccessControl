import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import AnimatedNumber from '../components/AnimatedNumber';
import DashboardLayout from '../components/DashboardLayout';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import DropdownMenu from '../components/DropdownMenu';
import FeedbackBanner from '../components/FeedbackBanner';
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  DocumentIcon,
  DownloadIcon,
  EyeIcon,
  FileTypeBadge,
  GridViewIcon,
  ListViewIcon,
  LockIcon,
  RefreshIcon,
  SearchIcon,
  SortIcon,
} from '../components/Icons';
import { StatCardsSkeleton, TableSkeleton } from '../components/SkeletonLoader';
import StatusBadge from '../components/StatusBadge';
import Tooltip from '../components/Tooltip';
import { useToast } from '../context/ToastContext';
import {
  downloadDocumentBlob,
  formatFileSize,
  getApiErrorMessage,
  getDocumentCategory,
  getFileExtension,
} from '../utils/fileHelpers';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'NONE', label: 'Not Requested' },
  { id: 'REJECTED', label: 'Rejected' },
];

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Types' },
  { value: 'PDF', label: 'PDF' },
  { value: 'Docs', label: 'Word Docs' },
  { value: 'Sheets', label: 'Spreadsheets' },
  { value: 'Images', label: 'Images' },
  { value: 'Text', label: 'Text' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: 'size', label: 'Largest Size' },
];

export default function UserDashboard() {
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [previewDoc, setPreviewDoc] = useState(null);
  const [busyDocId, setBusyDocId] = useState(null);

  const loadDocuments = useCallback(async () => {
    const response = await api.get('/documents');
    return response.data.documents || [];
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const docs = await loadDocuments();
        if (active) {
          setDocuments(docs);
          setLoadError('');
        }
      } catch (err) {
        if (active) {
          setLoadError(await getApiErrorMessage(err, 'Failed to load documents.'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [loadDocuments]);

  async function handleRefresh() {
    setRefreshing(true);
    setLoadError('');
    try {
      const docs = await loadDocuments();
      setDocuments(docs);
      toast.info('Document library refreshed.');
    } catch (err) {
      const msg = await getApiErrorMessage(err, 'Failed to refresh documents.');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRequestAccess(doc) {
    setBusyDocId(doc._id);
    try {
      const response = await api.post('/requests', { documentId: doc._id });
      toast.success(
        response.data.message || `Access requested for "${doc.title}".`
      );
      const docs = await loadDocuments();
      setDocuments(docs);
    } catch (err) {
      toast.error(await getApiErrorMessage(err, 'Failed to submit access request.'));
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleDownload(doc) {
    setBusyDocId(doc._id);
    try {
      await downloadDocumentBlob(doc._id, doc.fileName);
      toast.success(`Downloaded "${doc.fileName}".`);
    } catch (err) {
      toast.error(await getApiErrorMessage(err, 'Failed to download document.'));
    } finally {
      setBusyDocId(null);
    }
  }

  function toggleExpanded(docId) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  }

  const counts = useMemo(() => {
    return documents.reduce(
      (acc, doc) => {
        if (doc.accessStatus === 'APPROVED') acc.approved += 1;
        else if (doc.accessStatus === 'PENDING') acc.pending += 1;
        else if (doc.accessStatus === 'REJECTED') acc.rejected += 1;
        else acc.none += 1;
        return acc;
      },
      { total: documents.length, approved: 0, pending: 0, rejected: 0, none: 0 }
    );
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (statusFilter !== 'ALL' && doc.accessStatus !== statusFilter) {
        return false;
      }
      if (
        categoryFilter !== 'ALL' &&
        getDocumentCategory(doc.fileName) !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        (doc.description || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'size') {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [documents, searchQuery, statusFilter, categoryFilter, sortBy]);

  const navItems = [
    {
      id: 'ALL',
      label: 'All Documents',
      icon: <DocumentIcon className="w-4 h-4" />,
      badge: counts.total,
      active: statusFilter === 'ALL',
      onClick: () => setStatusFilter('ALL'),
    },
    {
      id: 'APPROVED',
      label: 'Approved',
      icon: <CheckCircleIcon className="w-4 h-4" />,
      badge: counts.approved,
      active: statusFilter === 'APPROVED',
      onClick: () => setStatusFilter('APPROVED'),
    },
    {
      id: 'PENDING',
      label: 'Pending Review',
      icon: <ClockIcon className="w-4 h-4" />,
      badge: counts.pending,
      badgeTone: 'amber',
      active: statusFilter === 'PENDING',
      onClick: () => setStatusFilter('PENDING'),
    },
    {
      id: 'NONE',
      label: 'Not Requested',
      icon: <LockIcon className="w-4 h-4" />,
      badge: counts.none,
      active: statusFilter === 'NONE',
      onClick: () => setStatusFilter('NONE'),
    },
  ];

  function renderActionButtons(doc, fullWidth = false) {
    const isBusy = busyDocId === doc._id;
    const widthClass = fullWidth ? 'flex-1 justify-center' : '';

    switch (doc.accessStatus) {
      case 'NONE':
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleRequestAccess(doc)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60 text-white text-xs font-semibold shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all cursor-pointer disabled:cursor-not-allowed ${widthClass}`}
          >
            {isBusy && (
              <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
            )}
            {isBusy ? 'Requesting...' : 'Request Access'}
          </button>
        );
      case 'PENDING':
        return (
          <Tooltip text="Waiting for administrator review">
            <button
              type="button"
              disabled
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed ${widthClass}`}
            >
              <ClockIcon className="w-3.5 h-3.5" />
              Pending Approval
            </button>
          </Tooltip>
        );
      case 'REJECTED':
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleRequestAccess(doc)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 active:scale-[0.98] disabled:opacity-60 text-white text-xs font-semibold shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 transition-all cursor-pointer disabled:cursor-not-allowed ${widthClass}`}
          >
            {isBusy && (
              <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
            )}
            {isBusy ? 'Submitting...' : 'Re-request Access'}
          </button>
        );
      case 'APPROVED':
        return (
          <div className={`inline-flex items-center gap-2 ${fullWidth ? 'w-full' : ''}`}>
            <Tooltip text="Preview document">
              <button
                type="button"
                onClick={() => setPreviewDoc(doc)}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
              >
                <EyeIcon className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </Tooltip>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleDownload(doc)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 text-white text-xs font-semibold shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 transition-all cursor-pointer disabled:cursor-not-allowed ${widthClass}`}
            >
              {isBusy ? (
                <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <DownloadIcon className="w-3.5 h-3.5" />
              )}
              {isBusy ? 'Downloading...' : 'Download'}
            </button>
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <DashboardLayout
      title="Document Library"
      subtitle="Browse shared documents, preview approved files, and manage download requests."
      navItems={navItems}
      headerActions={
        <Tooltip text="Sync latest documents">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-slate-800/90 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-60 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshIcon className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>
        </Tooltip>
      }
    >
      <div className="space-y-6">
        <FeedbackBanner
          type="error"
          message={loadError}
          onClose={() => setLoadError('')}
        />

        {/* Interactive Clickable KPI Cards */}
        {loading ? (
          <StatCardsSkeleton count={3} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'border-indigo-400/70 dark:border-indigo-500/60 ring-1 ring-indigo-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Documents
                </span>
                <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <DocumentIcon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={counts.total} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click to view all files
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('APPROVED')}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                statusFilter === 'APPROVED'
                  ? 'border-emerald-400/70 dark:border-emerald-500/60 ring-1 ring-emerald-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Approved Access
                </span>
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircleIcon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={counts.approved} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Ready for preview &amp; download
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('PENDING')}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                statusFilter === 'PENDING'
                  ? 'border-amber-400/70 dark:border-amber-500/60 ring-1 ring-amber-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pending Approval
                </span>
                <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ClockIcon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={counts.pending} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Awaiting admin review
              </p>
            </button>
          </div>
        )}

        {/* Search, Filter, Sort & View Switcher Bar */}
        <div className="relative z-30 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <SearchIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search documents"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, description, or filename..."
                className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DropdownMenu
                label="Type"
                options={CATEGORY_OPTIONS}
                value={categoryFilter}
                onChange={setCategoryFilter}
                align="left"
              />
              <DropdownMenu
                label="Sort"
                icon={<SortIcon className="w-3.5 h-3.5" />}
                options={SORT_OPTIONS}
                value={sortBy}
                onChange={setSortBy}
              />

              {/* Table vs Card view toggle (desktop/tablet) */}
              <div className="hidden md:inline-flex rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100/70 dark:bg-slate-800/70 p-0.5">
                <Tooltip text="Table view">
                  <button
                    type="button"
                    aria-label="Table view"
                    onClick={() => setViewMode('table')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <ListViewIcon className="w-4 h-4" />
                  </button>
                </Tooltip>
                <Tooltip text="Card grid view">
                  <button
                    type="button"
                    aria-label="Card grid view"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <GridViewIcon className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  statusFilter === filter.id
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* Documents Content */}
        <div className="relative z-10">
        {loading ? (
          <TableSkeleton rows={4} />
        ) : filteredDocuments.length === 0 ? (
          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3 shadow-2xs">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mx-auto">
              <DocumentIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {documents.length === 0
                  ? 'No documents available yet'
                  : 'No matching documents found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {documents.length === 0
                  ? 'Check back later once an administrator uploads organizational documents.'
                  : 'Try adjusting your search keywords, type filter, or status filter.'}
              </p>
            </div>
            {(searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setCategoryFilter('ALL');
                }}
                className="inline-flex items-center px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Reset all filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Interactive Card Grid (always on mobile, or on desktop when viewMode === 'grid') */}
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                  : 'space-y-3 md:hidden'
              }
            >
              {filteredDocuments.map((doc) => {
                const ext = getFileExtension(doc.fileName).toUpperCase() || 'FILE';
                const isExpanded = expandedIds.has(doc._id);

                return (
                  <article
                    key={doc._id}
                    className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-slate-700 p-5 flex flex-col justify-between gap-4 transition-all duration-150"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <FileTypeBadge fileName={doc.fileName} />
                          <div className="min-w-0">
                            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 break-words">
                              {doc.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 break-all mt-0.5">
                              {doc.fileName}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={doc.accessStatus} />
                      </div>

                      {doc.description && (
                        <p
                          className={`text-xs text-slate-600 dark:text-slate-300 leading-relaxed ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {doc.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        <div className="flex items-center gap-3">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-[11px] text-slate-700 dark:text-slate-300">
                            {ext}
                          </span>
                          <span className="tabular-nums">
                            {formatFileSize(doc.fileSize)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleExpanded(doc._id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide details' : 'Details'}</span>
                          <ChevronDownIcon
                            className={`w-3 h-3 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-3 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                          <div>
                            <span className="text-slate-400">Uploaded by:</span>{' '}
                            {doc.uploadedBy?.name || 'Admin'}
                          </div>
                          <div>
                            <span className="text-slate-400">Published:</span>{' '}
                            {new Date(doc.createdAt).toLocaleString()}
                          </div>
                          <div>
                            <span className="text-slate-400">MIME Type:</span>{' '}
                            {doc.mimeType}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-1">{renderActionButtons(doc, true)}</div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Interactive Table */}
            {viewMode === 'table' && (
              <div className="hidden md:block bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    <thead className="bg-slate-50/90 dark:bg-slate-800/50 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3.5">Document</th>
                        <th className="px-5 py-3.5">Type &amp; Size</th>
                        <th className="px-5 py-3.5">Uploaded By</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredDocuments.map((doc) => {
                        const ext =
                          getFileExtension(doc.fileName).toUpperCase() || 'FILE';
                        return (
                          <tr
                            key={doc._id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="px-5 py-4 align-top max-w-sm">
                              <div className="flex items-start gap-3">
                                <FileTypeBadge fileName={doc.fileName} />
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                                    {doc.title}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 break-all mt-0.5">
                                    {doc.fileName}
                                  </div>
                                  {doc.description && (
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                                      {doc.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              <div className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                {ext}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                                {formatFileSize(doc.fileSize)}
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top text-slate-700 dark:text-slate-300">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {doc.uploadedBy?.name || 'Admin'}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                {new Date(doc.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top whitespace-nowrap">
                              <StatusBadge status={doc.accessStatus} />
                            </td>
                            <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                              {renderActionButtons(doc)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
        </div>
      </div>

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleDownload}
      />
    </DashboardLayout>
  );
}
