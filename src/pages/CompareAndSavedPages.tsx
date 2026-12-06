import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { VehicleCard } from '../components/VehicleCard';
import { VehiclePhotoFrame } from '../components/VehiclePhotoFrame';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';
import { formatINR, formatKilometres } from '../utils/domainLogic';

export function ComparePage() {
  const { compareVehicleIds, toggleCompareVehicle, clearCompareVehicles } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  useEffect(() => {
    apiRequest<{ items: Vehicle[] }>('/api/public/vehicles?limit=50')
      .then((res) => {
        setVehicles(res.items.filter((v) => compareVehicleIds.includes(v.id)));
      })
      .catch(() => {});
  }, [compareVehicleIds]);

  return (
    <>
      <SeoHead
        title="Compare Pre-Owned Cars — MT MOTORS Lucknow"
        description="Compare specifications, fuel type, transmission, kilometres, and pricing side by side at MT MOTORS."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-[#18232F]">Compare Vehicles</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Compare up to 3 pre-owned vehicles side by side.
            </p>
          </div>
          {vehicles.length > 0 && (
            <button
              type="button"
              onClick={clearCompareVehicles}
              className="px-3.5 py-2 text-xs font-medium text-[#B51224] border border-[#B51224]/30 rounded-lg hover:bg-[#FFF9F0] cursor-pointer"
            >
              Clear Comparison
            </button>
          )}
        </div>

        {vehicles.length === 0 ? (
          <div className="mt-8 bg-[#F7F8FA] border border-slate-200 rounded-xl p-12 text-center">
            <p className="font-display text-lg font-semibold text-[#18232F]">
              No vehicles selected for comparison
            </p>
            <p className="mt-1 text-sm text-[#64748B]">
              Click “Compare” on any vehicle card in our inventory to compare specs here.
            </p>
            <Link
              to="/inventory"
              className="mt-5 inline-flex px-5 py-2.5 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
            >
              Browse Inventory
            </Link>
          </div>
        ) : (
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse bg-white border border-slate-200 rounded-xl overflow-hidden text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F7F8FA]">
                  <th className="p-4 text-left font-semibold text-[#64748B] w-44">Specification</th>
                  {vehicles.map((v) => (
                    <th key={v.id} className="p-4 text-left align-top">
                      <VehiclePhotoFrame vehicle={v} aspectClass="aspect-[16/10]" />
                      <div className="mt-3 flex items-start justify-between gap-2">
                        <Link
                          to={`/vehicle/${v.slug}`}
                          className="font-display font-bold text-[#18232F] hover:text-[#B51224]"
                        >
                          {v.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleCompareVehicle(v.id)}
                          aria-label={`Remove ${v.title} from comparison`}
                          className="text-[#64748B] hover:text-[#B51224] p-1 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ['Asking Price', (v: Vehicle) => formatINR(v.askingPrice, v.priceOnRequest)],
                  ['Model Year', (v: Vehicle) => String(v.manufacturingYear ?? 'Not confirmed')],
                  ['Body Type', (v: Vehicle) => v.bodyType],
                  ['Fuel Type', (v: Vehicle) => v.fuel],
                  ['Transmission', (v: Vehicle) => v.transmission],
                  ['Kilometres', (v: Vehicle) => formatKilometres(v.kilometres)],
                  ['Colour', (v: Vehicle) => v.colour || 'Not confirmed'],
                  ['Ownership', (v: Vehicle) => v.ownershipCount || 'Confirm at showroom'],
                  ['Availability', (v: Vehicle) => v.availabilityStatus],
                ].map(([label, getter]) => (
                  <tr key={label as string}>
                    <td className="p-4 font-medium text-[#64748B]">{label as string}</td>
                    {vehicles.map((v) => (
                      <td key={v.id} className="p-4 font-mono tabular-nums text-[#18232F]">
                        {(getter as (v: Vehicle) => string)(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export function SavedCarsPage() {
  const { savedVehicleIds } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  useEffect(() => {
    apiRequest<{ items: Vehicle[] }>('/api/public/vehicles?limit=50')
      .then((res) => {
        setVehicles(res.items.filter((v) => savedVehicleIds.includes(v.id)));
      })
      .catch(() => {});
  }, [savedVehicleIds]);

  return (
    <>
      <SeoHead
        title="Saved Cars — MT MOTORS Lucknow"
        description="Your shortlisted pre-owned vehicles at MT MOTORS & MT CAR DEALS."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="font-display text-3xl font-extrabold text-[#18232F]">Saved Vehicles</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Shortlist cars you plan to inspect at our Aliganj showroom.
        </p>

        {vehicles.length === 0 ? (
          <div className="mt-8 bg-[#F7F8FA] border border-slate-200 rounded-xl p-12 text-center">
            <p className="font-display text-lg font-semibold text-[#18232F]">No saved cars yet</p>
            <Link
              to="/inventory"
              className="mt-5 inline-flex px-5 py-2.5 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
            >
              Explore Inventory
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
