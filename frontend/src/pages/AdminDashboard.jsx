import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/axios';
import AnimatedNumber from '../components/AnimatedNumber';
import ConfirmModal from '../components/ConfirmModal';
import DashboardLayout from '../components/DashboardLayout';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import DropdownMenu from '../components/DropdownMenu';
import FeedbackBanner from '../components/FeedbackBanner';
import {
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  DocumentIcon,
  DownloadIcon,
  EyeIcon,
  FileTypeBadge,
  GridViewIcon,
  InboxIcon,
  ListViewIcon,
  RefreshIcon,
  SearchIcon,
  SortIcon,
  TrashIcon,
  UploadIcon,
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

const REQUEST_FILTERS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'txt',
  'doc',
  'docx',
  'png',
  'jpg',
  'jpeg',
  'csv',
  'xlsx',
]);

const REQUEST_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'user', label: 'Requester (A–Z)' },
  { value: 'document', label: 'Document (A–Z)' },
];

const DOC_CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Types' },
  { value: 'PDF', label: 'PDF' },
  { value: 'Docs', label: 'Word Docs' },
  { value: 'Sheets', label: 'Spreadsheets' },
  { value: 'Images', label: 'Images' },
  { value: 'Text', label: 'Text' },
];

const DOC_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: 'size', label: 'Largest Size' },
];

