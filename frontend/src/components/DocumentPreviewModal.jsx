import { useEffect, useState } from 'react';
import {
  fetchDocumentPreviewBlob,
  formatFileSize,
  getApiErrorMessage,
  getFileExtension,
} from '../utils/fileHelpers';
import { CloseIcon, DocumentIcon, DownloadIcon, FileTypeBadge } from './Icons';

export default function DocumentPreviewModal({ doc, onClose, onDownload }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewKind, setPreviewKind] = useState(null); // 'image' | 'pdf' | 'text' | 'unsupported'
  const [blobUrl, setBlobUrl] = useState('');
  const [textContent, setTextContent] = useState('');

  useEffect(() => {
    if (!doc) return undefined;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, onClose]);

  useEffect(() => {
    if (!doc) return undefined;

    let active = true;
    let createdUrl = '';
    const ext = getFileExtension(doc.fileName);

    const isImage = ['png', 'jpg', 'jpeg'].includes(ext);
    const isPdf = ext === 'pdf';
    const isText = ['txt', 'csv'].includes(ext);

    async function loadPreview() {
      if (!isImage && !isPdf && !isText) {
        if (active) {
          setPreviewKind('unsupported');
          setLoading(false);
          setError('');
        }
        return;
      }

      setLoading(true);
      setError('');
      setPreviewKind(null);
      setTextContent('');

      try {
        const blob = await fetchDocumentPreviewBlob(doc._id, doc.mimeType);
        if (!active) return;

        if (isText) {
          const text = await blob.text();
          if (active) {
            setTextContent(text);
            setPreviewKind('text');
          }
        } else {
          createdUrl = window.URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
          setPreviewKind(isPdf ? 'pdf' : 'image');
        }
      } catch (err) {
        if (active) {
          setError(
            await getApiErrorMessage(err, 'Unable to load document preview.')
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPreview();

    return () => {
      active = false;
      if (createdUrl) {
        window.URL.revokeObjectURL(createdUrl);
      }
      setBlobUrl('');
    };
  }, [doc]);

  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-modal-title"
        className="animate-modal-in w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeBadge fileName={doc.fileName} />
            <div className="min-w-0">
              <h3
                id="preview-modal-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                {doc.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {doc.fileName} • {formatFileSize(doc.fileSize)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(doc)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              aria-label="Close preview"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview viewport */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-950/70 min-h-[320px] flex items-center justify-center">
          {loading ? (
            <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
              <span className="h-5 w-5 rounded-full border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent animate-spin" />
              Loading secure preview...
            </div>
          ) : error ? (
            <div className="text-center space-y-2 max-w-sm">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You can try downloading the file directly if you have permission.
              </p>
            </div>
          ) : previewKind === 'image' && blobUrl ? (
            <img
              src={blobUrl}
              alt={doc.title}
              className="max-h-[68dvh] max-w-full rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm object-contain"
            />
          ) : previewKind === 'pdf' && blobUrl ? (
            <iframe
              title={`Preview of ${doc.title}`}
              src={blobUrl}
              className="w-full h-[68dvh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
            />
          ) : previewKind === 'text' ? (
            <pre className="w-full max-h-[68dvh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-mono whitespace-pre-wrap break-words self-start">
              {textContent || '(Empty text file)'}
            </pre>
          ) : (
            <div className="text-center space-y-3 max-w-sm py-8">
              <div className="h-12 w-12 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <DocumentIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Inline preview is unavailable for this file type
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Browser preview supports PDF, PNG, JPG/JPEG, TXT, and CSV files.
                  Download the file to open it locally.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDownload(doc)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                <DownloadIcon className="w-4 h-4" />
                Download {doc.fileName}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
