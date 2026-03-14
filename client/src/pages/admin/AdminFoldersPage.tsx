import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderPlus, Edit2, Trash2, X, Check, FolderOpen } from 'lucide-react';
import api from '../../api/client';

interface FolderItem { id: string; name: string; parent_id: string | null; file_count: number; created_at?: string; }

export default function AdminFoldersPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [parentId, setParentId] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const { data, isLoading } = useQuery({
    queryKey: ['admin-folders'],
    queryFn: async () => {
      const { data } = await api.get('/folders');
      return data.data as FolderItem[];
    },
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/admin/folders', { name: newName, parent_id: parentId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-folders'] }); setShowCreate(false); setNewName(''); setParentId(''); showToast('Folder created.'); },
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.patch(`/admin/folders/${id}`, { name }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-folders'] }); setEditId(null); showToast('Folder renamed.'); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/folders/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-folders'] }); showToast('Folder deleted — files moved to root.'); },
  });

  const folders: FolderItem[] = data || [];

  return (
    <div>
      {toast && (
        <div style={{ position: 'fixed', top: 'var(--space-6)', right: 'var(--space-6)', zIndex: 60, background: 'var(--color-gray-900)', color: 'white', padding: 'var(--space-3) var(--space-5)', borderRadius: 'var(--radius-lg)', fontSize: 'var(--font-size-sm)', boxShadow: 'var(--shadow-lg)' }}>
          {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Folders</h1>
          <p className="page-subtitle">{folders.length} folder{folders.length !== 1 ? 's' : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setShowCreate(true); setNewName(''); setParentId(''); }}>
          <FolderPlus size={16} /> New Folder
        </button>
      </div>

      {isLoading ? (
        <div className="card card-body">{[...Array(4)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 10}%` }} />)}</div>
      ) : folders.length === 0 ? (
        <div className="empty-state">
          <FolderOpen size={48} className="empty-state-icon" />
          <h3 className="empty-state-title">No folders yet</h3>
          <p className="empty-state-text">Create a folder to organise your files.</p>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Parent</th><th>Files</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {folders.map((folder) => (
                <tr key={folder.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <FolderOpen size={16} color="var(--color-warning-500)" />
                      {editId === folder.id ? (
                        <input autoFocus className="input" style={{ padding: 'var(--space-1) var(--space-2)', width: 200 }}
                          value={editName} onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') renameMutation.mutate({ id: folder.id, name: editName }); if (e.key === 'Escape') setEditId(null); }}
                        />
                      ) : (
                        <span style={{ fontWeight: 500 }}>{folder.name}</span>
                      )}
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                    {folder.parent_id ? folders.find((f) => f.id === folder.parent_id)?.name || '—' : 'Root'}
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>{folder.file_count}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-1)' }}>
                      {editId === folder.id ? (
                        <>
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-success-500)' }}
                            onClick={() => renameMutation.mutate({ id: folder.id, name: editName })}><Check size={14} /></button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditId(null)}><X size={14} /></button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setEditId(folder.id); setEditName(folder.name); }} title="Rename">
                            <Edit2 size={14} />
                          </button>
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger-500)' }}
                            onClick={() => { if (confirm(`Delete "${folder.name}"? Its files will be moved to root.`)) deleteMutation.mutate(folder.id); }}
                            title="Delete">
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Folder</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="input-group">
                <label>Folder Name</label>
                <input type="text" className="input" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus placeholder="e.g. Legal Documents" />
              </div>
              <div className="input-group">
                <label>Parent Folder (optional)</label>
                <select className="input" value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">Root (no parent)</option>
                  {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={!newName.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate()}>
                {createMutation.isPending ? 'Creating…' : 'Create Folder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