export default function AdminDashboard() {
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('requests');
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Access Requests state
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [requestSearch, setRequestSearch] = useState('');
  const [requestSort, setRequestSort] = useState('newest');
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [busyRequestId, setBusyRequestId] = useState(null);
  const [pendingDecision, setPendingDecision] = useState(null); // { request, status }

  // Documents state
  const [documents, setDocuments] = useState([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [docSearch, setDocSearch] = useState('');
  const [docCategory, setDocCategory] = useState('ALL');
  const [docSort, setDocSort] = useState('newest');
  const [docViewMode, setDocViewMode] = useState('table');
  const [busyDocId, setBusyDocId] = useState(null);
  const [docToDelete, setDocToDelete] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  // Upload form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const loadRequests = useCallback(async () => {
    const response = await api.get('/requests');
    return response.data.requests || [];
  }, []);

  const loadDocuments = useCallback(async () => {
    const response = await api.get('/documents');
    return response.data.documents || [];
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [reqs, docs] = await Promise.all([loadRequests(), loadDocuments()]);
        if (active) {
          setRequests(reqs);
          setDocuments(docs);
          setLoadError('');
        }
      } catch (err) {
        if (active) {
          setLoadError(
            await getApiErrorMessage(err, 'Failed to load admin console data.')
          );
        }
      } finally {
        if (active) {
          setLoadingRequests(false);
          setLoadingDocuments(false);
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [loadRequests, loadDocuments]);

  async function refreshAll(showToast = false) {
    setRefreshing(true);
    setLoadError('');
    try {
      const [reqs, docs] = await Promise.all([loadRequests(), loadDocuments()]);
      setRequests(reqs);
      setDocuments(docs);
      if (showToast) {
        toast.info('Dashboard data refreshed.');
      }
    } catch (err) {
      const msg = await getApiErrorMessage(err, 'Failed to refresh dashboard data.');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setRefreshing(false);
    }
  }

  async function confirmRequestDecision() {
    if (!pendingDecision) return;
    const { request, status } = pendingDecision;

    setBusyRequestId(request._id);
    try {
      const response = await api.patch(`/requests/${request._id}`, { status });
      toast.success(
        response.data.message || `Access request ${status.toLowerCase()}.`
      );
      setPendingDecision(null);
      const [reqs, docs] = await Promise.all([loadRequests(), loadDocuments()]);
      setRequests(reqs);
      setDocuments(docs);
    } catch (err) {
      toast.error(await getApiErrorMessage(err, 'Failed to update request status.'));
    } finally {
      setBusyRequestId(null);
    }
  }

  function validateAndSetFile(selected) {
    setUploadError('');
    if (!selected) {
      setFile(null);
      return;
    }

    const ext = getFileExtension(selected.name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setUploadError(
        'Unsupported file type. Allowed: PDF, TXT, DOC, DOCX, PNG, JPG/JPEG, CSV, XLSX.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFile(null);
      return;
    }

    if (selected.size === 0) {
      setUploadError('Selected file is empty (0 bytes).');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFile(null);
      return;
    }

    if (selected.size > MAX_FILE_SIZE) {
      setUploadError('File size exceeds the 5 MB maximum limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFile(null);
      return;
    }

    setFile(selected);
  }

  function handleFileInputChange(e) {
    validateAndSetFile(e.target.files?.[0] || null);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0] || null;
    validateAndSetFile(droppedFile);
  }

  async function handleUploadDocument(e) {
    e.preventDefault();
    setUploadError('');

    if (!title.trim()) {
      setUploadError('Document title is required.');
      return;
    }
    if (!file) {
      setUploadError('Please select or drop a file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('file', file);

    setUploading(true);
    setUploadProgress(0);
    try {
      const response = await api.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setUploadProgress(pct);
          }
        },
      });
      toast.success(response.data.message || 'Document uploaded successfully.');
      setTitle('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      const docs = await loadDocuments();
      setDocuments(docs);
    } catch (err) {
      const msg = await getApiErrorMessage(err, 'Document upload failed.');
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  async function handleAdminDownload(doc) {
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

  async function confirmDeleteDocument() {
    if (!docToDelete) return;

    setBusyDocId(docToDelete._id);
    try {
      const response = await api.delete(`/documents/${docToDelete._id}`);
      toast.success(response.data.message || 'Document deleted.');
      setDocToDelete(null);
      const [docs, reqs] = await Promise.all([loadDocuments(), loadRequests()]);
      setDocuments(docs);
      setRequests(reqs);
    } catch (err) {
      toast.error(await getApiErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setBusyDocId(null);
    }
  }

  const requestStats = useMemo(() => {
    return requests.reduce(
      (acc, reqItem) => {
        if (reqItem.status === 'PENDING') acc.PENDING += 1;
        else if (reqItem.status === 'APPROVED') acc.APPROVED += 1;
        else if (reqItem.status === 'REJECTED') acc.REJECTED += 1;
        return acc;
      },
      { ALL: requests.length, PENDING: 0, APPROVED: 0, REJECTED: 0 }
    );
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = requestSearch.trim().toLowerCase();
    const list = requests.filter((reqItem) => {
      if (statusFilter !== 'ALL' && reqItem.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (reqItem.user?.name || '').toLowerCase().includes(q) ||
        (reqItem.user?.email || '').toLowerCase().includes(q) ||
        (reqItem.document?.title || '').toLowerCase().includes(q) ||
        (reqItem.document?.fileName || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (requestSort === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (requestSort === 'user') {
        return (a.user?.name || '').localeCompare(b.user?.name || '');
      }
      if (requestSort === 'document') {
        return (a.document?.title || '').localeCompare(b.document?.title || '');
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [requests, statusFilter, requestSearch, requestSort]);

  const filteredDocuments = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (
        docCategory !== 'ALL' &&
        getDocumentCategory(doc.fileName) !== docCategory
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
      if (docSort === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (docSort === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (docSort === 'size') {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [documents, docSearch, docCategory, docSort]);

  const navItems = [
    {
      id: 'requests',
      label: 'Access Requests',
      icon: <InboxIcon className="w-4 h-4" />,
      badge: requestStats.PENDING,
      badgeTone: 'amber',
      active: activeTab === 'requests',
      onClick: () => setActiveTab('requests'),
    },
    {
      id: 'documents',
      label: 'Manage Documents',
      icon: <DocumentIcon className="w-4 h-4" />,
      badge: documents.length,
      active: activeTab === 'documents',
      onClick: () => setActiveTab('documents'),
    },
  ];

  const isLoading = loadingRequests || loadingDocuments;

  return (
    <DashboardLayout
      title="Admin Console"
      subtitle="Govern access permissions, review requests, and manage document assets."
      navItems={navItems}
      headerActions={
        <Tooltip text="Refresh requests & documents">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => refreshAll(true)}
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
        {isLoading ? (
          <StatCardsSkeleton count={3} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                activeTab === 'documents'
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
                <AnimatedNumber value={documents.length} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click to manage library
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('requests');
                setStatusFilter('PENDING');
              }}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                activeTab === 'requests' && statusFilter === 'PENDING'
                  ? 'border-amber-400/70 dark:border-amber-500/60 ring-1 ring-amber-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pending Requests
                </span>
                <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ClockIcon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={requestStats.PENDING} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click to review pending
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('requests');
                setStatusFilter('APPROVED');
              }}
              className={`text-left bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                activeTab === 'requests' && statusFilter === 'APPROVED'
                  ? 'border-emerald-400/70 dark:border-emerald-500/60 ring-1 ring-emerald-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Approved Requests
                </span>
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircleIcon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedNumber value={requestStats.APPROVED} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Download access granted
              </p>
            </button>
          </div>
        )}

        {activeTab === 'requests' ? (
          <section key="tab-requests" className="animate-page-in space-y-4">
            {/* Requests Filter, Search & Sort Bar */}
            <div className="relative z-30 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {REQUEST_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setStatusFilter(filter)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      statusFilter === filter
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{filter}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                        statusFilter === filter
                          ? 'bg-white/20 text-white'
                          : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                      }`}
                    >
                      {requestStats[filter]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 xl:max-w-lg justify-end">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label="Search access requests"
                    value={requestSearch}
                    onChange={(e) => setRequestSearch(e.target.value)}
                    placeholder="Search user, email, or document..."
                    className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors"
                  />
                </div>
                <DropdownMenu
                  label="Sort"
                  icon={<SortIcon className="w-3.5 h-3.5" />}
                  options={REQUEST_SORT_OPTIONS}
                  value={requestSort}
                  onChange={setRequestSort}
                />
              </div>
            </div>

            <div className="relative z-10">
            {loadingRequests ? (
              <TableSkeleton rows={4} />
            ) : filteredRequests.length === 0 ? (
              <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3 shadow-2xs">
                <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mx-auto">
                  <InboxIcon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    No access requests found
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {requests.length === 0
                      ? 'User access requests will appear here as they are submitted.'
                      : 'No requests match your current filter or search query.'}
                  </p>
                </div>
                {(requestSearch || statusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setRequestSearch('');
                      setStatusFilter('ALL');
                    }}
                    className="inline-flex items-center px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile cards for requests */}
                <div className="space-y-3 md:hidden">
                  {filteredRequests.map((reqItem) => {
                    const isBusy = busyRequestId === reqItem._id;
                    return (
                      <article
                        key={reqItem._id}
                        className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                              {reqItem.user?.name || 'Unknown User'}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 break-all">
                              {reqItem.user?.email || '—'}
                            </div>
                          </div>
                          <StatusBadge status={reqItem.status} />
                        </div>

                        <div className="flex items-center gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                          <FileTypeBadge fileName={reqItem.document?.fileName || ''} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {reqItem.document?.title || 'Deleted Document'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Requested {new Date(reqItem.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy || reqItem.status === 'APPROVED'}
                            onClick={() =>
                              setPendingDecision({
                                request: reqItem,
                                status: 'APPROVED',
                              })
                            }
                            className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || reqItem.status === 'REJECTED'}
                            onClick={() =>
                              setPendingDecision({
                                request: reqItem,
                                status: 'REJECTED',
                              })
                            }
                            className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                          >
                            Reject
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop table for requests */}
                <div className="hidden md:block bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                      <thead className="bg-slate-50/90 dark:bg-slate-800/50 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <tr>
                          <th className="px-5 py-3.5">Requester</th>
                          <th className="px-5 py-3.5">Document</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Requested Date</th>
                          <th className="px-5 py-3.5 text-right">Decision</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredRequests.map((reqItem) => {
                          const isBusy = busyRequestId === reqItem._id;
                          return (
                            <tr
                              key={reqItem._id}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <td className="px-5 py-4 align-top">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {reqItem.user?.name || 'Unknown User'}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {reqItem.user?.email || '—'}
                                </div>
                              </td>
                              <td className="px-5 py-4 align-top">
                                <div className="flex items-start gap-2.5">
                                  <FileTypeBadge
                                    fileName={reqItem.document?.fileName || ''}
                                  />
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-900 dark:text-slate-100">
                                      {reqItem.document?.title || 'Deleted Document'}
                                    </div>
                                    {reqItem.document?.fileName && (
                                      <div className="text-xs text-slate-500 dark:text-slate-400 break-all">
                                        {reqItem.document.fileName}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 align-top whitespace-nowrap">
                                <StatusBadge status={reqItem.status} />
                              </td>
                              <td className="px-5 py-4 align-top text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                                {new Date(reqItem.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-5 py-4 align-top text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  disabled={isBusy || reqItem.status === 'APPROVED'}
                                  onClick={() =>
                                    setPendingDecision({
                                      request: reqItem,
                                      status: 'APPROVED',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-35 text-white text-xs font-semibold shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 transition-all cursor-pointer disabled:cursor-not-allowed"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || reqItem.status === 'REJECTED'}
                                  onClick={() =>
                                    setPendingDecision({
                                      request: reqItem,
                                      status: 'REJECTED',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 active:scale-[0.98] disabled:opacity-35 text-white text-xs font-semibold shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 transition-all cursor-pointer disabled:cursor-not-allowed"
                                >
                                  Reject
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
            </div>
          </section>
        ) : (
          <section
            key="tab-documents"
            className="animate-page-in grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Interactive Drag-and-Drop Upload Card */}
            <div className="lg:col-span-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-6 h-fit space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <UploadIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Upload Document
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Drag &amp; drop or browse (max 5 MB)
                  </p>
                </div>
              </div>

              <FeedbackBanner
                type="error"
                message={uploadError}
                onClose={() => setUploadError('')}
              />

              <form onSubmit={handleUploadDocument} className="space-y-4">
                <div>
                  <label
                    htmlFor="doc-title"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="doc-title"
                    type="text"
                    maxLength={200}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Q4 Compliance Policy"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-description"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="doc-description"
                    rows={3}
                    maxLength={1000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of document contents..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-file"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Document file <span className="text-rose-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`rounded-xl border-2 border-dashed transition-all p-4 text-center space-y-2 ${
                      isDragging
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 scale-[1.01]'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/50 hover:border-indigo-400 dark:hover:border-indigo-500'
                    }`}
                  >
                    <UploadIcon className="w-6 h-6 mx-auto text-indigo-500 dark:text-indigo-400" />
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <label
                        htmlFor="doc-file"
                        className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Click to choose
                      </label>{' '}
                      or drag and drop here
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      PDF, TXT, DOC, DOCX, PNG, JPG, CSV, XLSX
                    </p>
                    <input
                      id="doc-file"
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg,.csv,.xlsx"
                      onChange={handleFileInputChange}
                      className="sr-only"
                    />
                  </div>

                  {file && (
                    <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                      <span className="font-medium truncate flex-1">{file.name}</span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {formatFileSize(file.size)}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove selected file"
                        onClick={() => {
                          setFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <CloseIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {uploading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                      <span>Uploading to database...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {uploading && (
                    <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  )}
                  {uploading ? `Uploading (${uploadProgress}%)` : 'Upload Document'}
                </button>
              </form>
            </div>

            {/* Uploaded Documents Library */}
            <div className="lg:col-span-8 space-y-4">
              {documents.length > 0 && (
                <div className="relative z-30 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
                  <div className="relative flex-1">
                    <SearchIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      aria-label="Search uploaded documents"
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      placeholder="Filter documents by title, description, or filename..."
                      className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu
                      label="Type"
                      options={DOC_CATEGORY_OPTIONS}
                      value={docCategory}
                      onChange={setDocCategory}
                      align="left"
                    />
                    <DropdownMenu
                      label="Sort"
                      icon={<SortIcon className="w-3.5 h-3.5" />}
                      options={DOC_SORT_OPTIONS}
                      value={docSort}
                      onChange={setDocSort}
                    />
                    <div className="hidden md:inline-flex rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100/70 dark:bg-slate-800/70 p-0.5">
                      <Tooltip text="Table view">
                        <button
                          type="button"
                          aria-label="Table view"
                          onClick={() => setDocViewMode('table')}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            docViewMode === 'table'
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
                          onClick={() => setDocViewMode('grid')}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            docViewMode === 'grid'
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
              )}

              <div className="relative z-10">
              {loadingDocuments ? (
                <TableSkeleton rows={4} />
              ) : filteredDocuments.length === 0 ? (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3 shadow-2xs">
                  <div className="h-12 w-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mx-auto">
                    <DocumentIcon className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {documents.length === 0
                        ? 'No documents uploaded yet'
                        : 'No matching documents found'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {documents.length === 0
                        ? 'Upload your first document using the dropzone.'
                        : 'Try clearing or modifying your search or category filter.'}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Card Grid (always on mobile, or on desktop when docViewMode === 'grid') */}
                  <div
                    className={
                      docViewMode === 'grid'
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                        : 'space-y-3 md:hidden'
                    }
                  >
                    {filteredDocuments.map((doc) => {
                      const isBusy = busyDocId === doc._id;
                      const ext =
                        getFileExtension(doc.fileName).toUpperCase() || 'FILE';
                      return (
                        <article
                          key={doc._id}
                          className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-md hover:-translate-y-0.5 p-4 flex flex-col justify-between gap-3 transition-all duration-150"
                        >
                          <div className="flex items-start gap-3">
                            <FileTypeBadge fileName={doc.fileName} />
                            <div className="min-w-0 flex-1">
                              <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                                {doc.title}
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 break-all">
                                {doc.fileName}
                              </p>
                              {doc.description && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                                  {doc.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                            <span>{ext}</span>
                            <span className="tabular-nums">
                              {formatFileSize(doc.fileSize)}
                            </span>
                            <span>
                              {new Date(doc.createdAt).toLocaleDateString()}
                            </span>
                            <span>{doc.requestCount || 0} request(s)</span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                            >
                              <EyeIcon className="w-3.5 h-3.5" />
                              Preview
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdminDownload(doc)}
                              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                            >
                              <DownloadIcon className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setDocToDelete(doc)}
                              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  {docViewMode === 'table' && (
                    <div className="hidden md:block bg-white/85 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                          <thead className="bg-slate-50/90 dark:bg-slate-800/50 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            <tr>
                              <th className="px-5 py-3.5">Document</th>
                              <th className="px-5 py-3.5">Type &amp; Size</th>
                              <th className="px-5 py-3.5">Uploaded</th>
                              <th className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {filteredDocuments.map((doc) => {
                              const isBusy = busyDocId === doc._id;
                              const ext =
                                getFileExtension(doc.fileName).toUpperCase() ||
                                'FILE';
                              return (
                                <tr
                                  key={doc._id}
                                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                                >
                                  <td className="px-5 py-4 align-top max-w-xs">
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
                                  <td className="px-5 py-4 align-top whitespace-nowrap">
                                    <div className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                      {ext}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                                      {formatFileSize(doc.fileSize)}
                                    </div>
                                  </td>
                                  <td className="px-5 py-4 align-top text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                    <div className="tabular-nums">
                                      {new Date(doc.createdAt).toLocaleDateString()}
                                    </div>
                                    <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                                      {doc.requestCount || 0} request(s)
                                    </div>
                                  </td>
                                  <td className="px-5 py-4 align-top text-right whitespace-nowrap space-x-1.5">
                                    <Tooltip text="Preview file">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewDoc(doc)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
                                      >
                                        <EyeIcon className="w-3.5 h-3.5" />
                                        Preview
                                      </button>
                                    </Tooltip>
                                    <Tooltip text="Download binary">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleAdminDownload(doc)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <DownloadIcon className="w-3.5 h-3.5" />
                                        Download
                                      </button>
                                    </Tooltip>
                                    <Tooltip text="Delete document">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setDocToDelete(doc)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        <TrashIcon className="w-3.5 h-3.5" />
                                        Delete
                                      </button>
                                    </Tooltip>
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
          </section>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <ConfirmModal
        open={Boolean(docToDelete)}
        variant="danger"
        title="Delete Document"
        message={
          docToDelete
            ? `Are you sure you want to delete "${docToDelete.title}"? All user access requests for this document will also be removed.`
            : ''
        }
        confirmLabel="Delete Document"
        busyLabel="Deleting..."
        busy={Boolean(docToDelete && busyDocId === docToDelete._id)}
        onConfirm={confirmDeleteDocument}
        onCancel={() => setDocToDelete(null)}
      />

      {/* Approve / Reject confirmation dialog */}
      <ConfirmModal
        open={Boolean(pendingDecision)}
        variant={pendingDecision?.status === 'APPROVED' ? 'success' : 'danger'}
        title={
          pendingDecision?.status === 'APPROVED'
            ? 'Approve Access Request'
            : 'Reject Access Request'
        }
        message={
          pendingDecision
            ? `${
                pendingDecision.status === 'APPROVED' ? 'Grant' : 'Deny'
              } download permission for "${
                pendingDecision.request.document?.title || 'this document'
              }" to ${pendingDecision.request.user?.name || 'this user'} (${
                pendingDecision.request.user?.email || 'no email'
              })?`
            : ''
        }
        confirmLabel={
          pendingDecision?.status === 'APPROVED' ? 'Approve Access' : 'Reject Access'
        }
        busyLabel="Saving..."
        busy={Boolean(
          pendingDecision && busyRequestId === pendingDecision.request._id
        )}
        onConfirm={confirmRequestDecision}
        onCancel={() => setPendingDecision(null)}
      />

      {/* Admin inline preview modal */}
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleAdminDownload}
      />
    </DashboardLayout>
  );
}
