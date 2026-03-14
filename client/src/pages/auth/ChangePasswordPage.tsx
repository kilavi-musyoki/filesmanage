import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Lock, CheckCircle } from 'lucide-react';
import api from '../../api/client';

export default function ChangePasswordPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.new_password !== form.confirm) {
      setError('New passwords do not match.');
      return;
    }
    if (form.new_password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      await refreshUser();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <Lock size={48} color="var(--color-primary-500)" style={{ margin: '0 auto var(--space-3)' }} />
          <h1>Update Password</h1>
          <p>You must set a new password before continuing.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {error && (
            <div style={{
              background: 'var(--color-danger-50)', color: 'var(--color-danger-700)',
              padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)',
              fontSize: 'var(--font-size-sm)',
            }}>
              {error}
            </div>
          )}

          <div className="input-group">
            <label htmlFor="current_password">Current Password</label>
            <input id="current_password" type="password" className="input"
              placeholder="Enter current password" value={form.current_password}
              onChange={set('current_password')} required autoFocus />
          </div>

          <div className="input-group">
            <label htmlFor="new_password">New Password</label>
            <input id="new_password" type="password" className="input"
              placeholder="At least 8 characters" value={form.new_password}
              onChange={set('new_password')} required />
          </div>

          <div className="input-group">
            <label htmlFor="confirm">Confirm New Password</label>
            <input id="confirm" type="password" className="input"
              placeholder="Repeat new password" value={form.confirm}
              onChange={set('confirm')} required />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%' }}>
            <CheckCircle size={18} />
            {loading ? 'Saving…' : 'Set New Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
