import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { DateRangePreset } from '../utils/domainLogic';

interface DashboardData {
  timezone: string;
  range: string;
  metrics: {
    totalInventory: number;
    availableVehicles: number;
    unconfirmedVehicles: number;
    reservedVehicles: number;
    soldVehicles: number;
    draftVehicles: number;
    pendingVerification: number;
    missingMediaVehicles: number;
    totalLeads: number;
    newLeads: number;
    contactedLeads: number;
    interestedLeads: number;
    pendingCallbacks: number;
    todaysAppointments: number;
    upcomingTestDrives: number;
    sellCarRequests: number;
    exchangeEnquiries: number;
    financeEnquiries: number;
    convertedLeads: number;
    conversionRate: number;
  };
  charts: {
    monthlyEnquiries: Array<{ name: string; count: number }>;
    leadsBySource: Array<{ name: string; count: number }>;
    inventoryByBrand: Array<{ name: string; count: number }>;
    inventoryByCategory: Array<{ name: string; count: number }>;
    inventoryByFuel: Array<{ name: string; count: number }>;
    priceDistribution: Array<{ name: string; count: number }>;
    leadFunnel: Array<{ name: string; count: number }>;
    mostViewedCars: Array<{ name: string; views: number; stockId: string }>;
    staffPerformance: Array<{
      name: string;
      role: string;
      assigned: number;
      contacted: number;
      converted: number;
      appointments: number;
    }>;
  };
  integrationsStatus: {
    firebaseConfigured: boolean;
    cloudStorageConfigured: boolean;
    metaPixelConfigured: boolean;
    ga4Configured: boolean;
    emailProviderConfigured: boolean;
    whatsappBusinessApiConfigured: boolean;
  };
  appMode: string;
}

export function AdminDashboardView() {
  const { auth } = useApp();
  const [range, setRange] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams({ range });
    if (range === 'custom' && customStart) qs.set('start', customStart);
    if (range === 'custom' && customEnd) qs.set('end', customEnd);

    apiRequest<DashboardData>(`/api/admin/dashboard?${qs.toString()}`, { token: auth.token })
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auth.token, range, customStart, customEnd]);

  if (loading && !data) {
    return <div className="h-72 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-[#64748B]">
        Unable to load dashboard metrics.
      </div>
    );
  }

  const m = data.metrics;
  const kpiCards = [
    { label: 'Total Inventory Records', value: m.totalInventory, sub: `${m.availableVehicles} confirmed · ${m.unconfirmedVehicles} unconfirmed` },
    { label: 'Reserved / Sold', value: `${m.reservedVehicles} / ${m.soldVehicles}`, sub: `${m.draftVehicles} drafts · ${m.pendingVerification} pending review` },
    { label: 'Total Customer Leads', value: m.totalLeads, sub: `${m.newLeads} new · ${m.pendingCallbacks} callbacks` },
    { label: 'Conversion Rate', value: `${m.conversionRate}%`, sub: `${m.convertedLeads} converted · ${m.interestedLeads} interested` },
    { label: "Today's Appointments", value: m.todaysAppointments, sub: `${m.upcomingTestDrives} upcoming test drives (IST)` },
    { label: 'Acquisitions & Finance', value: m.sellCarRequests + m.exchangeEnquiries + m.financeEnquiries, sub: `${m.sellCarRequests} sell · ${m.exchangeEnquiries} exchange · ${m.financeEnquiries} finance` },
  ];

  return (
    <div className="space-y-6">
      {/* Header + IST Date Range Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            Dealership Business Intelligence
          </h1>
          <p className="text-xs text-[#64748B]">
            Live metrics computed from persisted database records in Asia/Kolkata timezone. Zero fabricated sales figures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date range preset"
            value={range}
            onChange={(e) => setRange(e.target.value as DateRangePreset)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Time</option>
            <option value="today">Today (IST)</option>
            <option value="yesterday">Yesterday</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="current_month">Current Month</option>
            <option value="previous_month">Previous Month</option>
            <option value="custom">Custom Range</option>
          </select>
          {range === 'custom' && (
            <>
              <input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
              />
            </>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-[#64748B]">{k.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#18232F] tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs text-[#64748B] tabular-nums">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F]">Inventory by Brand</h2>
          <p className="text-xs text-[#64748B] mb-4">All active non-deleted inventory &amp; reference records</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.inventoryByBrand} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#B51224" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F]">Vehicle Price Distribution (INR)</h2>
          <p className="text-xs text-[#64748B] mb-4">Across asking price tiers</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.priceDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#D49A25" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F]">Lead Conversion Funnel</h2>
          <p className="text-xs text-[#64748B] mb-4">Based on persisted customer leads in selected range</p>
          {m.totalLeads === 0 ? (
            <div className="h-56 flex items-center justify-center text-center text-xs text-[#64748B] bg-[#F7F8FA] rounded-lg">
              No customer leads recorded in this date range yet. Submit an enquiry or import leads to populate funnel analytics.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.leadFunnel} margin={{ top: 8, right: 12, left: -16, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#18232F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F]">Inventory by Fuel &amp; Category</h2>
          <p className="text-xs text-[#64748B] mb-4">Fuel mix across active catalogue</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.inventoryByFuel} margin={{ top: 8, right: 12, left: -16, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#15803D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Staff Performance & Most Viewed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F] mb-3">Staff Activity Summary</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[#64748B]">
                  <th className="py-2 pr-3">Staff</th>
                  <th className="py-2 px-2 text-right">Assigned</th>
                  <th className="py-2 px-2 text-right">Contacted</th>
                  <th className="py-2 px-2 text-right">Converted</th>
                  <th className="py-2 pl-2 text-right">Appts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.charts.staffPerformance.map((sp) => (
                  <tr key={sp.name}>
                    <td className="py-2.5 pr-3 font-medium text-[#18232F]">
                      {sp.name} <span className="text-[#64748B]">· {sp.role.replace(/_/g, ' ')}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{sp.assigned}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{sp.contacted}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{sp.converted}</td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums">{sp.appointments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F] mb-3">
            External Infrastructure &amp; Most Viewed Cars
          </h2>
          <div className="space-y-2 text-xs">
            <p className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-[#64748B]">Database Engine</span>
              <span className="font-medium text-[#18232F]">
                {data.integrationsStatus.firebaseConfigured
                  ? 'Cloud Firestore (Connected)'
                  : 'Persistent Local Server Store (Firebase Pending)'}
              </span>
            </p>
            <p className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-[#64748B]">Media Storage</span>
              <span className="font-medium text-[#18232F]">
                {data.integrationsStatus.cloudStorageConfigured
                  ? 'Cloud Storage Configured'
                  : 'Local Server /uploads (Cloud Storage Pending)'}
              </span>
            </p>
            <p className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-[#64748B]">Meta Pixel / GA4 / Email / WhatsApp API</span>
              <span className="font-medium text-[#64748B]">
                {data.integrationsStatus.metaPixelConfigured || data.integrationsStatus.ga4Configured
                  ? 'Partially Configured'
                  : 'Pending External Credentials'}
              </span>
            </p>
          </div>

          <h3 className="mt-4 text-xs font-semibold text-[#64748B]">Most Viewed Catalogue Pages</h3>
          {data.charts.mostViewedCars.length === 0 ? (
            <p className="mt-2 text-xs text-[#64748B]">No vehicle detail views recorded yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {data.charts.mostViewedCars.map((c) => (
                <li key={c.stockId} className="flex justify-between">
                  <span className="truncate pr-2">{c.name}</span>
                  <span className="font-mono font-semibold tabular-nums">{c.views} views</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
