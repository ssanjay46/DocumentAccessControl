import api from '../api/axios';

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
