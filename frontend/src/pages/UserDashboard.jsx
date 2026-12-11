import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import FeedbackBanner from '../components/FeedbackBanner';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import {
  downloadDocumentBlob,
  formatFileSize,
  getApiErrorMessage,
} from '../utils/fileHelpers';

export default function UserDashboard() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyDocId, setBusyDocId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const fetchDocuments = useCallback(async () => {
    try {
      const response = await api.get('/documents');
      setDocuments(response.data.documents || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to load documents.'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  async function handleRequestAccess(doc) {
    setBusyDocId(doc._id);
    setFeedback({ type: '', message: '' });

    try {
      const response = await api.post('/requests', { documentId: doc._id });
      setFeedback({
        type: 'success',
        message: response.data.message || `Access requested for "${doc.title}".`,
      });
      await fetchDocuments();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: await getApiErrorMessage(err, 'Failed to submit access request.'),
      });
    } finally {
      setBusyDocId(null);
    }
  }

  async function handleDownload(doc) {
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

  function renderActionButton(doc) {
    const isBusy = busyDocId === doc._id;

    switch (doc.accessStatus) {
      case 'NONE':
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleRequestAccess(doc)}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isBusy ? 'Requesting...' : 'Request Access'}
          </button>
        );
      case 'PENDING':
        return (
          <button
            type="button"
            disabled
            className="px-3.5 py-1.5 rounded-lg bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
          >
            Pending Approval
          </button>
        );
      case 'REJECTED':
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleRequestAccess(doc)}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isBusy ? 'Submitting...' : 'Re-request Access'}
          </button>
        );
      case 'APPROVED':
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleDownload(doc)}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isBusy ? 'Downloading...' : 'Download'}
          </button>
        );
      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Available Documents</h2>
            <p className="text-sm text-slate-600">
              Request access from an administrator to download restricted documents.
            </p>
          </div>
        </div>

        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback({ type: '', message: '' })}
        />

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading documents...
          </div>
        ) : documents.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No documents have been uploaded yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Document</th>
                    <th className="px-5 py-3.5">File Details</th>
                    <th className="px-5 py-3.5">Uploaded By</th>
                    <th className="px-5 py-3.5">Access Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {documents.map((doc) => (
                    <tr key={doc._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 align-top max-w-xs">
                        <div className="font-semibold text-slate-900">{doc.title}</div>
                        {doc.description && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {doc.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top text-slate-700">
                        <div className="font-medium break-all">{doc.fileName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatFileSize(doc.fileSize)}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top text-slate-700">
                        <div>{doc.uploadedBy?.name || 'Admin'}</div>
                        {doc.uploadedBy?.email && (
                          <div className="text-xs text-slate-500">{doc.uploadedBy.email}</div>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <StatusBadge status={doc.accessStatus} />
                      </td>
                      <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                        {renderActionButton(doc)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
