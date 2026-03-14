import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import {
  Files, Users, FolderOpen, Shield, LayoutDashboard,
  Upload, ClipboardList, LogOut, Bell, Settings,
} from 'lucide-react';
import api from '../../api/client';

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSuperAdmin = user?.role === 'super_admin';

  const { data: notifData } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return data;
    },
    refetchInterval: 30000,
  });
  const unreadCount: number = notifData?.unread_count || 0;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-layout">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <Shield size={28} />
          <h1>SFMS</h1>
        </div>

        <nav className="sidebar-nav">
          {/* User Nav */}
          <div className="nav-section">
            <div className="nav-section-title">Main</div>
            <NavLink to="/dashboard" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={18} />
              Dashboard
            </NavLink>
            {user?.can_upload && (
              <NavLink to="/dashboard/my-uploads" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Upload size={18} />
                My Uploads
              </NavLink>
            )}
          </div>

          {/* Admin Nav */}
          {isAdmin && (
            <div className="nav-section">
              <div className="nav-section-title">Administration</div>
              <NavLink to="/admin/files" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Files size={18} />
                File Manager
              </NavLink>
              <NavLink to="/admin/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Users size={18} />
                Users
              </NavLink>
              <NavLink to="/admin/folders" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <FolderOpen size={18} />
                Folders
              </NavLink>
              <NavLink to="/admin/logs" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <ClipboardList size={18} />
                Activity Logs
              </NavLink>
            </div>
          )}

          {/* Super Admin Nav */}
          {isSuperAdmin && (
            <div className="nav-section">
              <div className="nav-section-title">Super Admin</div>
              <NavLink to="/admin/role-recommendations" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Settings size={18} />
                Role Approvals
                {unreadCount > 0 && <span className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </NavLink>
            </div>
          )}
        </nav>

        {/* Sidebar Footer */}
        <div style={{
          padding: 'var(--space-4) var(--space-5)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}>
          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-gray-400)', marginBottom: 'var(--space-2)' }}>
            {user?.email}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <span className={`badge ${user?.role === 'super_admin' ? 'badge-primary' : user?.role === 'admin' ? 'badge-warning' : 'badge-gray'}`}>
              {user?.role === 'super_admin' ? 'Super Admin' : user?.role === 'admin' ? 'Admin' : 'User'}
            </span>
          </div>
          <button onClick={handleLogout} className="btn btn-ghost" style={{
            width: '100%', marginTop: 'var(--space-3)', color: 'var(--color-gray-400)',
            justifyContent: 'flex-start',
          }}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="main-content">
        <header className="topbar">
          <div style={{ fontWeight: 600 }}>
            {isAdmin ? 'Admin Panel' : 'My Files'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            {isSuperAdmin && (
              <div
                className="notification-bell"
                onClick={() => navigate('/admin/role-recommendations')}
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="count">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </div>
            )}
            <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
              {user?.email}
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
