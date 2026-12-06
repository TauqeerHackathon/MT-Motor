import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Phone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CAMPAIGN_LANDING_PAGES } from '../config/businessMasterData';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const {
    siteSettings,
    cms,
    language,
    setLanguage,
    savedVehicleIds,
    compareVehicleIds,
    demoMode,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const hi = language === 'hi';

  const navLinks = [
    { to: '/inventory', label: hi ? 'कारें देखें' : 'Inventory' },
    { to: '/sell-your-car', label: hi ? 'कार बेचें' : 'Sell Car' },
    { to: '/exchange', label: hi ? 'एक्सचेंज' : 'Exchange' },
    { to: '/finance', label: hi ? 'EMI और फाइनेंस' : 'Finance' },
    { to: '/contact', label: hi ? 'संपर्क' : 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#18232F]">
      {/* Strict 3-Zone Top Bar Contract (Brand Logo + Full Name — 5 Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[76px] flex items-center justify-between gap-4 xl:gap-8">
          {/* Zone 1: Uploaded Emblem (56px desktop / 40px mobile) + Full Company Name */}
          <Link
            to="/"
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B51224] rounded"
          >
            <img
              src={siteSettings.branding.mainLogoUrl}
              alt="MT MOTORS & MT CAR DEALS Emblem"
              referrerPolicy="no-referrer"
              className="h-10 lg:h-14 w-auto object-contain shrink-0"
            />
            <span className="font-display text-xs sm:text-sm xl:text-base font-extrabold tracking-tight text-[#18232F] whitespace-nowrap">
              {siteSettings.businessName}
            </span>
          </Link>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#64748B]"
          >
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[#B51224] border-[#B51224]'
                      : 'border-transparent hover:text-[#18232F] hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/book-test-drive-lucknow"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {hi ? 'टेस्ट ड्राइव बुक करें' : 'Book Test Drive'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-slate-200 text-[#18232F] hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#18232F] hover:bg-[#FFF9F0]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <Link
                to="/saved"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 text-xs font-medium text-[#18232F] bg-[#F7F8FA] rounded-lg"
              >
                {hi ? 'सेव्ड कारें' : 'Saved'} ({savedVehicleIds.length})
              </Link>
              <Link
                to="/compare"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 text-xs font-medium text-[#18232F] bg-[#F7F8FA] rounded-lg"
              >
                {hi ? 'तुलना' : 'Compare'} ({compareVehicleIds.length})
              </Link>
              <button
                type="button"
                onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
                className="px-3 py-2 text-xs font-medium text-[#B51224] bg-[#FFF9F0] rounded-lg cursor-pointer"
              >
                {language === 'en' ? 'हिन्दी' : 'English'}
              </button>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 text-xs font-medium text-[#64748B] bg-[#F7F8FA] rounded-lg"
              >
                Admin Portal
              </Link>
            </div>
            <Link
              to="/book-test-drive-lucknow"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 block w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
            >
              {hi ? 'टेस्ट ड्राइव बुक करें' : 'Book Test Drive'}
            </Link>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1">{children}</main>

      {/* Clean Footer */}
      <footer className="bg-[#18232F] text-slate-300 border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src={siteSettings.branding.darkLogoUrl}
                  alt={siteSettings.primaryDisplayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto object-contain bg-white/95 rounded p-1"
                />
                <span className="font-display text-lg font-bold text-white">
                  {siteSettings.businessName}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">{siteSettings.address}</p>
              <div className="mt-4 space-y-1.5 text-sm">
                <a
                  href={siteSettings.phoneUrl}
                  className="inline-flex items-center gap-2 text-white hover:text-[#F4B321] transition-colors font-mono tabular-nums"
                >
                  <Phone className="h-4 w-4" />
                  <span>{siteSettings.phone}</span>
                </a>
                <div>
                  <a
                    href={siteSettings.emailUrl}
                    className="text-slate-300 hover:text-[#F4B321] transition-colors"
                  >
                    {siteSettings.email}
                  </a>
                </div>
                <p className="text-xs text-slate-400">{siteSettings.businessHours}</p>
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                {hi ? 'त्वरित लिंक' : 'Dealership Services'}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to="/inventory" className="hover:text-white transition-colors">
                    {hi ? 'प्री-ओन्ड कारें' : 'Pre-Owned Inventory'}
                  </Link>
                </li>
                <li>
                  <Link to="/sell-your-car" className="hover:text-white transition-colors">
                    {hi ? 'अपनी कार बेचें' : 'Sell Your Car'}
                  </Link>
                </li>
                <li>
                  <Link to="/exchange" className="hover:text-white transition-colors">
                    {hi ? 'कार एक्सचेंज' : 'Car Exchange'}
                  </Link>
                </li>
                <li>
                  <Link to="/finance" className="hover:text-white transition-colors">
                    {hi ? 'EMI कैलकुलेटर और फाइनेंस' : 'EMI Calculator & Finance'}
                  </Link>
                </li>
                <li>
                  <Link to="/compare" className="hover:text-white transition-colors">
                    {hi ? 'कार तुलना' : 'Compare Vehicles'} ({compareVehicleIds.length})
                  </Link>
                </li>
                <li>
                  <Link to="/saved" className="hover:text-white transition-colors">
                    {hi ? 'सेव्ड कारें' : 'Saved Cars'} ({savedVehicleIds.length})
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    {hi ? 'हमारे बारे में' : 'About Showroom'}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                {hi ? 'लखनऊ में लोकप्रिय श्रेणियां' : 'Popular Searches in Lucknow'}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {CAMPAIGN_LANDING_PAGES.slice(0, 7).map((pg) => (
                  <li key={pg.slug}>
                    <Link to={`/${pg.slug}`} className="hover:text-white transition-colors">
                      {pg.headline}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                {hi ? 'ऑनलाइन प्रोफाइल और सेटिंग्स' : 'Verified Profiles & Preferences'}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a
                    href={siteSettings.socialLinks.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F4B321] transition-colors"
                  >
                    Instagram ({siteSettings.socialLinks.instagramUsername})
                  </a>
                </li>
                {siteSettings.socialLinks.facebookUrl && (
                  <li>
                    <a
                      href={siteSettings.socialLinks.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-[#F4B321] transition-colors"
                    >
                      Facebook ({siteSettings.socialLinks.facebookPageName})
                    </a>
                  </li>
                )}
                <li>
                  <a
                    href={siteSettings.socialLinks.googleBusinessProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F4B321] transition-colors"
                  >
                    Google Business Profile
                  </a>
                </li>
                <li>
                  <a
                    href={siteSettings.socialLinks.olxProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F4B321] transition-colors"
                  >
                    OLX Dealer Profile (#{siteSettings.socialLinks.olxSellerId})
                  </a>
                </li>
                <li>
                  <a
                    href={siteSettings.socialLinks.carwaleProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F4B321] transition-colors"
                  >
                    CarWale Dealer Page
                  </a>
                </li>
              </ul>

              <div className="mt-5 pt-4 border-t border-slate-700/80 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-600 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {language === 'en' ? 'Switch to हिन्दी' : 'Switch to English'}
                </button>
                <Link
                  to="/admin"
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700 transition-colors"
                >
                  Staff &amp; Admin Portal
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
            <p>
              {cms.footerNote}
              {demoMode ? ' · Private Preview Environment (Search Indexing Disabled)' : ''}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms
              </Link>
              <Link to="/disclaimer" className="hover:text-white transition-colors">
                Disclaimer
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
