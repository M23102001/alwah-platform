import type { BookItem, CertificateItem } from '../types';
import { apiRequest } from './api';

export const mediaApi = {
  listCertificates: () => apiRequest<{ certificates: CertificateItem[] }>('/api/media/certificates'),
  uploadCertificate: (formData: FormData) =>
    apiRequest<{ id: number; image_r2_key: string }>('/api/media/certificates', {
      method: 'POST',
      body: formData,
    }),
  deleteCertificate: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/media/certificates/${id}`, { method: 'DELETE' }),

  listBooks: (category?: string) => {
    const qs = category && category !== 'الكل' ? `?category=${encodeURIComponent(category)}` : '';
    return apiRequest<{ books: BookItem[] }>(`/api/media/books${qs}`);
  },
  uploadBook: (formData: FormData) =>
    apiRequest<{ id: number; pdf_r2_key: string; external_url?: string | null }>('/api/media/books', {
      method: 'POST',
      body: formData,
    }),
  addExternalBook: (payload: { title: string; category: string; external_url: string }) =>
    apiRequest<{ id: number; pdf_r2_key: string; external_url?: string | null }>('/api/media/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBook: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/media/books/${id}`, { method: 'DELETE' }),
};
