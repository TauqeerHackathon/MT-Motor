import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AdminPortal } from './admin/AdminPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { CAMPAIGN_LANDING_PAGES } from './config/businessMasterData';
import { AppProvider } from './context/AppContext';
import { AboutPage, ContactPage, LegalPage } from './pages/AboutContactLegalPages';
import { CampaignLandingPage } from './pages/CampaignLandingPage';
import { ComparePage, SavedCarsPage } from './pages/CompareAndSavedPages';
import { ExchangePage } from './pages/ExchangePage';
import { FinancePage } from './pages/FinancePage';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { SellCarPage } from './pages/SellCarPage';
import { VehicleDetailPage } from './pages/VehicleDetailPage';

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <p className="font-mono text-xs font-semibold text-[#B51224]">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#18232F]">Page Not Found</h1>
      <p className="mt-2 text-sm text-[#64748B]">
        The requested vehicle or dealership page could not be found.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex px-5 py-2.5 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
      >
        Return to Homepage
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Restricted Admin ERP & CRM Portal */}
            <Route path="/admin/*" element={<AdminPortal />} />

            {/* Public Automotive Marketplace & Campaign Pages */}
            <Route
              path="/*"
              element={
                <PublicLayout>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/inventory" element={<InventoryPage />} />
                    <Route path="/cars/:slug" element={<VehicleDetailPage />} />
                    <Route path="/vehicle/:slug" element={<VehicleDetailPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/saved" element={<SavedCarsPage />} />
                    <Route path="/sell-your-car" element={<SellCarPage />} />
                    <Route path="/exchange" element={<ExchangePage />} />
                    <Route path="/finance" element={<FinancePage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<LegalPage kind="privacy" />} />
                    <Route path="/terms" element={<LegalPage kind="terms" />} />
                    <Route path="/disclaimer" element={<LegalPage kind="disclaimer" />} />
                    {CAMPAIGN_LANDING_PAGES.map((cfg) => (
                      <Route
                        key={cfg.slug}
                        path={`/${cfg.slug}`}
                        element={<CampaignLandingPage config={cfg} />}
                      />
                    ))}
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </PublicLayout>
              }
            />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
