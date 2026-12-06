import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  Car,
  CloudUpload,
  DatabaseBackup,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import type { Permission } from '../types/domain';

export type AdminTabKey =
  | 'dashboard'
  | 'inventory'
  | 'imports'
  | 'media'
  | 'crm'
  | 'appointments'
  | 'acquisitions'
  | 'cms'
  | 'staff'
  | 'settings'
  | 'reports'
  | 'notifications';

interface NavDef {
  key: AdminTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
}

const ADMIN_NAV: NavDef[] = [
  { key: 'dashboard', label: 'BI Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
  { key: 'inventory', label: 'Inventory CRUD', icon: Car, permission: 'inventory:view' },
  { key: 'imports', label: 'OLX / CarWale Import', icon: CloudUpload, permission: 'import:manage' },
  { key: 'media', label: 'Media Library', icon: ImageIcon, permission: 'media:manage' },
  { key: 'crm', label: 'Customer CRM', icon: Users, permission: 'crm:view_assigned' },
  { key: 'appointments', label: 'Test Drives', icon: Calendar, permission: 'appointments:view' },
  { key: 'acquisitions', label: 'Sell / Exchange / Finance', icon: Repeat, permission: 'acquisitions:manage' },
  { key: 'cms', label: 'Website CMS', icon: FileEdit, permission: 'cms:manage' },
  { key: 'staff', label: 'Staff & RBAC', icon: Shield, permission: 'staff:manage' },
  { key: 'settings', label: 'Settings & Integrations', icon: Settings, permission: 'settings:manage' },
  { key: 'reports', label: 'Reports & Backup', icon: BarChart3, permission: 'reports:view' },
  { key: 'notifications', label: 'Notifications & Audit', icon: Bell, permission: 'dashboard:view' },
];

interface AdminShellProps {
  activeTab: AdminTabKey;
  onSelectTab: (tab: AdminTabKey) => void;
  unreadCount: number;
  children: React.ReactNode;
}

export function AdminShell({ activeTab, onSelectTab, unreadCount, children }: AdminShellProps) {
  const { auth, logoutAdmin, hasPerm, siteSettings, appMode } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter((item) => hasPerm(item.permission));
  const activeDef = visibleNav.find((n) => n.key === activeTab) || visibleNav[0];

  const renderNavLinks = (onPick?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Admin Navigation">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = item.key === activeTab;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              onSelectTab(item.key);
              onPick?.();
            }}
            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-[#B51224] text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.key === 'notifications' && unreadCount > 0 && (
              <span className="font-mono text-[11px] font-bold text-[#F4B321] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      <SeoHead
        title={`${activeDef?.label || 'Admin'} — MT MOTORS ERP`}
        description="MT MOTORS dealership management console."
        noIndex
      />
      <div className="min-h-screen flex bg-[#F7F8FA] text-[#18232F]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 bg-[#18232F] text-white border-r border-slate-800 no-print">
          <div className="h-16 px-4 flex items-center gap-2.5 border-b border-slate-800">
            <img
              src={siteSettings.branding.darkLogoUrl}
              alt="MT MOTORS"
              referrerPolicy="no-referrer"
              className="h-8 w-auto bg-white rounded p-0.5"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold truncate">{siteSettings.primaryDisplayName} ERP</p>
              <p className="text-[11px] text-slate-400 capitalize">{appMode} Mode</p>
            </div>
          </div>

          {renderNavLinks()}

          <div className="p-3 border-t border-slate-800 space-y-2 text-xs">
            <div className="px-2 py-1.5">
              <p className="font-semibold text-white truncate">{auth.user?.fullName}</p>
              <p className="text-slate-400 truncate">
                {auth.user?.role.replace(/_/g, ' ')} · {auth.user?.email}
              </p>
            </div>
            <Link
              to="/"
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Public Website</span>
            </Link>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-64 bg-[#18232F] text-white flex flex-col h-full">
              <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
                <span className="font-display text-sm font-bold">MT MOTORS ERP</span>
                <button
                  type="button"
                  aria-label="Close admin menu"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNavLinks(() => setSidebarOpen(false))}
              <div className="p-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => void logoutAdmin()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss menu backdrop"
              className="flex-1 bg-black/40"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open admin menu"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#18232F]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="text-sm text-[#64748B] truncate">
                <span>MT MOTORS ERP</span>
                <span className="mx-2">/</span>
                <span className="font-semibold text-[#18232F]">{activeDef?.label}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-xs">
              <span className="hidden sm:inline text-[#64748B]">Asia/Kolkata (IST)</span>
              <button
                type="button"
                onClick={() => onSelectTab('reports')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[#18232F] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <DatabaseBackup className="h-3.5 w-3.5" />
                <span>Reports &amp; Backup</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
