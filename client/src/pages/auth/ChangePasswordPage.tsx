import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Lock, CheckCircle, Eye, EyeOff } from 'lucide-react';
import api from '../../api/client';

export default function ChangePasswordPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Visibility states
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const newPw = form.new_password;

    if (newPw !== form.confirm) {
      setError('New passwords do not match.');
      return;
    }

    // Backend matching rules
    if (newPw.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (!/[A-Z]/.test(newPw)) {
      setError('New password must include at least one uppercase letter.');
      return;
    }
    if (!/[a-z]/.test(newPw)) {
      setError('New password must include at least one lowercase letter.');
      return;
    }
    if (!/[0-9]/.test(newPw)) {
      setError('New password must include at least one number.');
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newPw)) {
      setError('New password must include at least one special character.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        current_password: form.current_password,
        new_password: newPw,
      });
      await refreshUser();
      navigate('/dashboard');
    } catch (err: any) {
      // Show the specific error from the backend if available
      let errorMsg = 'Failed to change password.';
      const backendErrors = err.response?.data?.error?.details;
      
      if (backendErrors && Array.isArray(backendErrors) && backendErrors.length > 0) {
        errorMsg = backendErrors[0].message;
      } else if (err.response?.data?.error?.message) {
        errorMsg = err.response.data.error.message;
      }
      
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const toggleBtnStyle = {
    position: 'absolute' as const,
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    color: 'var(--text-tertiary)',
    cursor: 'pointer',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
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
            <div style={{ position: 'relative' }}>
              <input 
                id="current_password" 
                type={showCurrent ? "text" : "password"} 
                className="input"
                placeholder="Enter current password" 
                value={form.current_password}
                onChange={set('current_password')} 
                required 
                autoFocus 
                style={{ paddingRight: '40px' }}
              />
              <button 
                type="button" 
                onClick={() => setShowCurrent(!showCurrent)} 
                style={toggleBtnStyle}
                aria-label={showCurrent ? "Hide password" : "Show password"}
              >
                {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="new_password">New Password</label>
            <div style={{ position: 'relative' }}>
              <input 
                id="new_password" 
                type={showNew ? "text" : "password"} 
                className="input"
                placeholder="At least 12 characters, upper, lower, number, special" 
                value={form.new_password}
                onChange={set('new_password')} 
                required 
                style={{ paddingRight: '40px' }}
              />
              <button 
                type="button" 
                onClick={() => setShowNew(!showNew)} 
                style={toggleBtnStyle}
                aria-label={showNew ? "Hide password" : "Show password"}
              >
                {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-tertiary)', marginTop: 'var(--space-1)' }}>
              Requirements: 12+ chars, uppercase, lowercase, number, special char.
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="confirm">Confirm New Password</label>
            <div style={{ position: 'relative' }}>
              <input 
                id="confirm" 
                type={showConfirm ? "text" : "password"} 
                className="input"
                placeholder="Repeat new password" 
                value={form.confirm}
                onChange={set('confirm')} 
                required 
                style={{ paddingRight: '40px' }}
              />
              <button 
                type="button" 
                onClick={() => setShowConfirm(!showConfirm)} 
                style={toggleBtnStyle}
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ width: '100%', marginTop: 'var(--space-2)' }}>
            <CheckCircle size={18} />
            {loading ? 'Saving…' : 'Set New Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
