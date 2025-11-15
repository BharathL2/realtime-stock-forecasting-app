import React, { useCallback, useMemo, useState } from "react";
import { BrowserRouter, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import FeatureCards from "./components/FeatureCards";
import FeaturedGrid from "./components/FeaturedGrid";
import Footer from "./components/Footer";
import ActionDialog from "./components/ActionDialog";
import LiveTicker from "./components/LiveTicker";
import ModelInfo from "./components/ModelInfo";
import LoginModal from "./components/LoginModal";
import { UIProvider } from "./contexts/UIContext";
import useUI from "./hooks/useUI";
import { isAuthenticated as checkAuthenticated, setToken } from "./auth";
import WatchlistPage from "./pages/WatchlistPage";
import PortfolioPage from "./pages/PortfolioPage";
import StockDetailPage from "./pages/StockDetailPage";

const sampleStocks = [
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    price: 189.12,
    changePct: 0.82,
    stats: { aiReturn30d: "+3.4%", risk: "Moderate" },
    sparkline: Array.from({ length: 30 }, (_, i) => 180 + Math.sin(i / 3) * 4),
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corp.",
    price: 332.54,
    changePct: -0.35,
    stats: { aiReturn30d: "+2.1%", risk: "Low" },
    sparkline: Array.from({ length: 30 }, (_, i) => 325 + Math.cos(i / 4) * 3),
  },
  {
    symbol: "GOOGL",
    name: "Alphabet Inc.",
    price: 141.88,
    changePct: 1.12,
    stats: { aiReturn30d: "+4.7%", risk: "Moderate" },
    sparkline: Array.from({ length: 30 }, (_, i) => 138 + Math.sin(i / 2) * 2.5),
  },
];

function renderSafely(Component, props, name) {
  try {
    if (!Component) {
      return (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {name} unavailable — fallback in use.
        </div>
      );
    }
    return <Component {...props} />;
  } catch (error) {
    console.error(`${name} failed to render`, error);
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {name} threw an error — showing fallback.
      </div>
    );
  }
}

function DashboardPage() {
  const ui = useUI();
  const cards = useMemo(() => sampleStocks, []);
  const tickerSymbols = useMemo(() => cards.map((item) => item.symbol), [cards]);

  const handleFeatureSelect = (feature) => {
    if (!feature) return;
    ui.openDialog({
      title: `${feature.title} coming soon`,
      body: (
        <p>
          {feature.desc ||
            "This feature is a placeholder for now. Wire it to backend flows when ready."}
        </p>
      ),
      actions: [
        {
          label: "Track feature",
          onClick: () => console.log("Track feature", feature.key || feature.title),
          variant: "primary",
        },
      ],
    });
  };

  return (
    <>
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 md:flex-row md:items-center md:justify-between">
        {renderSafely(ModelInfo, {}, "Model info")}
        {renderSafely(LiveTicker, { symbols: tickerSymbols }, "Live ticker")}
      </div>
      {renderSafely(Hero, {}, "Hero banner")}
      {renderSafely(FeatureCards, { onFeatureSelect: handleFeatureSelect }, "Feature cards")}
      {renderSafely(FeaturedGrid, { items: cards }, "Featured stocks")}
      {renderSafely(Footer, {}, "Footer")}
    </>
  );
}

function AppLayout({ isAuthenticated, onRequestLogin, onLogout }) {
  const ui = useUI();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface-light text-slate-900 transition-colors dark:bg-surface-dark dark:text-slate-100">
      <div style={{ padding: 40, fontSize: 24 }}>Frontend Active — Placeholder UI Loaded</div>
      {renderSafely(
        Navbar,
        {
          isAuthenticated,
          onLoginClick: onRequestLogin,
          onLogout,
          onWatchlist: () => navigate("/watchlist"),
          onPortfolio: () => navigate("/portfolio"),
        },
        "Navbar"
      )}
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-10">
        <Outlet />
      </main>
      <ActionDialog
        open={ui.open}
        title={ui.title}
        body={ui.body}
        actions={ui.actions}
        size={ui.size}
        onClose={ui.closeDialog}
      />
    </div>
  );
}

export default function App() {
  const [authState, setAuthState] = useState(() => checkAuthenticated());
  const [loginOpen, setLoginOpen] = useState(false);

  const handleLoginSuccess = useCallback(() => {
    setAuthState(true);
    setLoginOpen(false);
  }, []);

  const handleRequestLogin = useCallback(() => {
    setLoginOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setLoginOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    setToken(null);
    setAuthState(false);
  }, []);

  return (
    <UIProvider>
      <BrowserRouter>
        <Routes>
          <Route
            element={
              <AppLayout
                isAuthenticated={authState}
                onRequestLogin={handleRequestLogin}
                onLogout={handleLogout}
              />
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path="watchlist"
              element={<WatchlistPage isAuthenticated={authState} onRequestLogin={handleRequestLogin} />}
            />
            <Route
              path="portfolio"
              element={<PortfolioPage isAuthenticated={authState} onRequestLogin={handleRequestLogin} />}
            />
            <Route
              path="stock/:symbol"
              element={<StockDetailPage isAuthenticated={authState} onRequestLogin={handleRequestLogin} />}
            />
          </Route>
        </Routes>
        <LoginModal open={loginOpen} onClose={handleCloseModal} onSuccess={handleLoginSuccess} />
      </BrowserRouter>
    </UIProvider>
  );
}
