import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X, ShieldAlert } from 'lucide-react';
import api from '../../api/client';

interface Recommendation {
  id: string;
  recommended_by: { id: string; name: string; email: string };
  target_user: { id: string; name: string; email: string; role: string };
  target_role: string;
  reason: string | null;
  status: string;
  actioned_by: { id: string; name: string } | null;
  actioned_at: string | null;
  rejection_reason: string | null;
  expires_at: string;
  created_at: string;
  is_own_submission: boolean;
}

export default function RoleApprovalsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'pending' | 'all'>('pending');
  const [showRejectModal, setShowRejectModal] = useState<Recommendation | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const { data, isLoading } = useQuery({
    queryKey: ['role-recommendations', statusFilter],
    queryFn: async () => {
      const { data } = await api.get('/superadmin/role-recommendations', { params: { page: 1, per_page: 50, status: statusFilter } });
      return data;
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/superadmin/role-recommendations/${id}/approve`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['role-recommendations'] }); showToast('Recommendation approved — role has been updated.'); },
    onError: (e: any) => showToast(e.response?.data?.error?.message || 'Approval failed.'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/superadmin/role-recommendations/${id}/reject`, { reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['role-recommendations'] }); setShowRejectModal(null); showToast('Recommendation rejected.'); },
  });

  const items: Recommendation[] = data?.data || [];

  const statusBadge = (status: string) => {
    if (status === 'approved') return <span className="badge badge-success">Approved</span>;
    if (status === 'rejected') return <span className="badge badge-danger">Rejected</span>;
    if (status === 'expired') return <span className="badge badge-gray">Expired</span>;
    return <span className="badge badge-warning">Pending</span>;
  };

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
          <h1 className="page-title">Role Approvals</h1>
          <p className="page-subtitle">Review role change recommendations from admins</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        {(['pending', 'all'] as const).map((s) => (
          <button key={s} className={`btn ${statusFilter === s ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => setStatusFilter(s)} style={{ textTransform: 'capitalize' }}>
            {s === 'pending' ? 'Pending' : 'All'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="card card-body">{[...Array(4)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${60 + i * 8}%` }} />)}</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <ShieldAlert size={48} className="empty-state-icon" />
          <h3 className="empty-state-title">No {statusFilter === 'pending' ? 'pending ' : ''}recommendations</h3>
          <p className="empty-state-text">All role changes are up to date.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {items.map((rec) => (
            <div key={rec.id} className="card" style={{ padding: 'var(--space-5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)', flexWrap: 'wrap' }}>
                    {statusBadge(rec.status)}
                    {rec.is_own_submission && <span className="badge badge-gray">Your submission</span>}
                  </div>
                  <div style={{ marginBottom: 'var(--space-3)' }}>
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-1)' }}>
                      <strong>{rec.recommended_by.name}</strong> recommends changing
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{rec.target_user.name}</div>
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>{rec.target_user.email}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        {roleBadge(rec.target_user.role)}
                        <span style={{ color: 'var(--text-tertiary)' }}>→</span>
                        {roleBadge(rec.target_role)}
                      </div>
                    </div>
                  </div>
                  {rec.reason && (
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', borderLeft: '3px solid var(--border-strong)', marginBottom: 'var(--space-2)' }}>
                      "{rec.reason}"
                    </div>
                  )}
                  {rec.rejection_reason && (
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-danger-700)', background: 'var(--color-danger-50)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-2)' }}>
                      Rejected: {rec.rejection_reason}
                    </div>
                  )}
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-tertiary)' }}>
                    Submitted {new Date(rec.created_at).toLocaleDateString()} · Expires {new Date(rec.expires_at).toLocaleDateString()}
                    {rec.actioned_by && ` · Actioned by ${rec.actioned_by.name}`}
                  </div>
                </div>

                {rec.status === 'pending' && !rec.is_own_submission && (
                  <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                    <button className="btn btn-danger btn-sm"
                      onClick={() => { setShowRejectModal(rec); setRejectReason(''); }}>
                      <X size={14} /> Reject
                    </button>
                    <button className="btn btn-primary btn-sm"
                      disabled={approveMutation.isPending}
                      onClick={() => { if (confirm(`Approve role change for ${rec.target_user.name} to ${rec.target_role}?`)) approveMutation.mutate(rec.id); }}>
                      <Check size={14} /> Approve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showRejectModal && (
        <div className="modal-backdrop" onClick={() => setShowRejectModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Reject Recommendation</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowRejectModal(null)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div className="input-group">
                <label>Reason (optional)</label>
                <textarea className="input" rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} autoFocus placeholder="Explain why you're rejecting this recommendation…" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRejectModal(null)}>Cancel</button>
              <button className="btn btn-danger" disabled={rejectMutation.isPending}
                onClick={() => rejectMutation.mutate({ id: showRejectModal.id, reason: rejectReason })}>
                {rejectMutation.isPending ? 'Rejecting…' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
