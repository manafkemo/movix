import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { UpdateDialog } from './components/UpdateDialog';
import { AuthProvider } from './context/AuthContext';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DriversPage } from './pages/DriversPage';
import { FinancePage } from './pages/FinancePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrdersPage } from './pages/OrdersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { UsersPage } from './pages/UsersPage';
import { RoleCode } from './types/auth';

function ProtectedShell({
  roles,
  children,
}: {
  roles?: RoleCode[];
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={roles}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <AuthProvider>
      <UpdateDialog />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          <Route
            path="/"
            element={
              <ProtectedShell>
                <DashboardPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/users"
            element={
              <ProtectedShell roles={['SUPER_ADMIN']}>
                <UsersPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/audit-logs"
            element={
              <ProtectedShell roles={['SUPER_ADMIN']}>
                <AuditLogsPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/orders"
            element={
              <ProtectedShell
                roles={['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY', 'ACCOUNTANT']}
              >
                <OrdersPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/drivers"
            element={
              <ProtectedShell roles={['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY']}>
                <DriversPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/finance"
            element={
              <ProtectedShell roles={['SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER']}>
                <FinancePage />
              </ProtectedShell>
            }
          />

          <Route
            path="/reports"
            element={
              <ProtectedShell roles={['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ACCOUNTANT']}>
                <ReportsPage />
              </ProtectedShell>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedShell roles={['SUPER_ADMIN']}>
                <SettingsPage />
              </ProtectedShell>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
