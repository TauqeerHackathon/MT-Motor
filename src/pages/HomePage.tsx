import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Heart,
  Phone,
  Search,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ShowroomMapSection } from '../components/ShowroomMapSection';
import { VehicleCard } from '../components/VehicleCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';

interface HeroSlide {
  id: string;
  kicker: string;
  headline: string;
  subheadline: string;
  description: string;
  image: string;
  imageAlt: string;
  primaryCta: { label: string; to: string };
  secondaryCta: { label: string; to: string };
  tertiaryCta?: { label: string; to: string };
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'premium-cars',
    kicker: 'MT MOTORS & MT CAR DEALS · Aliganj, Lucknow',
    headline: 'Your Next Car. Your Next Journey.',
    subheadline: 'Discover Premium Pre-Owned Cars in Lucknow.',
    description:
      'Explore cars across different brands, budgets and lifestyles with MT Motors & MT Car Deals.',
    image: '/images/hero/hero-premium-cars.jpg',
    imageAlt: 'Promotional showcase of a modern black SUV and pearl-white sedan in an architectural courtyard',
    primaryCta: { label: 'Explore Cars', to: '/inventory' },
    secondaryCta: { label: 'Sell Your Car', to: '/sell-your-car' },
    tertiaryCta: { label: 'Book a Test Drive', to: '/book-test-drive-lucknow' },
  },
  {
    id: 'budget-cars',
    kicker: 'Smart Value Across Lucknow Budgets',
    headline: 'Find a Car That Fits Your Budget',
    subheadline: 'Hatchbacks, CNG Commuters & Family Cars.',
    description:
      'Compare source-referenced hatchbacks, compact sedans, and fuel-efficient CNG vehicles with transparent showroom guidance.',
    image: '/images/hero/hero-budget-cars.jpg',
    imageAlt: 'Promotional showcase of a white compact hatchback and silver family sedan in warm daylight',
    primaryCta: { label: 'Cars Under ₹5 Lakh', to: '/cars-under-5-lakh' },
    secondaryCta: { label: 'Explore Cars', to: '/inventory' },
    tertiaryCta: { label: 'Calculate EMI', to: '/finance' },
  },
  {
    id: 'upgrade-exchange',
    kicker: 'Transparent In-Person Showroom Valuation',
    headline: 'Planning to Upgrade Your Car?',
    subheadline: 'Exchange Your Current Car at Aarohi Complex, Aliganj.',
    description:
      'Estimate your indicative upgrade difference online and schedule an in-person inspection at our Lucknow showroom.',
    image: '/images/hero/hero-exchange-upgrade.jpg',
    imageAlt: 'Promotional showcase of a compact silver hatchback alongside an executive dark SUV at golden hour',
    primaryCta: { label: 'Explore Car Exchange', to: '/exchange' },
    secondaryCta: { label: 'Sell Your Car', to: '/sell-your-car' },
    tertiaryCta: { label: 'Book a Test Drive', to: '/book-test-drive-lucknow' },
  },
];

const BUDGET_BUCKETS = [
  { label: 'Under ₹3 Lakh', caption: 'City commuters', query: 'maxPrice=300000' },
  { label: '₹3–5 Lakh', caption: 'Value hatchbacks & sedans', query: 'minPrice=300000&maxPrice=500000' },
  { label: '₹5–8 Lakh', caption: 'Compact SUVs & CNG cars', query: 'minPrice=500000&maxPrice=800000' },
  { label: '₹8–12 Lakh', caption: 'Family MPVs & mid-size', query: 'minPrice=800000&maxPrice=1200000' },
  { label: '₹12–20 Lakh', caption: 'Premium SUVs & top trims', query: 'minPrice=1200000&maxPrice=2000000' },
  { label: 'Above ₹20 Lakh', caption: 'Executive & sourcing', query: 'minPrice=2000000' },
];

type CategoryFilterKey = 'featured' | 'affordable' | 'family' | 'suv' | 'cng';

