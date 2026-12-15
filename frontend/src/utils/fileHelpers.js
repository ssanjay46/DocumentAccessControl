import api from '../api/axios';

/**
 * Extracts the lowercase file extension from a file name.
 */
export function getFileExtension(fileName = '') {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

/**
 * Maps a file name to a clean category label for filtering.
 */
export function getDocumentCategory(fileName = '') {
  const ext = getFileExtension(fileName);
  if (ext === 'pdf') return 'PDF';
  if (ext === 'doc' || ext === 'docx') return 'Docs';
  if (ext === 'csv' || ext === 'xlsx') return 'Sheets';
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') return 'Images';
  if (ext === 'txt') return 'Text';
  return 'Other';
}

/**
 * Formats a byte count into a human-readable B / KB / MB string.
 */
export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Extracts a readable error message from an Axios error (including Blob error responses).
 */
export async function getApiErrorMessage(error, fallback = 'Something went wrong') {
  const data = error?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) {
        return parsed.message;
      }
    } catch {
      return fallback;
    }
  }

  return data?.message || error?.message || fallback;
}

/**
 * Fetches an authorized document as a typed Blob for inline preview.
 */
export async function fetchDocumentPreviewBlob(documentId, mimeType) {
  const response = await api.get(`/documents/${documentId}/download`, {
    responseType: 'blob',
  });
  return new Blob([response.data], {
    type: mimeType || response.headers['content-type'] || 'application/octet-stream',
  });
}

/**
 * Downloads a protected document via Axios with JWT Authorization header and triggers browser save.
 */
export async function downloadDocumentBlob(documentId, fallbackFileName = 'document') {
  const response = await api.get(`/documents/${documentId}/download`, {
    responseType: 'blob',
  });

  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackFileName;

  const blobUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
