import React, { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { Search, Upload, Trash2, RefreshCcw, Shield, X, Check, FileText, Image, FileSpreadsheet, Archive, Edit2 } from 'lucide-react';
import api from '../../api/client';

const CATEGORIES = [
  "Budget & Procurement plans",
  "System Admn Gen Correspondence",
  "Academics & Admn",
  "Staffing & Renewal of Contracts",
  "ICT Policies",
  "Website administration",
  "Reports",
  "Internet Services",
  "Proposal & collaborations",
  "Performance Contracting",
  "Staff training",
  "Computer Equipments & Accessories",
  "ICT Services",
  "Digital & Automation",
  "KENET",
  "ERP",
  "ERP Rights",
  "Departmental Meetings",
  "Attachment & Internships",
  "Government Compliance",
  "Equipment Movement-Asset Management"
];

interface FileItem {
  file_id: string;
  name: string;
  size_bytes: number;
  mime_type: string;
  upload_date: string;
  folder_id: string | null;
  status?: string;
  category?: string;
  source_origin?: string;
  comment?: string;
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
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);
  const [permsFile, setPermsFile] = useState<FileItem | null>(null);
  const [permsData, setPermsData] = useState<Permission[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<UserOption[]>([]);
  const [uploadStates, setUploadStates] = useState<{ name: string; progress: number; status: string }[]>([]);
  const [folderId, setFolderId] = useState('');

  const [showEditMeta, setShowEditMeta] = useState<FileItem | null>(null);
  const [metaEdit, setMetaEdit] = useState({ category: '', source_origin: '', comment: '' });

  // Modal State
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [metadata, setMetadata] = useState({ category: '', sourceOrigin: '', comment: '' });
  const [uploading, setUploading] = useState(false);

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

  const editMetaMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.patch(`/admin/files/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-files'] });
      setShowEditMeta(null);
    },
    onError: (e: any) => alert(e.response?.data?.error?.message || 'Failed to update file metadata'),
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

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (!acceptedFiles.length) return;
    setPendingFiles(acceptedFiles);
    setIsModalOpen(true);
  }, []);

  const { getRootProps, getInputProps, isDragActive, open: openDropzone } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true
  });

  const closeAndClearModal = () => {
    setIsModalOpen(false);
    setPendingFiles([]);
    setMetadata({ category: '', sourceOrigin: '', comment: '' });
  };

  const confirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!metadata.category || !metadata.sourceOrigin || !metadata.comment) return;
    
    setIsModalOpen(false);
    setUploading(true);

    for (const file of pendingFiles) {
      setUploadStates((prev) => [...prev, { name: file.name, progress: 0, status: 'uploading' }]);
      try {
        const { data } = await api.post('/admin/files/upload', {
          file_name: file.name,
          mime_type: file.type || 'application/octet-stream',
          size_bytes: file.size,
          folder_id: folderId || null,
          category: metadata.category,
          source_origin: metadata.sourceOrigin,
          comment: metadata.comment,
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
    setUploading(false);
    closeAndClearModal();
  };

  const files: FileItem[] = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div {...getRootProps()} style={{ position: 'relative', minHeight: '100%', outline: 'none' }}>
      {isDragActive && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(var(--color-primary-500-rgb), 0.1)',
          border: '2px dashed var(--color-primary-500)',
          borderRadius: 'var(--radius-lg)',
          zIndex: 50,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{ background: 'var(--bg-card)', padding: 'var(--space-4) var(--space-6)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)' }}>
            <h2 style={{ color: 'var(--color-primary-600)', margin: 0 }}>Drop files to upload here</h2>
          </div>
        </div>
      )}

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
          <button className="btn btn-primary" onClick={openDropzone} disabled={uploading}>
            <Upload size={16} /> Upload Files
          </button>
          <input {...getInputProps()} />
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
            <p className="empty-state-text">Drag and drop files here, or click "Upload Files" to begin.</p>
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
                      <button className="btn btn-ghost btn-sm" onClick={() => {
                        setShowEditMeta(file);
                        setMetaEdit({ 
                          category: file.category || '', 
                          source_origin: file.source_origin || '', 
                          comment: file.comment || '' 
                        });
                      }} title="Edit Metadata">
                        <Edit2 size={15} />
                      </button>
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

      {/* Upload Metadata Modal */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeAndClearModal}>
          <div className="modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Upload Metadata</h2>
              <button className="btn btn-ghost btn-sm" onClick={closeAndClearModal}><X size={18} /></button>
            </div>
            <form onSubmit={confirmUpload} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ background: 'var(--bg-subtle)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-sm)' }}>
                <strong>{pendingFiles.length} file{pendingFiles.length !== 1 ? 's' : ''} selected:</strong>
                <ul style={{ margin: 'var(--space-1) 0 0 0', paddingLeft: 'var(--space-4)', maxHeight: 60, overflowY: 'auto', color: 'var(--text-secondary)' }}>
                  {pendingFiles.map(f => <li key={f.name}>{f.name}</li>)}
                </ul>
              </div>

              <div className="input-group">
                <label>Category <span style={{ color: 'var(--color-danger-500)' }}>*</span></label>
                <select 
                  className="input" 
                  value={metadata.category} 
                  onChange={e => setMetadata({...metadata, category: e.target.value})}
                  required
                >
                  <option value="" disabled>Select a category...</option>
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div className="input-group">
                <label>Source / Origin <span style={{ color: 'var(--color-danger-500)' }}>*</span></label>
                <input 
                  type="text" 
                  className="input" 
                  value={metadata.sourceOrigin} 
                  onChange={e => setMetadata({...metadata, sourceOrigin: e.target.value})}
                  placeholder="e.g. HR Department, External Vendor, etc."
                  required
                />
              </div>

              <div className="input-group">
                <label>Comment / Description <span style={{ color: 'var(--color-danger-500)' }}>*</span></label>
                <textarea 
                  className="input" 
                  value={metadata.comment} 
                  onChange={e => setMetadata({...metadata, comment: e.target.value})}
                  placeholder="Brief context about these files..."
                  rows={3}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
                <button type="button" className="btn btn-secondary" onClick={closeAndClearModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>Confirm & Upload</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {showEditMeta && (
        <div className="modal-backdrop" onClick={() => setShowEditMeta(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit File Metadata</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowEditMeta(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="input-group">
                <label>Category *</label>
                <select className="input" value={metaEdit.category} onChange={(e) => setMetaEdit({ ...metaEdit, category: e.target.value })}>
                  <option value="" disabled>Select a category</option>
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Source / Origin *</label>
                <input type="text" className="input" placeholder="e.g. Finance Dept"
                  value={metaEdit.source_origin} onChange={(e) => setMetaEdit({ ...metaEdit, source_origin: e.target.value })} />
              </div>
              <div className="input-group">
                <label>Brief Comment / Description *</label>
                <textarea className="input" rows={3} placeholder="Add a comment about this file..."
                  value={metaEdit.comment} onChange={(e) => setMetaEdit({ ...metaEdit, comment: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowEditMeta(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={editMetaMutation.isPending || !metaEdit.category || !metaEdit.source_origin || !metaEdit.comment}
                onClick={() => editMetaMutation.mutate({ id: showEditMeta.file_id, data: metaEdit })}>
                {editMetaMutation.isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
