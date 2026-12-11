import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import FeedbackBanner from '../components/FeedbackBanner';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import {
  downloadDocumentBlob,
  formatFileSize,
  getApiErrorMessage,
} from '../utils/fileHelpers';

const REQUEST_FILTERS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('requests');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Access Requests state
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [busyRequestId, setBusyRequestId] = useState(null);

  // Documents state
  const [documents, setDocuments] = useState([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [busyDocId, setBusyDocId] = useState(null);

  // Upload form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const fetchRequests = useCallback(async (filter = statusFilter) => {
    setLoadingRequests(true);
    try {
      const query = filter !== 'ALL' ? `?status=${filter}` : '';
      const response = await api.get(`/requests${query}`);
      setRequests(response.data.requests || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to load access requests.'),
      });
    } finally {
      setLoadingRequests(false);
    }
  }, [statusFilter]);

  const fetchDocuments = useCallback(async () => {
    setLoadingDocuments(true);
    try {
      const response = await api.get('/documents');
      setDocuments(response.data.documents || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to load documents.'),
      });
    } finally {
      setLoadingDocuments(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests(statusFilter);
  }, [fetchRequests, statusFilter]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  async function handleUpdateRequestStatus(requestId, status) {
    setBusyRequestId(requestId);
    setFeedback({ type: '', message: '' });

    try {
      const response = await api.patch(`/requests/${requestId}`, { status });
      setFeedback({
        type: 'success',
        message: response.data.message || `Request ${status.toLowerCase()}.`,
      });
      await Promise.all([fetchRequests(statusFilter), fetchDocuments()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to update request status.'),
      });
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleUploadDocument(e) {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Document title is required.' });
      return;
    }
    if (!file) {
      setFeedback({ type: 'error', message: 'Please select a file to upload.' });
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('file', file);

    setUploading(true);
    try {
      const response = await api.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFeedback({
        type: 'success',
        message: response.data.message || 'Document uploaded successfully.',
      });
      setTitle('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await fetchDocuments();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Document upload failed.'),
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleAdminDownload(doc) {
    setBusyDocId(doc._id);
    setFeedback({ type: '', message: '' });

    try {
      await downloadDocumentBlob(doc._id, doc.fileName);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to download document.'),
      });
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleDeleteDocument(doc) {
    const confirmed = window.confirm(
      `Delete "${doc.title}"? This will also remove all related user access requests.`
    );
    if (!confirmed) return;

    setBusyDocId(doc._id);
    setFeedback({ type: '', message: '' });

    try {
      const response = await api.delete(`/documents/${doc._id}`);
      setFeedback({
        type: 'success',
        message: response.data.message || 'Document deleted.',
      });
      await Promise.all([fetchDocuments(), fetchRequests(statusFilter)]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to delete document.'),
      });
    } finally {
      setBusyDocId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Admin Console</h2>
            <p className="text-sm text-slate-600">
              Review user access requests and manage uploaded documents.
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-200/70 p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Access Requests
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'documents'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manage Documents
            </button>
          </div>
        </div>

        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback({ type: '', message: '' })}
        />

        {activeTab === 'requests' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {REQUEST_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setStatusFilter(filter)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    statusFilter === filter
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            {loadingRequests ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Loading access requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                No access requests found for this filter.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3.5">User</th>
                        <th className="px-5 py-3.5">Document</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Requested Date</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {requests.map((reqItem) => {
                        const isBusy = busyRequestId === reqItem._id;
                        return (
                          <tr key={reqItem._id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4 align-top">
                              <div className="font-semibold text-slate-900">
                                {reqItem.user?.name || 'Unknown User'}
                              </div>
                              <div className="text-xs text-slate-500">
                                {reqItem.user?.email || '—'}
                              </div>
                            </td>
                            <td className="px-5 py-4 align-top">
                              <div className="font-medium text-slate-900">
                                {reqItem.document?.title || 'Deleted Document'}
                              </div>
                              {reqItem.document?.fileName && (
                                <div className="text-xs text-slate-500">
                                  {reqItem.document.fileName}
                                </div>
                              )}
                            </td>
                            <td className="px-5 py-4 align-top">
                              <StatusBadge status={reqItem.status} />
                            </td>
                            <td className="px-5 py-4 align-top text-slate-600 whitespace-nowrap">
                              {new Date(reqItem.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-4 align-top text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                disabled={isBusy || reqItem.status === 'APPROVED'}
                                onClick={() =>
                                  handleUpdateRequestStatus(reqItem._id, 'APPROVED')
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || reqItem.status === 'REJECTED'}
                                onClick={() =>
                                  handleUpdateRequestStatus(reqItem._id, 'REJECTED')
                                }
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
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
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload Document Form */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 h-fit">
              <h3 className="text-base font-bold text-slate-900 mb-1">Upload Document</h3>
              <p className="text-xs text-slate-500 mb-4">
                Max file size: 5 MB (PDF, TXT, DOC, DOCX, PNG, JPG, CSV, XLSX)
              </p>

              <form onSubmit={handleUploadDocument} className="space-y-4">
                <div>
                  <label
                    htmlFor="doc-title"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Title
                  </label>
                  <input
                    id="doc-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Employee Handbook"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-description"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Description
                  </label>
                  <textarea
                    id="doc-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional summary of this document"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-file"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    File (max 5 MB)
                  </label>
                  <input
                    id="doc-file"
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg,.csv,.xlsx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {uploading ? 'Uploading...' : 'Upload Document'}
                </button>
              </form>
            </div>

            {/* Uploaded Documents List */}
            <div className="lg:col-span-2">
              {loadingDocuments ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Loading documents...
                </div>
              ) : documents.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No documents uploaded yet. Use the form on the left to add one.
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        <tr>
                          <th className="px-5 py-3.5">Document</th>
                          <th className="px-5 py-3.5">Size</th>
                          <th className="px-5 py-3.5">Uploaded</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {documents.map((doc) => {
                          const isBusy = busyDocId === doc._id;
                          return (
                            <tr key={doc._id} className="hover:bg-slate-50/70">
                              <td className="px-5 py-4 align-top max-w-xs">
                                <div className="font-semibold text-slate-900">
                                  {doc.title}
                                </div>
                                <div className="text-xs text-slate-500 break-all">
                                  {doc.fileName}
                                </div>
                                {doc.description && (
                                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                    {doc.description}
                                  </p>
                                )}
                              </td>
                              <td className="px-5 py-4 align-top text-slate-600 whitespace-nowrap">
                                {formatFileSize(doc.fileSize)}
                              </td>
                              <td className="px-5 py-4 align-top text-slate-600 whitespace-nowrap">
                                {new Date(doc.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-5 py-4 align-top text-right whitespace-nowrap space-x-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleAdminDownload(doc)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                                >
                                  Download
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteDocument(doc)}
                                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
