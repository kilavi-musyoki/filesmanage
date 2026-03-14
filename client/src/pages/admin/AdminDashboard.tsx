import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Files, Users, FolderOpen, Upload, Shield } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';

export default function AdminDashboard() {
  const { user } = useAuth();

  const { data: filesData } = useQuery({
    queryKey: ['admin-files-count'],
    queryFn: async () => {
      const { data } = await api.get('/files', { params: { page: 1, per_page: 1 } });
      return data.pagination;
    },
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users-count'],
    queryFn: async () => {
      const { data } = await api.get('/admin/users', { params: { page: 1, per_page: 1 } });
      return data.pagination;
    },
  });

  const { data: foldersData } = useQuery({
    queryKey: ['admin-folders'],
    queryFn: async () => {
      const { data } = await api.get('/folders');
      return data.data;
    },
  });

  const stats = [
    {
      label: 'Total Files',
      value: filesData?.total || 0,
      icon: <Files size={24} />,
      color: 'var(--color-primary-500)',
      bg: 'var(--color-primary-50)',
    },
    {
      label: 'Total Users',
      value: usersData?.total || 0,
      icon: <Users size={24} />,
      color: 'var(--color-success-500)',
      bg: 'var(--color-success-50)',
    },
    {
      label: 'Folders',
      value: foldersData?.length || 0,
      icon: <FolderOpen size={24} />,
      color: 'var(--color-warning-500)',
      bg: 'var(--color-warning-50)',
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {user?.role === 'super_admin' ? 'Super Admin Dashboard' : 'Admin Dashboard'}
          </h1>
          <p className="page-subtitle">System overview and quick actions</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 'var(--space-4)',
        marginBottom: 'var(--space-6)',
      }}>
        {stats.map((stat) => (
          <div key={stat.label} className="card" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-1)' }}>
                  {stat.label}
                </div>
                <div style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 700 }}>
                  {stat.value}
                </div>
              </div>
              <div style={{
                width: 48, height: 48, borderRadius: 'var(--radius-lg)',
                background: stat.bg, display: 'flex', alignItems: 'center',
                justifyContent: 'center', color: stat.color,
              }}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600 }}>Quick Actions</h2>
        </div>
        <div className="card-body" style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 'var(--space-3)',
        }}>
          <a href="/admin/files" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
            <Upload size={18} /> Upload Files
          </a>
          <a href="/admin/users" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
            <Users size={18} /> Manage Users
          </a>
          <a href="/admin/logs" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
            <Shield size={18} /> View Logs
          </a>
        </div>
      </div>
    </div>
  );
}
