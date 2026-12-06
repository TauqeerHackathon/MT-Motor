import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ShowroomMapSection } from '../components/ShowroomMapSection';
import { TestDriveForm } from '../components/TestDriveForm';
import { VehicleCard } from '../components/VehicleCard';
import type { CampaignLandingConfig } from '../config/businessMasterData';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';
import { SellCarPage } from './SellCarPage';

export function CampaignLandingPage({ config }: { config: CampaignLandingConfig }) {
  const { siteSettings } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ limit: '18' });
    if (config.filter.maxPrice) qs.set('maxPrice', String(config.filter.maxPrice));
    if (config.filter.bodyType) qs.set('bodyType', config.filter.bodyType);
    if (config.filter.fuel) qs.set('fuel', config.filter.fuel);
    if (config.filter.transmission) qs.set('transmission', config.filter.transmission);

    apiRequest<{ items: Vehicle[] }>(`/api/public/vehicles?${qs.toString()}`)
      .then((res) => {
        if (active) setVehicles(res.items);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config]);

  if (config.filter.mode === 'sell') {
    return <SellCarPage />;
  }

  return (
    <>
      <SeoHead
        title={config.title}
        description={config.metaDescription}
        noIndex={vehicles.length === 0 && config.filter.mode !== 'test-drive'}
      />

      <section className="bg-[#FFF9F0] border-b border-[#D49A25]/30 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-[#B51224]">
            MT MOTORS &amp; MT CAR DEALS · Aliganj, Lucknow
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
            {config.headline}
          </h1>
          <p className="mt-2 text-base text-[#64748B] max-w-2xl">{config.subheadline}</p>
          <p className="mt-3 text-sm text-[#18232F] max-w-3xl leading-relaxed">
            {config.introParagraph}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={siteSettings.phoneUrl}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg"
            >
              <Phone className="h-4 w-4" />
              <span>Call {siteSettings.phone}</span>
            </a>
            <Link
              to="/inventory"
              className="px-4 py-2.5 text-sm font-medium text-[#18232F] bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Browse All Inventory
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {config.filter.mode === 'test-drive' ? (
          <div className="max-w-2xl mx-auto">
            <TestDriveForm vehicles={vehicles} />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8">
              <h2 className="font-display text-xl font-bold text-[#18232F] mb-5">
                Matching Catalogue Vehicles ({vehicles.length})
              </h2>
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-72 bg-slate-100 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : vehicles.length === 0 ? (
                <div className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-8 text-center">
                  <p className="font-display text-lg font-semibold text-[#18232F]">
                    No vehicles currently published in this exact category
                  </p>
                  <p className="mt-2 text-sm text-[#64748B]">
                    Inventory updates regularly at our Aliganj showroom. Submit a request alongside this page and our team will notify you when a matching vehicle arrives.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {vehicles.map((v) => (
                    <VehicleCard key={v.id} vehicle={v} />
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <TestDriveForm vehicles={vehicles} />
            </div>
          </div>
        )}
      </div>

      <ShowroomMapSection />
    </>
  );
}