function CategorySilhouette({ kind }: { kind: string }) {
  const paths: Record<string, string> = {
    Hatchback:
      'M14 42h8c2-7 8-11 15-11s13 4 15 11h32c2-7 8-11 15-11s13 4 15 11h7c4 0 7-3 7-7v-8c0-4-3-8-7-9l-14-4-14-14c-4-4-9-6-15-6H44c-6 0-12 3-16 8L18 24l-4 3c-3 2-5 5-5 8v2c0 3 2 5 5 5z',
    Sedan:
      'M10 42h9c2-7 8-11 15-11s13 4 15 11h36c2-7 8-11 15-11s13 4 15 11h8c4 0 7-3 7-7v-6c0-4-3-7-7-8l-16-4-16-14c-4-3-9-5-15-5H48c-6 0-12 2-16 6L20 23l-9 3c-4 1-6 5-6 9v2c0 3 2 5 5 5z',
    SUV:
      'M12 42h8c2-8 8-12 16-12s14 4 16 12h32c2-8 8-12 16-12s14 4 16 12h7c4 0 7-3 7-7V25c0-4-3-8-7-9l-14-4-10-12c-3-4-8-6-14-6H36c-6 0-11 3-14 8l-8 14-5 4c-2 2-4 5-4 8v7c0 4 3 7 7 7z',
    MPV:
      'M12 42h8c2-7 8-11 15-11s13 4 15 11h36c2-7 8-11 15-11s13 4 15 11h6c4 0 7-3 7-7V23c0-5-3-9-8-10l-12-3-10-10c-3-3-8-5-14-5H34c-6 0-12 3-15 8l-8 14c-3 4-4 7-4 12v6c0 4 2 7 5 7z',
  };
  const d = paths[kind] || paths.Sedan;
  return (
    <svg viewBox="0 0 136 56" className="w-24 h-10 text-[#18232F] group-hover:text-[#B51224] transition-colors" fill="none">
      <path d={d} fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="36" cy="42" r="7.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="100" cy="42" r="7.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

const VEHICLE_TYPE_CARDS = [
  { label: 'Hatchback', shape: 'Hatchback', subtitle: 'Compact & agile', to: '/inventory?bodyType=Hatchback' },
  { label: 'Sedan', shape: 'Sedan', subtitle: 'Boot space & comfort', to: '/inventory?bodyType=Sedan' },
  { label: 'SUV', shape: 'SUV', subtitle: 'High ground clearance', to: '/inventory?bodyType=SUV' },
  { label: 'MPV', shape: 'MPV', subtitle: '7-seater family cars', to: '/inventory?bodyType=MPV' },
  { label: 'Luxury Cars', shape: 'Sedan', subtitle: 'Executive & sourcing', to: '/inventory?bodyType=Luxury' },
  { label: 'Automatic Cars', shape: 'Hatchback', subtitle: 'AMT, CVT & Auto', to: '/inventory?transmission=Automatic' },
  { label: 'CNG Cars', shape: 'Hatchback', subtitle: 'Economical city fuel', to: '/inventory?fuel=CNG' },
];

export function HomePage() {
  const {
    siteSettings,
    activeCampaigns,
    language,
    setLanguage,
    savedVehicleIds,
    compareVehicleIds,
    demoMode,
  } = useApp();
  const navigate = useNavigate();
  const hi = language === 'hi';

  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [modelsByBrand, setModelsByBrand] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  // Hero carousel state
  const [slideIdx, setSlideIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  // Search panel state
  const [brandFilter, setBrandFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState('all');
  const [budgetFilter, setBudgetFilter] = useState('');
  const [fuelFilter, setFuelFilter] = useState('all');

  // Featured section active tab
  const [activeCollection, setActiveCollection] = useState<CategoryFilterKey>('featured');

  useEffect(() => {
    let active = true;
    apiRequest<{
      items: Vehicle[];
      total: number;
      brands: string[];
      modelsByBrand?: Record<string, string[]>;
    }>('/api/public/vehicles?limit=50')
      .then((res) => {
        if (!active) return;
        setAllVehicles(res.items);
        setBrands(res.brands || []);
        setModelsByBrand(res.modelsByBrand || {});
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Optional auto-advance carousel (pauses cleanly on hover/focus/interaction)
  useEffect(() => {
    if (carouselPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

  const availableModels = useMemo(() => {
    if (brandFilter === 'all') {
      return Array.from(new Set(Object.values(modelsByBrand).flat())).sort();
    }
    return modelsByBrand[brandFilter] || [];
  }, [brandFilter, modelsByBrand]);

  const displayedVehicles = useMemo(() => {
    switch (activeCollection) {
      case 'affordable':
        return allVehicles
          .filter((v) => v.askingPrice !== null && v.askingPrice <= 575000)
          .slice(0, 8);
      case 'family':
        return allVehicles
          .filter((v) => ['MPV', 'MUV', 'Sedan', 'SUV'].includes(v.bodyType) || (v.seatingCapacity ?? 0) >= 7)
          .slice(0, 8);
      case 'suv':
        return allVehicles
          .filter((v) => v.bodyType === 'SUV' || v.bodyType === 'Compact SUV')
          .slice(0, 8);
      case 'cng':
        return allVehicles
          .filter((v) => v.fuel.toLowerCase().includes('cng'))
          .slice(0, 8);
      default: {
        const featuredList = allVehicles.filter((v) => v.featured);
        return (featuredList.length >= 6 ? featuredList : allVehicles).slice(0, 8);
      }
    }
  }, [allVehicles, activeCollection]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (brandFilter !== 'all') params.set('brand', brandFilter);
    if (modelFilter !== 'all') params.set('model', modelFilter);
    if (fuelFilter !== 'all') params.set('fuel', fuelFilter);
    if (budgetFilter) {
      const [minP, maxP] = budgetFilter.split('-');
      if (minP) params.set('minPrice', minP);
      if (maxP) params.set('maxPrice', maxP);
    }
    navigate(`/inventory${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const currentSlide = HERO_SLIDES[slideIdx];

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    name: siteSettings.businessName,
    telephone: siteSettings.phone,
    email: siteSettings.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania, Aliganj',
      addressLocality: 'Lucknow',
      addressRegion: 'Uttar Pradesh',
      postalCode: '226024',
      addressCountry: 'IN',
    },
    sameAs: [
      siteSettings.socialLinks.instagramUrl,
      siteSettings.socialLinks.olxProfileUrl,
      siteSettings.socialLinks.carwaleProfileUrl,
    ].filter(Boolean),
  };

  const serviceShowcaseCards = [
    {
      title: hi ? 'अपनी कार बेचें' : 'Sell Your Car',
      description:
        'Submit your car details online and schedule a transparent in-person inspection and offer at our Aliganj showroom.',
      image: '/images/services/sell-your-car-banner.jpg',
      alt: 'Illustrative vehicle inspection bay showcasing a clean pearl-white sedan',
      cta: 'Request Valuation',
      to: '/sell-your-car',
    },
    {
      title: hi ? 'कार एक्सचेंज' : 'Car Exchange',
      description:
        'Upgrade your existing car toward a pre-owned vehicle from our catalogue with an indicative exchange difference calculator.',
      image: '/images/services/car-exchange-banner.jpg',
      alt: 'Illustrative car exchange concept showing a compact hatchback beside an SUV',
      cta: 'Plan Upgrade',
      to: '/exchange',
    },
    {
      title: hi ? 'EMI और फाइनेंस' : 'Finance & EMI',
      description:
        'Estimate indicative monthly instalments with our reducing-balance EMI calculator and enquire about loan guidance.',
      image: '/images/services/car-finance-banner.jpg',
      alt: 'Illustrative automotive cockpit view for financing and EMI planning',
      cta: 'Calculate EMI',
      to: '/finance',
    },
    {
      title: hi ? 'टेस्ट ड्राइव बुक करें' : 'Book Test Drive',
      description:
        'Choose your preferred vehicle and IST visiting slot between 10:00 AM and 7:00 PM for direct dealership confirmation.',
      image: '/images/services/test-drive-banner.jpg',
      alt: 'Illustrative driving view for booking a showroom test drive in Lucknow',
      cta: 'Schedule Visit',
      to: '/book-test-drive-lucknow',
    },
  ];

  return (
    <>
      <SeoHead
        title="MT MOTORS & MT CAR DEALS — Pre-Owned Cars in Aliganj, Lucknow"
        description="Explore source-referenced pre-owned SUVs, hatchbacks, sedans, MPVs, and CNG cars in Aliganj, Lucknow with MT MOTORS & MT CAR DEALS."
        structuredData={structuredData}
      />

      {/* Compact Utility & Client Preview Strip */}
      <div className="bg-[#FFF9F0] border-b border-[#D49A25]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#18232F]">
              Aarohi Complex, Sector H, Purania, Aliganj, Lucknow
            </span>
            <span aria-hidden="true">·</span>
            <a
              href={siteSettings.phoneUrl}
              className="font-mono font-semibold text-[#B51224] hover:underline tabular-nums inline-flex items-center gap-1"
            >
              <Phone className="h-3 w-3" />
              <span>{siteSettings.phone}</span>
            </a>
            {demoMode && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline text-[#64748B]">
                  Client Preview · Availability confirmed directly at showroom
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/saved"
              className="inline-flex items-center gap-1 hover:text-[#18232F] whitespace-nowrap"
            >
              <Heart className="h-3.5 w-3.5" />
              <span>
                {hi ? 'सेव्ड' : 'Saved'} ({savedVehicleIds.length})
              </span>
            </Link>
            <Link
              to="/compare"
              className="inline-flex items-center gap-1 hover:text-[#18232F] whitespace-nowrap"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>
                {hi ? 'तुलना' : 'Compare'} ({compareVehicleIds.length})
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              className="font-semibold text-[#B51224] hover:text-[#8F1020] cursor-pointer whitespace-nowrap"
            >
              {language === 'en' ? 'हिन्दी' : 'English'}
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: Cinematic 3-Slide Automotive Hero Carousel */}
      <section
        aria-label="Featured Dealership Showcase"
        onMouseEnter={() => setCarouselPaused(true)}
        onMouseLeave={() => setCarouselPaused(false)}
        onFocus={() => setCarouselPaused(true)}
        onBlur={() => setCarouselPaused(false)}
        className="relative bg-[#18232F] text-white overflow-hidden"
      >
        <div className="relative min-h-[470px] sm:min-h-[520px] lg:min-h-[560px] flex items-center">
          {/* Background Promotional Automotive Photography with Measured Scrim */}
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.id}
              aria-hidden={idx !== slideIdx}
              className={`absolute inset-0 transition-opacity duration-500 ${
                idx === slideIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <img
                src={slide.image}
                alt={slide.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#18232F]/92 via-[#18232F]/68 to-[#18232F]/25" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#18232F]/80 via-transparent to-black/20" />
            </div>
          ))}

          {/* Hero Copy & CTAs */}
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#F4B321] tracking-wide">
                {currentSlide.kicker}
              </p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                {currentSlide.headline}
              </h1>
              <p className="mt-3 font-display text-lg sm:text-xl font-semibold text-[#FFF9F0]">
                {currentSlide.subheadline}
              </p>
              <p className="mt-2.5 text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                {currentSlide.description}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={currentSlide.primaryCta.to}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>{currentSlide.primaryCta.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={currentSlide.secondaryCta.to}
                  className="inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-[#18232F] bg-white hover:bg-[#FFF9F0] rounded-lg transition-colors whitespace-nowrap"
                >
                  {currentSlide.secondaryCta.label}
                </Link>
                {currentSlide.tertiaryCta && (
                  <Link
                    to={currentSlide.tertiaryCta.to}
                    className="inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-[#F4B321] hover:text-white border border-[#F4B321]/50 hover:border-white/60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {currentSlide.tertiaryCta.label}
                  </Link>
                )}
              </div>
            </div>

            {/* Carousel Controls + Honest Promotional Attribution */}
            <div className="mt-10 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous hero slide"
                  onClick={() => {
                    setCarouselPaused(true);
                    setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
                  }}
                  className="h-9 w-9 rounded-lg border border-white/25 bg-black/25 hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next hero slide"
                  onClick={() => {
                    setCarouselPaused(true);
                    setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);
                  }}
                  className="h-9 w-9 rounded-lg border border-white/25 bg-black/25 hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2 ml-1" role="tablist" aria-label="Hero slide selection">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === slideIdx}
                      aria-label={`Slide ${idx + 1}: ${s.headline}`}
                      onClick={() => {
                        setCarouselPaused(true);
                        setSlideIdx(idx);
                      }}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === slideIdx ? 'w-7 bg-[#F4B321]' : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-slate-300/90">
                Promotional automotive imagery · Not actual MT Motors showroom premises
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Functional Vehicle Search Panel (Brand, Model, Budget, Fuel, Search Cars) */}
      <section aria-label="Search Pre-Owned Vehicles" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-20">
        <form
          onSubmit={handleQuickSearch}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label htmlFor="hero-brand" className="block text-xs font-semibold text-[#18232F] mb-1.5">
              Brand
            </label>
            <select
              id="hero-brand"
              value={brandFilter}
              onChange={(e) => {
                setBrandFilter(e.target.value);
                setModelFilter('all');
              }}
              className="w-full py-2.5 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            >
              <option value="all">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hero-model" className="block text-xs font-semibold text-[#18232F] mb-1.5">
              Model
            </label>
            <select
              id="hero-model"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="w-full py-2.5 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            >
              <option value="all">All Models</option>
              {availableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hero-budget" className="block text-xs font-semibold text-[#18232F] mb-1.5">
              Budget
            </label>
            <select
              id="hero-budget"
              value={budgetFilter}
              onChange={(e) => setBudgetFilter(e.target.value)}
              className="w-full py-2.5 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            >
              <option value="">Any Budget</option>
              <option value="0-300000">Under ₹3 Lakh</option>
              <option value="300000-500000">₹3–5 Lakh</option>
              <option value="500000-800000">₹5–8 Lakh</option>
              <option value="800000-1200000">₹8–12 Lakh</option>
              <option value="1200000-2000000">₹12–20 Lakh</option>
              <option value="2000000-">Above ₹20 Lakh</option>
            </select>
          </div>

          <div>
            <label htmlFor="hero-fuel" className="block text-xs font-semibold text-[#18232F] mb-1.5">
              Fuel
            </label>
            <select
              id="hero-fuel"
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value)}
              className="w-full py-2.5 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            >
              <option value="all">All Fuels</option>
              <option value="Petrol">Petrol</option>
              <option value="Diesel">Diesel</option>
              <option value="CNG">CNG</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-5 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>Search Cars</span>
          </button>
        </form>
      </section>

      {/* Section 2: Featured Pre-Owned Inventory with Interactive Category Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
          <div>
            <p className="text-xs font-semibold text-[#B51224]">
              Source-Referenced Lucknow Catalogue ({allVehicles.length} Primary Listings)
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#18232F]">
              {hi ? 'प्रमुख प्री-ओन्ड कारें' : 'Featured Pre-Owned Cars'}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-2xl">
              Click any vehicle to inspect full specifications, available gallery photos, EMI calculator, and original marketplace reference.
            </p>
          </div>

          <Link
            to="/inventory"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B51224] hover:text-[#8F1020] whitespace-nowrap shrink-0"
          >
            <span>{hi ? 'सभी कारें देखें' : 'View Full Inventory'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pb-6 border-b border-slate-200/80 mb-7">
          {(
            [
              ['featured', 'Featured Cars'],
              ['affordable', 'Affordable Cars'],
              ['family', 'Family Cars'],
              ['suv', 'Popular SUVs'],
              ['cng', 'CNG Cars'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCollection(key)}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeCollection === key
                  ? 'bg-[#18232F] text-white'
                  : 'bg-[#F7F8FA] text-[#64748B] hover:text-[#18232F] hover:bg-slate-200/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : displayedVehicles.length === 0 ? (
          <div className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#18232F]">
              No source-referenced cars currently match this category
            </p>
            <p className="mt-1 text-sm text-[#64748B]">
              Browse the full catalogue or contact our Aliganj showroom on {siteSettings.phone}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {displayedVehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Shop by Budget & Shop by Vehicle Type */}
      <section className="bg-[#FFF9F0]/65 border-y border-[#D49A25]/25 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Shop by Budget */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#18232F]">
                  Shop by Budget
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Filter pre-owned vehicles in Lucknow by advertised price range.
                </p>
              </div>
              <Link
                to="/inventory"
                className="text-xs font-semibold text-[#B51224] hover:underline whitespace-nowrap"
              >
                See all price tiers
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {BUDGET_BUCKETS.map((b) => (
                <Link
                  key={b.label}
                  to={`/inventory?${b.query}`}
                  className="group bg-white border border-slate-200/90 hover:border-[#B51224] rounded-xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm flex flex-col justify-between"
                >
                  <p className="font-mono text-base font-bold text-[#18232F] group-hover:text-[#B51224] tabular-nums">
                    {b.label}
                  </p>
                  <p className="mt-1.5 text-xs text-[#64748B]">{b.caption}</p>
                </Link>
              ))}
            </div>
          </div>

          {/* Shop by Vehicle Type */}
          <div>
            <div className="mb-6">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#18232F]">
                Shop by Car Type
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Category illustrations are promotional references · Clicking any category applies live inventory filters.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3.5">
              {VEHICLE_TYPE_CARDS.map((cat) => (
                <Link
                  key={cat.label}
                  to={cat.to}
                  className="group bg-white border border-slate-200/90 hover:border-[#B51224] rounded-xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm flex flex-col items-center text-center"
                >
                  <CategorySilhouette kind={cat.shape} />
                  <p className="mt-2.5 font-display text-sm font-bold text-[#18232F] group-hover:text-[#B51224]">
                    {cat.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">{cat.subtitle}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Visual Dealership Services */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#18232F]">
                {hi ? 'हमारी सेवाएं' : 'Dealership Services in Lucknow'}
              </h2>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Direct showroom support for selling, exchanging, financing, and test-driving pre-owned cars at Aarohi Complex, Aliganj.
              </p>
            </div>
            <p className="text-[11px] text-[#64748B]">Illustrative automotive service photography</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {serviceShowcaseCards.map((srv) => (
              <Link
                key={srv.to}
                to={srv.to}
                className="group bg-white border border-slate-200/90 rounded-xl overflow-hidden hover:shadow-md transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  <img
                    src={srv.image}
                    alt={srv.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                </div>
                <div className="p-5 flex flex-1 flex-col">
                  <h3 className="font-display text-lg font-bold text-[#18232F] group-hover:text-[#B51224] transition-colors">
                    {srv.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                    {srv.description}
                  </p>
                  <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B51224]">
                    <span>{srv.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {activeCampaigns.length > 0 && (
            <div className="mt-10 bg-[#18232F] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-[#D49A25]/40">
              <div>
                <p className="text-xs font-semibold text-[#F4B321]">
                  {activeCampaigns[0].occasion}
                </p>
                <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold">
                  {activeCampaigns[0].headline}
                </h3>
                <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
                  {activeCampaigns[0].supportingText}
                </p>
              </div>
              <Link
                to={activeCampaigns[0].targetPath || '/book-test-drive-lucknow'}
                className="px-5 py-2.5 text-sm font-semibold text-[#18232F] bg-[#F4B321] hover:bg-[#D49A25] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {activeCampaigns[0].ctaLabel}
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Section 5: Showroom Map & Directions */}
      <ShowroomMapSection />
    </>
  );
}
