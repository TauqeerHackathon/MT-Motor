import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type {
  AppointmentStatus,
  ExchangeRequest,
  FinanceRequest,
  SellCarRequest,
  StaffProfile,
  TestDriveAppointment,
} from '../types/domain';
import { formatINR } from '../utils/domainLogic';

export function AdminAppointmentsView() {
  const { auth, allowedTimeSlots } = useApp();
  const [appointments, setAppointments] = useState<TestDriveAppointment[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [aRes, sRes] = await Promise.all([
      apiRequest<{ items: TestDriveAppointment[] }>('/api/admin/appointments', { token: auth.token }),
      apiRequest<{ items: StaffProfile[] }>('/api/admin/staff', { token: auth.token }),
    ]);
    setAppointments(aRes.items);
    setStaff(sRes.items);
  }, [auth.token]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAppt = async (id: string, patch: Record<string, unknown>) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        token: auth.token,
        body: patch,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update appointment.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#18232F]">
          Test Drive &amp; Showroom Appointments (IST)
        </h1>
        <p className="text-xs text-[#64748B]">
          Server-side double-booking conflict validation protects vehicle and showroom hourly slot capacity.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-[#B51224]">{error}</div>
      )}

      {appointments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-[#64748B]">
          No test-drive requests submitted yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-xs text-left">
              <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
                <tr>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Vehicle</th>
                  <th className="p-3">Date &amp; Slot (IST)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Assigned Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3">
                      <p className="font-semibold text-[#18232F]">{a.customerName}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">{a.customerPhone}</p>
                    </td>
                    <td className="p-3 text-[#18232F]">{a.vehicleTitle}</td>
                    <td className="p-3 font-mono tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#B51224]" />
                        <span>{a.preferredDate}</span>
                        <select
                          aria-label={`Time slot for ${a.customerName}`}
                          value={a.preferredTimeSlot}
                          onChange={(e) =>
                            void updateAppt(a.id, {
                              preferredTimeSlot: e.target.value,
                              status: a.status === 'confirmed' ? 'rescheduled' : a.status,
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs"
                        >
                          {allowedTimeSlots.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Appointment status for ${a.customerName}`}
                        value={a.status}
                        onChange={(e) => void updateAppt(a.id, { status: e.target.value as AppointmentStatus })}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs capitalize"
                      >
                        {['requested', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'no_show'].map((st) => (
                          <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Assign staff for ${a.customerName}`}
                        value={a.assignedStaffId || ''}
                        onChange={(e) => void updateAppt(a.id, { assignedStaffId: e.target.value || null })}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {staff.filter((s) => s.active).map((s) => (
                          <option key={s.id} value={s.id}>{s.fullName}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminAcquisitionsView() {
  const { auth } = useApp();
  const [subTab, setSubTab] = useState<'sell' | 'exchange' | 'finance'>('sell');
  const [sellRequests, setSellRequests] = useState<SellCarRequest[]>([]);
  const [exchangeRequests, setExchangeRequests] = useState<ExchangeRequest[]>([]);
  const [financeRequests, setFinanceRequests] = useState<FinanceRequest[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{
      sellRequests: SellCarRequest[];
      exchangeRequests: ExchangeRequest[];
      financeRequests: FinanceRequest[];
    }>('/api/admin/acquisitions', { token: auth.token });
    setSellRequests(res.sellRequests);
    setExchangeRequests(res.exchangeRequests);
    setFinanceRequests(res.financeRequests);
  }, [auth.token]);

  useEffect(() => {
    void load();
  }, [load]);

  const convertSellToDraft = async (id: string) => {
    setNotice(null);
    const res = await apiRequest<{ vehicle: { stockId: string; title: string } }>(
      `/api/admin/sell-requests/${id}/convert-to-draft`,
      { method: 'POST', token: auth.token }
    );
    setNotice(`Converted acquired vehicle into Inventory Draft ${res.vehicle.stockId} (${res.vehicle.title}).`);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            Sell Car, Exchange &amp; Finance Requests
          </h1>
          <p className="text-xs text-[#64748B]">
            Track inspections, enter dealer-proposed valuations, and convert approved acquisitions directly into Inventory Drafts.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setSubTab('sell')}
            className={`px-3 py-1.5 rounded cursor-pointer ${subTab === 'sell' ? 'bg-white font-semibold' : 'text-[#64748B]'}`}
          >
            Sell Car ({sellRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('exchange')}
            className={`px-3 py-1.5 rounded cursor-pointer ${subTab === 'exchange' ? 'bg-white font-semibold' : 'text-[#64748B]'}`}
          >
            Exchange ({exchangeRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('finance')}
            className={`px-3 py-1.5 rounded cursor-pointer ${subTab === 'finance' ? 'bg-white font-semibold' : 'text-[#64748B]'}`}
          >
            Finance ({financeRequests.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {subTab === 'sell' && (
        <div className="space-y-3">
          {sellRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-[#64748B]">
              No Sell Your Car requests submitted yet.
            </div>
          ) : (
            sellRequests.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold text-[#18232F]">
                    {r.manufacturingYear} {r.brand} {r.model} {r.variant || ''}
                  </p>
                  <p className="text-[#64748B]">
                    Owner: <strong className="text-[#18232F]">{r.customerName}</strong> ({r.phone}) · {r.fuel} · {r.transmission} · {r.kilometres.toLocaleString('en-IN')} km
                  </p>
                  <p className="text-[#64748B]">
                    Expected: <span className="font-mono">{formatINR(r.expectedPrice)}</span> · Condition: {r.vehicleCondition}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Sell request status ${r.id}`}
                    value={r.status}
                    onChange={(e) =>
                      void apiRequest(`/api/admin/sell-requests/${r.id}`, {
                        method: 'PATCH',
                        token: auth.token,
                        body: { status: e.target.value },
                      }).then(load)
                    }
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {[
                      'new_request',
                      'contacted',
                      'assessment_scheduled',
                      'inspected',
                      'offer_proposed',
                      'accepted',
                      'rejected',
                      'completed',
                    ].map((s) => (
                      <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                    ))}
                  </select>

                  {!r.convertedVehicleId ? (
                    <button
                      type="button"
                      onClick={() => void convertSellToDraft(r.id)}
                      className="px-3 py-1.5 rounded bg-[#B51224] text-white font-semibold cursor-pointer"
                    >
                      Convert to Inventory Draft
                    </button>
                  ) : (
                    <span className="text-[#15803D] font-medium">Converted to Draft</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'exchange' && (
        <div className="space-y-3">
          {exchangeRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-[#64748B]">
              No car exchange requests submitted yet.
            </div>
          ) : (
            exchangeRequests.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold text-[#18232F]">
                    {r.existingYear} {r.existingBrand} {r.existingModel} → {r.desiredVehicleTitle}
                  </p>
                  <p className="text-[#64748B]">
                    {r.customerName} ({r.phone}) · Expected Trade-In: {formatINR(r.expectedExchangeValue)}
                  </p>
                </div>
                <select
                  value={r.status}
                  onChange={(e) =>
                    void apiRequest(`/api/admin/exchange-requests/${r.id}`, {
                      method: 'PATCH',
                      token: auth.token,
                      body: { status: e.target.value },
                    }).then(load)
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {['new_request', 'contacted', 'inspection_scheduled', 'inspected', 'offer_proposed', 'converted', 'closed'].map(
                    (s) => (
                      <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                    )
                  )}
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'finance' && (
        <div className="space-y-3">
          {financeRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-[#64748B]">
              No finance enquiries submitted yet.
            </div>
          ) : (
            financeRequests.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold text-[#18232F]">
                    {r.customerName} ({r.phone}) · {r.interestedVehicleTitle}
                  </p>
                  <p className="font-mono text-[#64748B] tabular-nums">
                    Loan {formatINR(r.estimatedLoanAmount)} · {r.loanTenureMonths}m @ {r.illustrativeInterestRate}% · Est. EMI {formatINR(r.estimatedEmi)}/mo
                  </p>
                </div>
                <select
                  value={r.status}
                  onChange={(e) =>
                    void apiRequest(`/api/admin/finance-requests/${r.id}`, {
                      method: 'PATCH',
                      token: auth.token,
                      body: { status: e.target.value },
                    }).then(load)
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {['new', 'contacted', 'follow_up', 'in_discussion', 'closed'].map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
