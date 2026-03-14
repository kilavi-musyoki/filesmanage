import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Download, Eye, FileText, Image, FileSpreadsheet, Archive } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';

interface FileItem {
  file_id: string;
  name: string;
  size_bytes: number;
  upload_date: string;
  mime_type: string;
  folder_id: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileIcon(mimeType: string) {
  if (mimeType.includes('pdf')) return <FileText size={18} color="var(--color-danger-500)" />;
  if (mimeType.includes('image')) return <Image size={18} color="var(--color-primary-500)" />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel'))
    return <FileSpreadsheet size={18} color="var(--color-success-500)" />;
  if (mimeType.includes('zip')) return <Archive size={18} color="var(--color-warning-500)" />;
  return <FileText size={18} color="var(--color-gray-400)" />;
}

export default function UserDashboard() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['files', page, search],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: 50 };
      if (search) {
        const { data } = await api.get('/files/search', { params: { ...params, q: search } });
        return data;
      }
      const { data } = await api.get('/files', { params });
      return data;
    },
  });

  const handleDownload = async (fileId: string) => {
    try {
      const { data } = await api.get(`/files/${fileId}/download-url`);
      window.open(data.download_url, '_blank');
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const handlePreview = async (fileId: string) => {
    try {
      const { data } = await api.get(`/files/${fileId}/preview-url`);
      window.open(data.preview_url, '_blank');
    } catch (error) {
      console.error('Preview failed:', error);
    }
  };

  const files: FileItem[] = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Files</h1>
          <p className="page-subtitle">
            {pagination?.total || 0} files accessible to you
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ marginBottom: 'var(--space-4)', position: 'relative' }}>
        <Search size={18} style={{
          position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
          color: 'var(--text-tertiary)',
        }} />
        <input
          type="text"
          className="input"
          placeholder="Search files by name…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ paddingLeft: '40px' }}
        />
      </div>

      {/* File Table */}
      <div className="card">
        {isLoading ? (
          <div className="card-body">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 8}%` }} />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="empty-state">
            <FileText size={48} className="empty-state-icon" />
            <h3 className="empty-state-title">
              {search ? 'No files match your search' : 'No files accessible'}
            </h3>
            <p className="empty-state-text">
              {search
                ? 'Try different keywords.'
                : "You don't have access to any files yet. Contact your administrator."}
            </p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th>Type</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={file.file_id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      {getFileIcon(file.mime_type)}
                      <span style={{ fontWeight: 500 }}>{file.name}</span>
                    </div>
                  </td>
                  <td>{formatBytes(file.size_bytes)}</td>
                  <td>{new Date(file.upload_date).toLocaleDateString()}</td>
                  <td>
                    <span className="badge badge-gray">
                      {file.mime_type.split('/').pop()?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-1)' }}>
                      {(file.mime_type.includes('pdf') || file.mime_type.includes('image')) && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => handlePreview(file.file_id)}
                          title="Preview"
                        >
                          <Eye size={16} />
                        </button>
                      )}
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDownload(file.file_id)}
                        title="Download"
                      >
                        <Download size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {pagination && pagination.total > pagination.per_page && (
          <div style={{
            display: 'flex', justifyContent: 'center', gap: 'var(--space-2)',
            padding: 'var(--space-4)', borderTop: '1px solid var(--border-default)',
          }}>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', alignSelf: 'center' }}>
              Page {page} of {Math.ceil(pagination.total / pagination.per_page)}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page >= Math.ceil(pagination.total / pagination.per_page)}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
