import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AppShell from './components/layout/AppShell';
import LoginPage from './pages/auth/LoginPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import UserDashboard from './pages/user/UserDashboard';
import MyUploadsPage from './pages/user/MyUploadsPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminFilesPage from './pages/admin/AdminFilesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminFoldersPage from './pages/admin/AdminFoldersPage';
import AdminLogsPage from './pages/admin/AdminLogsPage';
import RoleApprovalsPage from './pages/admin/RoleApprovalsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

/** Route guard — redirects to login if not authenticated */
function ProtectedRoute({ children, requiredRole }: {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'super_admin';
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', color: 'var(--text-secondary)',
      }}>
        Loading…
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (requiredRole === 'admin' && user.role === 'user') {
    return <Navigate to="/dashboard" replace />;
  }

  if (requiredRole === 'super_admin' && user.role !== 'super_admin') {
    return <Navigate to="/dashboard" replace />;
  }

  if (user.must_change_pw) {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

/** Redirect authenticated users away from login */
function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

/** Allow any authenticated user (even must_change_pw) — used for the change-password page */
function AuthedOnly({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
            <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />

            {/* Change password — accessible when logged in but must_change_pw */}
            <Route path="/change-password" element={<AuthedOnly><ChangePasswordPage /></AuthedOnly>} />

            {/* Protected routes inside AppShell */}
            <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
              {/* User routes */}
              <Route path="/dashboard" element={<UserDashboard />} />
              <Route path="/dashboard/my-uploads" element={<MyUploadsPage />} />

              {/* Admin routes */}
              <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/files" element={<ProtectedRoute requiredRole="admin"><AdminFilesPage /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute requiredRole="admin"><AdminUsersPage /></ProtectedRoute>} />
              <Route path="/admin/folders" element={<ProtectedRoute requiredRole="admin"><AdminFoldersPage /></ProtectedRoute>} />
              <Route path="/admin/logs" element={<ProtectedRoute requiredRole="admin"><AdminLogsPage /></ProtectedRoute>} />
              <Route path="/admin/role-recommendations" element={<ProtectedRoute requiredRole="super_admin"><RoleApprovalsPage /></ProtectedRoute>} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
