import React, { useState, Suspense } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { RouteLoadingFallback } from '../routes/AppRoutes';
import canonLogo from '../assets/logo_01.png';

const NAV_ITEMS = [
  { to: '/sales-base', label: 'General Summary' },
  { to: '/photoshop', label: 'Photoshop' },
  { to: '/sales-detail', label: 'Sell Out (Monthly)' },
  { to: '/inventory-monthly', label: 'Inventory (Monthly)' },
  { to: '/weekly-sellout', label: 'Sell Out (Weekly)' },
  { to: '/weekly-inventory', label: 'Inventory (Weekly)' },
  { to: '/store-level', label: 'Sell Out By Store' },
  { to: '/executive', label: 'Sell-In/Out/Inventory' },
  { to: '/reports', label: 'Reports Center' },
];

export default function MainLayout() {
  const [logoError, setLogoError] = useState(false);

  return (
    <div className="db-layout">
      <header className="db-navbar">
        <div className="db-brand">
          {!logoError ? (
            <img
              src={canonLogo}
              alt="Canon Logo"
              onError={() => setLogoError(true)}
              className="db-brand-logo"
            />
          ) : (
            <span className="db-brand-fallback">CANON</span>
          )}
          <span className="db-brand-divider">|</span>
          <span className="db-brand-title">Retail Analytics Platform</span>
        </div>

        <nav aria-label="Navegación principal" className="db-nav">
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `db-nav-link ${isActive ? 'active' : ''}`.trim()
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="db-main">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
