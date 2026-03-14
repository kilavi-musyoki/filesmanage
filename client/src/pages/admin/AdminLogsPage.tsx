import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ClipboardList, Filter } from 'lucide-react';
import api from '../../api/client';

const EVENT_TYPES = [
  '', 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'FILE_DOWNLOAD', 'FILE_PREVIEW',
  'FILE_DELETED', 'FILE_RESTORED', 'USER_CREATED', 'USER_DEACTIVATED', 'USER_REACTIVATED',
  'PERMISSION_GRANTED', 'PERMISSION_REVOKED', 'UPLOAD_ACCESS_CHANGED', 'ROLE_RECOMMENDATION_SUBMITTED',
  'ROLE_RECOMMENDATION_APPROVED', 'ROLE_RECOMMENDATION_REJECTED', 'PASSWORD_RESET_ADMIN',
  'PASSWORD_CHANGED', 'ROLE_DEMOTED',
];

interface LogEntry {
  id: string;
  event_type: string;
  actor: { id: string; name: string; email: string } | null;
  target_user: { id: string; name: string } | null;
  target_file: { id: string; name: string } | null;
  ip_address: string | null;
  timestamp: string;
  metadata: any;
}

export default function AdminLogsPage() {
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-logs', page, eventType, from, to],
    queryFn: async () => {
      const params: any = { page, per_page: 50 };
      if (eventType) params.event_type = eventType;
      if (from) params.from = from;
      if (to) params.to = to;
      const { data } = await api.get('/admin/logs', { params });
      return data;
    },
  });

  const handleExport = () => {
    const params = new URLSearchParams();
    if (eventType) params.set('event_type', eventType);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const token = localStorage.getItem('access_token');
    const url = `/api/v1/admin/logs/export?${params.toString()}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'activity_logs.csv';
    // Open with auth header via fetch
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = 'activity_logs.csv';
        link.click();
        URL.revokeObjectURL(blobUrl);
      });
  };

  const logs: LogEntry[] = data?.data || [];
  const pagination = data?.pagination;

  const eventBadgeColor = (type: string) => {
    if (type.includes('DELETE') || type.includes('FAILED') || type.includes('DEACTIVATED')) return 'badge-danger';
    if (type.includes('RESTORED') || type.includes('REACTIVATED') || type.includes('APPROVED')) return 'badge-success';
    if (type.includes('LOGIN') || type.includes('DOWNLOAD') || type.includes('PREVIEW')) return 'badge-primary';
    if (type.includes('GRANT') || type.includes('CREATED')) return 'badge-warning';
    return 'badge-gray';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Activity Logs</h1>
          <p className="page-subtitle">{pagination?.total || 0} events</p>
        </div>
        <button className="btn btn-secondary" onClick={handleExport}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4) var(--space-5)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="input-group" style={{ minWidth: 220 }}>
            <label><Filter size={13} style={{ display: 'inline', marginRight: 4 }} />Event Type</label>
            <select className="input" value={eventType} onChange={(e) => { setEventType(e.target.value); setPage(1); }}>
              {EVENT_TYPES.map((t) => <option key={t} value={t}>{t || 'All events'}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label>From</label>
            <input type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          </div>
          <div className="input-group">
            <label>To</label>
            <input type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          </div>
          {(eventType || from || to) && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setEventType(''); setFrom(''); setTo(''); setPage(1); }}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="card-body">{[...Array(8)].map((_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${50 + i * 6}%` }} />)}</div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <ClipboardList size={48} className="empty-state-icon" />
            <h3 className="empty-state-title">No logs found</h3>
            <p className="empty-state-text">Try adjusting your filters.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Timestamp</th><th>Event</th><th>Actor</th><th>Target User</th><th>Target File</th><th>IP</th></tr></thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td><span className={`badge ${eventBadgeColor(log.event_type)}`} style={{ fontSize: '0.65rem' }}>{log.event_type}</span></td>
                  <td style={{ fontSize: 'var(--font-size-sm)' }}>
                    {log.actor ? <div><div style={{ fontWeight: 500 }}>{log.actor.name}</div><div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>{log.actor.email}</div></div> : <span style={{ color: 'var(--text-tertiary)' }}>system</span>}
                  </td>
                  <td style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>{log.target_user?.name || '—'}</td>
                  <td style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.target_file?.name || '—'}</td>
                  <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-tertiary)', fontFamily: 'monospace' }}>{log.ip_address || '—'}</td>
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
    </div>
  );
}
