import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GitCompareArrows, RotateCcw, Search } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { VehicleCard } from '../components/VehicleCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';

interface InventoryResponse {
  items: Vehicle[];
  total: number;
  page: number;
  totalPages: number;
  brands: string[];
}

export function InventoryPage() {
  const { compareVehicleIds, language } = useApp();
  const hi = language === 'hi';
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [brand, setBrand] = useState(searchParams.get('brand') || 'all');
  const [model, setModel] = useState(searchParams.get('model') || 'all');
  const [fuel, setFuel] = useState(searchParams.get('fuel') || 'all');
  const [transmission, setTransmission] = useState(searchParams.get('transmission') || 'all');
  const [bodyType, setBodyType] = useState(searchParams.get('bodyType') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [includeSold, setIncludeSold] = useState(false);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<InventoryResponse>({
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    brands: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (brand !== 'all') qs.set('brand', brand);
    if (model !== 'all') qs.set('model', model);
    if (fuel !== 'all') qs.set('fuel', fuel);
    if (transmission !== 'all') qs.set('transmission', transmission);
    if (bodyType !== 'all') qs.set('bodyType', bodyType);
    if (minPrice) qs.set('minPrice', minPrice);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('limit', '12');
    if (includeSold) qs.set('includeSold', 'true');

    apiRequest<InventoryResponse>(`/api/public/vehicles?${qs.toString()}`)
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
  }, [search, brand, model, fuel, transmission, bodyType, minPrice, maxPrice, sort, page, includeSold]);

  const resetFilters = () => {
    setSearch('');
    setBrand('all');
    setModel('all');
    setFuel('all');
    setTransmission('all');
    setBodyType('all');
    setMinPrice('');
    setMaxPrice('');
    setSort('featured');
    setIncludeSold(false);
    setPage(1);
    setSearchParams({});
  };

  return (
    <>
      <SeoHead
        title="Pre-Owned Car Inventory in Lucknow — MT MOTORS & MT CAR DEALS"
        description="Filter pre-owned hatchbacks, sedans, SUVs, and CNG cars in Aliganj, Lucknow by brand, fuel type, transmission, and budget."
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-[#18232F]">
              {includeSold
                ? 'Sold Vehicle Archive'
                : hi
                ? 'प्री-ओन्ड कार इन्वेंट्री'
                : 'Pre-Owned Car Inventory'}
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              {data.total} {includeSold ? 'archived sold' : 'published'} catalogue{' '}
              {data.total === 1 ? 'listing' : 'listings'} · Confirm live availability with our Aliganj showroom before visiting.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setIncludeSold(false);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  !includeSold ? 'bg-white text-[#18232F] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Active Catalogue
              </button>
              <button
                type="button"
                onClick={() => {
                  setIncludeSold(true);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  includeSold ? 'bg-white text-[#18232F] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Sold Archive
              </button>
            </div>

            {compareVehicleIds.length > 0 && (
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#18232F] rounded-lg whitespace-nowrap"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>Compare ({compareVehicleIds.length})</span>
              </Link>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 bg-[#F7F8FA] border border-slate-200/90 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search inventory"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search brand, model, stock ID..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            />
          </div>

          <select
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
            className="py-2 px-3 text-sm bg-white rounded-lg border border-slate-300"
          >
            <option value="all">All Brands</option>
            {data.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by fuel"
            value={fuel}
            onChange={(e) => {
              setFuel(e.target.value);
              setPage(1);
            }}
            className="py-2 px-3 text-sm bg-white rounded-lg border border-slate-300"
          >
            <option value="all">All Fuels</option>
            <option value="Petrol">Petrol</option>
            <option value="Diesel">Diesel</option>
            <option value="CNG">CNG</option>
            <option value="Electric">Electric</option>
          </select>

          <select
            aria-label="Filter by transmission"
            value={transmission}
            onChange={(e) => {
              setTransmission(e.target.value);
              setPage(1);
            }}
            className="py-2 px-3 text-sm bg-white rounded-lg border border-slate-300"
          >
            <option value="all">All Gearboxes</option>
            <option value="Manual">Manual</option>
            <option value="Automatic">Automatic / AMT / CVT</option>
          </select>

          <select
            aria-label="Filter by budget"
            value={`${minPrice}-${maxPrice}`}
            onChange={(e) => {
              const [mn, mx] = e.target.value.split('-');
              setMinPrice(mn || '');
              setMaxPrice(mx || '');
              setPage(1);
            }}
            className="py-2 px-3 text-sm bg-white rounded-lg border border-slate-300"
          >
            <option value="-">Any Budget</option>
            <option value="-300000">Under ₹3 Lakh</option>
            <option value="300000-500000">₹3–5 Lakh</option>
            <option value="500000-800000">₹5–8 Lakh</option>
            <option value="800000-1200000">₹8–12 Lakh</option>
            <option value="1200000-2000000">₹12–20 Lakh</option>
            <option value="2000000-">Above ₹20 Lakh</option>
          </select>

          <select
            aria-label="Sort vehicles"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="py-2 px-3 text-sm bg-white rounded-lg border border-slate-300"
          >
            <option value="featured">Featured First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="year_desc">Newest Model Year</option>
            <option value="km_asc">Lowest Kilometres</option>
          </select>
        </div>

        {/* Body Type Segmented Quick Filter + Reset */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'Hatchback', 'Sedan', 'SUV', 'MPV', 'Luxury'].map((bt) => (
              <button
                key={bt}
                type="button"
                onClick={() => {
                  setBodyType(bt);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  bodyType === bt
                    ? 'bg-[#18232F] text-white border-[#18232F]'
                    : 'bg-white text-[#64748B] border-slate-200 hover:text-[#18232F]'
                }`}
              >
                {bt === 'all' ? 'All Body Types' : bt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#B51224] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Results Grid */}
        <div className="mt-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <div className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-12 text-center">
              <h2 className="font-display text-xl font-bold text-[#18232F]">
                No matching vehicles found
              </h2>
              <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
                {includeSold
                  ? 'No sold vehicles are currently archived.'
                  : 'Try widening your budget or fuel filters, or contact our Aliganj showroom to request a specific model.'}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#B51224] rounded-lg cursor-pointer"
                >
                  Clear All Filters
                </button>
                <Link
                  to="/contact"
                  className="px-4 py-2 text-sm font-medium text-[#18232F] bg-white border border-slate-300 rounded-lg"
                >
                  Request Sourcing
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.items.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </div>

        {/* Pagination */}
        {data.totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-xs font-mono text-[#64748B] px-3 tabular-nums">
              Page {page} of {data.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
