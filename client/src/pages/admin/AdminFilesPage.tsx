import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Upload, Trash2, RefreshCcw, Shield, X, Check, FileText, Image, FileSpreadsheet, Archive } from 'lucide-react';
import api from '../../api/client';

interface FileItem {
  file_id: string;
  name: string;
  size_bytes: number;
  mime_type: string;
  upload_date: string;
  folder_id: string | null;
  status?: string;
}

interface UserOption { id: string; name: string; email: string; }
interface Permission { id: string; user: { id: string; name: string; email: string }; granted_at: string; }

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function FileIcon({ mime }: { mime: string }) {
  if (mime.includes('pdf')) return <FileText size={16} color="var(--color-danger-500)" />;
  if (mime.includes('image')) return <Image size={16} color="var(--color-primary-500)" />;
  if (mime.includes('spreadsheet') || mime.includes('excel')) return <FileSpreadsheet size={16} color="var(--color-success-500)" />;
  if (mime.includes('zip')) return <Archive size={16} color="var(--color-warning-500)" />;
  return <FileText size={16} color="var(--color-gray-400)" />;
}

export default function AdminFilesPage() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);
  const [permsFile, setPermsFile] = useState<FileItem | null>(null);
  const [permsData, setPermsData] = useState<Permission[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<UserOption[]>([]);
  const [uploadStates, setUploadStates] = useState<{ name: string; progress: number; status: string }[]>([]);
  const [folderId, setFolderId] = useState('');

  const { data: foldersData } = useQuery({
    queryKey: ['folders'],
    queryFn: async () => { const { data } = await api.get('/folders'); return data.data as { id: string; name: string }[]; },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-files', page, search],
    queryFn: async () => {
      const params: any = { page, per_page: 50 };
      if (search) {
        const { data } = await api.get('/files/search', { params: { ...params, q: search } });
        return data;
      }
      const { data } = await api.get('/files', { params });
      return data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/files/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-files'] }),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/files/${id}/restore`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-files'] }),
  });

  const openPerms = async (file: FileItem) => {
    setPermsFile(file);
    const { data } = await api.get(`/admin/files/${file.file_id}/permissions`);
    setPermsData(data.permissions);
  };

  const searchUsers = async (q: string) => {
    setUserSearch(q);
    if (q.length < 2) { setUserResults([]); return; }
    const { data } = await api.get('/admin/users', { params: { page: 1, per_page: 20 } });
    const filtered = data.data.filter((u: UserOption) =>
      u.name.toLowerCase().includes(q.toLowerCase()) || u.email.toLowerCase().includes(q.toLowerCase())
    );
    setUserResults(filtered);
  };

  const grantPerm = async (userId: string) => {
    if (!permsFile) return;
    await api.post(`/admin/files/${permsFile.file_id}/permissions/${userId}`);
    const { data } = await api.get(`/admin/files/${permsFile.file_id}/permissions`);
    setPermsData(data.permissions);
    setUserSearch('');
    setUserResults([]);
  };

  const revokePerm = async (userId: string) => {
    if (!permsFile) return;
    await api.delete(`/admin/files/${permsFile.file_id}/permissions/${userId}`);
    setPermsData((prev) => prev.filter((p) => p.user.id !== userId));
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const file of files) {
      setUploadStates((prev) => [...prev, { name: file.name, progress: 0, status: 'uploading' }]);
      try {
        const { data } = await api.post('/admin/files/upload', {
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
            if (ev.lengthComputable)
              setUploadStates((prev) => prev.map((u) => u.name === file.name ? { ...u, progress: Math.round(ev.loaded / ev.total * 100) } : u));
          };
          xhr.onload = () => xhr.status < 300 ? resolve() : reject();
          xhr.onerror = reject;
          xhr.send(file);
        });
        setUploadStates((prev) => prev.map((u) => u.name === file.name ? { ...u, progress: 100, status: 'done' } : u));
        qc.invalidateQueries({ queryKey: ['admin-files'] });
      } catch {
        setUploadStates((prev) => prev.map((u) => u.name === file.name ? { ...u, status: 'error' } : u));
      }
    }
    e.target.value = '';
  };

  const files: FileItem[] = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">File Manager</h1>
          <p className="page-subtitle">{pagination?.total || 0} files in the system</p>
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

      {uploadStates.length > 0 && (
        <div className="card" style={{ marginBottom: 'var(--space-4)' }}>
          <div className="card-header">
            <span style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>Uploads</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setUploadStates([])}>Clear</button>
          </div>
          <div style={{ maxHeight: 200, overflowY: 'auto' }}>
            {uploadStates.map((u, i) => (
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

      <div style={{ marginBottom: 'var(--space-4)', display: 'flex', gap: 'var(--space-3)' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input type="text" className="input" placeholder="Search files…" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} style={{ paddingLeft: 36 }} />
        </div>
        <button className={`btn ${showDeleted ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setShowDeleted(!showDeleted)}>
          Show Deleted
        </button>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="card-body">{[...Array(5)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 8}%` }} />)}</div>
        ) : files.length === 0 ? (
          <div className="empty-state">
            <FileText size={48} className="empty-state-icon" />
            <h3 className="empty-state-title">No files found</h3>
            <p className="empty-state-text">Upload files to get started.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Name</th><th>Size</th><th>Type</th><th>Uploaded</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {files.filter((f) => showDeleted || f.status !== 'deleted').map((file) => (
                <tr key={file.file_id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <FileIcon mime={file.mime_type} />
                      <span style={{ fontWeight: 500 }}>{file.name}</span>
                    </div>
                  </td>
                  <td>{formatBytes(file.size_bytes)}</td>
                  <td><span className="badge badge-gray">{file.mime_type.split('/').pop()?.toUpperCase()}</span></td>
                  <td>{new Date(file.upload_date).toLocaleDateString()}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-1)' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openPerms(file)} title="Manage Permissions">
                        <Shield size={15} />
                      </button>
                      {file.status === 'deleted' ? (
                        <button className="btn btn-ghost btn-sm" onClick={() => restoreMutation.mutate(file.file_id)} title="Restore">
                          <RefreshCcw size={15} />
                        </button>
                      ) : (
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger-500)' }}
                          onClick={() => { if (confirm('Delete this file?')) deleteMutation.mutate(file.file_id); }} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pagination && pagination.total > pagination.per_page && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', padding: 'var(--space-4)', borderTop: '1px solid var(--border-default)' }}>
            <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', alignSelf: 'center' }}>Page {page} of {Math.ceil(pagination.total / pagination.per_page)}</span>
            <button className="btn btn-secondary btn-sm" disabled={page >= Math.ceil(pagination.total / pagination.per_page)} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </div>

      {/* Permissions Modal */}
      {permsFile && (
        <div className="modal-backdrop" onClick={() => setPermsFile(null)}>
          <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Permissions — {permsFile.name}</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setPermsFile(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="input-group">
                <label>Add user</label>
                <input type="text" className="input" placeholder="Search by name or email…"
                  value={userSearch} onChange={(e) => searchUsers(e.target.value)} />
                {userResults.length > 0 && (
                  <div className="card" style={{ marginTop: 'var(--space-1)', maxHeight: 200, overflowY: 'auto' }}>
                    {userResults.map((u) => (
                      <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border-default)', cursor: 'pointer' }}
                        onClick={() => grantPerm(u.id)}>
                        <div>
                          <div style={{ fontWeight: 500, fontSize: 'var(--font-size-sm)' }}>{u.name}</div>
                          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>{u.email}</div>
                        </div>
                        <Check size={16} color="var(--color-success-500)" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: 'var(--font-size-sm)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 'var(--space-2)', display: 'block' }}>
                  Current access ({permsData.length})
                </label>
                {permsData.length === 0 ? (
                  <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-tertiary)' }}>No users have access yet.</p>
                ) : (
                  <div className="card">
                    {permsData.map((p) => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-2) var(--space-4)', borderBottom: '1px solid var(--border-default)' }}>
                        <div>
                          <div style={{ fontWeight: 500, fontSize: 'var(--font-size-sm)' }}>{p.user.name}</div>
                          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>{p.user.email}</div>
                        </div>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger-500)' }} onClick={() => revokePerm(p.user.id)}>
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
