import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { NotificationRecord } from '../types/domain';
import { AdminAcquisitionsView, AdminAppointmentsView } from './AdminAppointmentsAndAcquisitions';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminCmsAndCampaignsView } from './AdminCmsAndCampaignsView';
import { AdminCrmView } from './AdminCrmView';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminImportView } from './AdminImportView';
import { AdminInventoryView } from './AdminInventoryView';
import { AdminMediaView } from './AdminMediaView';
import { AdminNotificationsAuditView, AdminReportsBackupView } from './AdminReportsAndAuditView';
import { AdminShell, type AdminTabKey } from './AdminShell';
import { AdminSettingsView, AdminStaffView } from './AdminStaffAndSettingsView';

export function AdminPortal() {
  const { auth } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(async () => {
    if (!auth.token) return;
    try {
      const res = await apiRequest<{ items: NotificationRecord[] }>('/api/admin/notifications', {
        token: auth.token,
      });
      setUnreadCount(res.items.filter((n) => n.status === 'unread').length);
    } catch {
      // Ignore transient poll errors
    }
  }, [auth.token]);

  useEffect(() => {
    void loadUnread();
  }, [loadUnread, activeTab]);

  if (!auth.token || !auth.user) {
    return <AdminAuthScreen />;
  }

  return (
    <AdminShell activeTab={activeTab} onSelectTab={setActiveTab} unreadCount={unreadCount}>
      {activeTab === 'dashboard' && <AdminDashboardView />}
      {activeTab === 'inventory' && <AdminInventoryView />}
      {activeTab === 'imports' && <AdminImportView />}
      {activeTab === 'media' && <AdminMediaView />}
      {activeTab === 'crm' && <AdminCrmView />}
      {activeTab === 'appointments' && <AdminAppointmentsView />}
      {activeTab === 'acquisitions' && <AdminAcquisitionsView />}
      {activeTab === 'cms' && <AdminCmsAndCampaignsView />}
      {activeTab === 'staff' && <AdminStaffView />}
      {activeTab === 'settings' && <AdminSettingsView />}
      {activeTab === 'reports' && <AdminReportsBackupView />}
      {activeTab === 'notifications' && (
        <AdminNotificationsAuditView onMarkedRead={() => void loadUnread()} />
      )}
    </AdminShell>
  );
}
