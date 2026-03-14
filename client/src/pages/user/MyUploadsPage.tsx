import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, FileText, Image, FileSpreadsheet, Archive } from 'lucide-react';
import api from '../../api/client';

interface UploadedFile {
  file_id: string;
  name: string;
  size_bytes: number;
  mime_type: string;
  status: string;
  upload_date: string;
  delete_grace_expires_at: string | null;
  can_delete: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileIcon(mime: string) {
  if (mime.includes('pdf')) return <FileText size={18} color="var(--color-danger-500)" />;
  if (mime.includes('image')) return <Image size={18} color="var(--color-primary-500)" />;
  if (mime.includes('spreadsheet') || mime.includes('excel')) return <FileSpreadsheet size={18} color="var(--color-success-500)" />;
  if (mime.includes('zip')) return <Archive size={18} color="var(--color-warning-500)" />;
  return <FileText size={18} color="var(--color-gray-400)" />;
}

interface UploadState {
  name: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
}

export default function MyUploadsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [folderId, setFolderId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['my-uploads', page],
    queryFn: async () => {
      const { data } = await api.get('/files/my-uploads', { params: { page, per_page: 50 } });
      return data;
    },
  });

  const { data: foldersData } = useQuery({
    queryKey: ['folders'],
    queryFn: async () => {
      const { data } = await api.get('/folders');
      return data.data as { id: string; name: string }[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (fileId: string) => api.delete(`/files/my-uploads/${fileId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-uploads'] }),
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const file of files) {
      const state: UploadState = { name: file.name, progress: 0, status: 'uploading' };
      setUploads((prev) => [...prev, state]);
      try {
        const { data } = await api.post('/files/upload', {
          file_name: file.name,
          mime_type: file.type || 'application/octet-stream',
          size_bytes: file.size,
          folder_id: folderId || null,
        });
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', data.upload_url);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.round((ev.loaded / ev.total) * 100);
              setUploads((prev) => prev.map((u) => u.name === file.name ? { ...u, progress: pct } : u));
            }
          };
          xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed: ${xhr.status}`)));
          xhr.onerror = reject;
          xhr.send(file);
        });
        setUploads((prev) => prev.map((u) => u.name === file.name ? { ...u, progress: 100, status: 'done' } : u));
        qc.invalidateQueries({ queryKey: ['my-uploads'] });
      } catch {
        setUploads((prev) => prev.map((u) => u.name === file.name ? { ...u, status: 'error' } : u));
      }
    }
    e.target.value = '';
  };

  const files: UploadedFile[] = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Uploads</h1>
          <p className="page-subtitle">{pagination?.total || 0} files uploaded by you</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <select className="input" style={{ width: 'auto' }} value={folderId} onChange={(e) => setFolderId(e.target.value)}>
            <option value="">No folder</option>
            {foldersData?.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <button className="btn btn-primary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Upload Files
          </button>
          <input ref={fileRef} type="file" multiple style={{ display: 'none' }} onChange={handleUpload} />
        </div>
      </div>

      {uploads.length > 0 && (
        <div className="upload-progress" style={{ position: 'relative', bottom: 'auto', right: 'auto', width: '100%', marginBottom: 'var(--space-4)' }}>
          <div className="upload-progress-header">
            Uploads
            <button className="btn btn-ghost btn-sm" onClick={() => setUploads([])}>Clear</button>
          </div>
          <div className="upload-progress-list">
            {uploads.map((u, i) => (
              <div key={i} className="upload-progress-item">
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</span>
                {u.status === 'uploading' && (
                  <div className="upload-progress-bar">
                    <div className="upload-progress-bar-fill" style={{ width: `${u.progress}%` }} />
                  </div>
                )}
                {u.status === 'done' && <span style={{ color: 'var(--color-success-500)', fontSize: 'var(--font-size-xs)' }}>Done</span>}
                {u.status === 'error' && <span style={{ color: 'var(--color-danger-500)', fontSize: 'var(--font-size-xs)' }}>Failed</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        {isLoading ? (
          <div className="card-body">
            {[...Array(5)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 8}%` }} />)}
          </div>
        ) : files.length === 0 ? (
          <div className="empty-state">
            <Upload size={48} className="empty-state-icon" />
            <h3 className="empty-state-title">No uploads yet</h3>
            <p className="empty-state-text">Click "Upload Files" to add your first file.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead><tr>
              <th>Name</th><th>Size</th><th>Uploaded</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th>
            </tr></thead>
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
                    <span className={`badge ${file.status === 'published' ? 'badge-success' : 'badge-danger'}`}>
                      {file.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {file.can_delete && (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => { if (confirm('Delete this file?')) deleteMutation.mutate(file.file_id); }}
                        title="Delete (within grace period)"
                        style={{ color: 'var(--color-danger-500)' }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pagination && pagination.total > pagination.per_page && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', padding: 'var(--space-4)', borderTop: '1px solid var(--border-default)' }}>
            <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', alignSelf: 'center' }}>
              Page {page} of {Math.ceil(pagination.total / pagination.per_page)}
            </span>
            <button className="btn btn-secondary btn-sm" disabled={page >= Math.ceil(pagination.total / pagination.per_page)} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </div>
    </div>
  );
}
