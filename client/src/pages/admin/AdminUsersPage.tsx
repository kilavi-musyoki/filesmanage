import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, X, ToggleLeft, ToggleRight, ShieldAlert, RotateCcw, Key, ListFilter } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';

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

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  can_upload: boolean;
  last_login_at: string | null;
  created_at: string;
  files_accessible: number;
  allowedCategories?: string[] | null;
}



export default function AdminUsersPage() {
  const { user: self } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', role: 'user' });
  const [createError, setCreateError] = useState('');
  const [showRecommend, setShowRecommend] = useState<UserRow | null>(null);
  const [recRole, setRecRole] = useState('admin');
  const [recReason, setRecReason] = useState('');
  const [toast, setToast] = useState('');

  const [showCategories, setShowCategories] = useState<UserRow | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page],
    queryFn: async () => {
      const { data } = await api.get('/admin/users', { params: { page, per_page: 20 } });
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof newUser) => api.post('/admin/users', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); setShowCreate(false); setNewUser({ name: '', email: '', role: 'user' }); showToast('User created — temporary password logged in console.'); },
    onError: (e: any) => setCreateError(e.response?.data?.error?.message || 'Failed to create user.'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/users/${id}/deactivate`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); showToast('User deactivated.'); },
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/users/${id}/reactivate`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); showToast('User reactivated.'); },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ id, val }: { id: string; val: boolean }) => api.patch(`/admin/users/${id}/upload-access`, { can_upload: val }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); showToast('Upload access updated.'); },
  });

  const resetPwMutation = useMutation({
    mutationFn: (id: string) => api.post('/admin/auth/password-reset', { user_id: id }),
    onSuccess: () => showToast('Password reset — temporary password logged in console.'),
  });

  const recommendMutation = useMutation({
    mutationFn: ({ id, target_role, reason }: { id: string; target_role: string; reason: string }) =>
      api.post(`/admin/users/${id}/recommend-role`, { target_role, reason }),
    onSuccess: () => { setShowRecommend(null); showToast('Role recommendation submitted to Super Admins.'); },
  });

  const categoriesMutation = useMutation({
    mutationFn: ({ id, categories }: { id: string; categories: string[] }) =>
      api.patch(`/admin/users/${id}/categories`, { allowedCategories: categories }),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      setShowCategories(null);
      showToast('Allowed categories updated.');
    },
    onError: (e: any) => showToast(e.response?.data?.error?.message || 'Failed to update categories.'),
  });

  const users: UserRow[] = data?.data || [];
  const pagination = data?.pagination;

  const roleBadge = (role: string) => {
    if (role === 'super_admin') return <span className="badge badge-primary">Super Admin</span>;
    if (role === 'admin') return <span className="badge badge-warning">Admin</span>;
    return <span className="badge badge-gray">User</span>;
  };

  return (
    <div>
      {toast && (
        <div style={{ position: 'fixed', top: 'var(--space-6)', right: 'var(--space-6)', zIndex: 60, background: 'var(--color-gray-900)', color: 'white', padding: 'var(--space-3) var(--space-5)', borderRadius: 'var(--radius-lg)', fontSize: 'var(--font-size-sm)', boxShadow: 'var(--shadow-lg)' }}>
          {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">{pagination?.total || 0} accounts</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <UserPlus size={16} /> Add User
        </button>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="card-body">{[...Array(5)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 8}%` }} />)}</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Upload</th><th>Files</th><th>Last Login</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{u.name}</div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>{u.email}</div>
                  </td>
                  <td>{roleBadge(u.role)}</td>
                  <td><span className={`badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}`}>{u.status}</span></td>
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => uploadMutation.mutate({ id: u.id, val: !u.can_upload })}
                      title={u.can_upload ? 'Disable upload access' : 'Enable upload access'}>
                      {u.can_upload ? <ToggleRight size={18} color="var(--color-success-500)" /> : <ToggleLeft size={18} color="var(--color-gray-400)" />}
                    </button>
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>{u.files_accessible}</td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-sm)' }}>
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-1)' }}>
                      {u.id !== self?.id && (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => resetPwMutation.mutate(u.id)} title="Reset password"><Key size={15} /></button>
                          {(self?.role === 'super_admin' || (self?.role === 'admin' && u.role === 'user')) && (
                            <button className="btn btn-ghost btn-sm" onClick={() => { setShowCategories(u); setSelectedCategories(u.allowedCategories || []); }} title="Manage Categories">
                              <ListFilter size={15} />
                            </button>
                          )}
                          {(self?.role === 'admin') && (
                            <button className="btn btn-ghost btn-sm" onClick={() => { setShowRecommend(u); setRecRole('admin'); setRecReason(''); }} title="Recommend role change">
                              <ShieldAlert size={15} />
                            </button>
                          )}
                          {u.status === 'active' ? (
                            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger-500)' }}
                              onClick={() => { if (confirm(`Deactivate ${u.name}?`)) deactivateMutation.mutate(u.id); }} title="Deactivate">
                              <X size={15} />
                            </button>
                          ) : (
                            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-success-500)' }}
                              onClick={() => reactivateMutation.mutate(u.id)} title="Reactivate">
                              <RotateCcw size={15} />
                            </button>
                          )}
                        </>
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

      {/* Create User Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add User</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {createError && <div style={{ color: 'var(--color-danger-600)', fontSize: 'var(--font-size-sm)', background: 'var(--color-danger-50)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>{createError}</div>}
              <div className="input-group">
                <label>Full Name</label>
                <input type="text" className="input" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} placeholder="Jane Doe" />
              </div>
              <div className="input-group">
                <label>Email</label>
                <input type="email" className="input" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="jane@example.com" />
              </div>
              <div className="input-group">
                <label>Role</label>
                <select className="input" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => { setCreateError(''); createMutation.mutate(newUser); }} disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating…' : 'Create User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recommend Role Modal */}
      {showRecommend && (
        <div className="modal-backdrop" onClick={() => setShowRecommend(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Recommend Role Change</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowRecommend(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>Recommending for: <strong>{showRecommend.name}</strong></p>
              <div className="input-group">
                <label>Target Role</label>
                <select className="input" value={recRole} onChange={(e) => setRecRole(e.target.value)}>
                  <option value="admin">Admin</option>
                  <option value="user">User (demote)</option>
                </select>
              </div>
              <div className="input-group">
                <label>Reason (optional)</label>
                <textarea className="input" rows={3} value={recReason} onChange={(e) => setRecReason(e.target.value)} placeholder="Justification for role change…" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRecommend(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={recommendMutation.isPending}
                onClick={() => recommendMutation.mutate({ id: showRecommend.id, target_role: recRole, reason: recReason })}>
                {recommendMutation.isPending ? 'Submitting…' : 'Submit Recommendation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {showCategories && (
        <div className="modal-backdrop" onClick={() => setShowCategories(null)}>
          <div className="modal" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Allowed Categories</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCategories(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxHeight: '60vh', overflowY: 'auto' }}>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
                Select the categories that <strong>{showCategories.name}</strong> is allowed to view.
              </p>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedCategories(CATEGORIES)}>Select All</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedCategories([])}>Clear All</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-2)' }}>
                {CATEGORIES.map(cat => (
                  <label key={cat} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', cursor: 'pointer', padding: 'var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedCategories.includes(cat)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedCategories([...selectedCategories, cat]);
                        else setSelectedCategories(selectedCategories.filter(c => c !== cat));
                      }}
                    />
                    {cat}
                  </label>
                ))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCategories(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={categoriesMutation.isPending}
                onClick={() => categoriesMutation.mutate({ id: showCategories.id, categories: selectedCategories })}>
                {categoriesMutation.isPending ? 'Saving…' : 'Save Categories'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
