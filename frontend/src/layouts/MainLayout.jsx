import React, { useState, Suspense } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { RouteLoadingFallback } from '../routes/AppRoutes';
import { useAuth } from '../context/AuthContext';
import canonLogo from '../assets/logo_01.png';

const CHANNEL_NAV = {
  retail: {
    label: 'Retail',
    defaultRoute: '/sales-base',
    items: [
      { to: '/sales-base', label: 'General Summary' },
      { to: '/sales-detail', label: 'Sell Out (Monthly)' },
      { to: '/inventory-monthly', label: 'Inventory (Monthly)' },
      { to: '/weekly-sellout', label: 'Sell Out (Weekly)' },
      { to: '/weekly-inventory', label: 'Inventory (Weekly)' },
      { to: '/store-level', label: 'Sell Out By Store' },
      { to: '/executive', label: 'Sell-In/Out/Inventory' },
      { to: '/reports', label: 'Reports Center' },
    ],
  },
  photoshop: {
    label: 'Photoshop',
    defaultRoute: '/photoshop',
    items: [
      { to: '/photoshop', label: 'General Summary' },
      { to: '/photoshop-sellout', label: 'Sell Out (Monthly)' },
      { to: '/photoshop-inventory', label: 'Inventory (Monthly)' },
    ],
  },
};

export default function MainLayout() {
  const [logoError, setLogoError] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const allowedChannels = user?.channels || [];
  const visibleChannels = Object.entries(CHANNEL_NAV).filter(([key]) =>
    allowedChannels.includes(key)
  );

  const routeChannel = pathname.startsWith('/photoshop')
    ? 'photoshop'
    : 'retail';
  const activeChannel = allowedChannels.includes(routeChannel)
    ? routeChannel
    : visibleChannels[0]?.[0] || null;
  const currentChannelConfig = activeChannel
    ? CHANNEL_NAV[activeChannel]
    : null;

  const handleChannelChange = (channelKey) => {
    if (channelKey === activeChannel) return;
    navigate(CHANNEL_NAV[channelKey].defaultRoute);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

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
          <span className="db-brand-title">PSI Analytics Platform</span>

          {visibleChannels.length > 1 && (
            <div
              role="group"
              aria-label="Selector de canal"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                marginLeft: '14px',
                padding: '3px',
                borderRadius: '8px',
                backgroundColor: 'rgba(15, 23, 42, 0.08)',
              }}
            >
              {visibleChannels.map(([key, cfg]) => {
                const isSelected = key === activeChannel;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleChannelChange(key)}
                    style={{
                      border: 'none',
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '12px',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      backgroundColor: isSelected ? '#cc0000' : 'transparent',
                      color: isSelected ? '#ffffff' : 'inherit',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          )}

          {visibleChannels.length === 1 && currentChannelConfig && (
            <span
              style={{
                marginLeft: '14px',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 700,
                backgroundColor: '#cc0000',
                color: '#ffffff',
              }}
            >
              {currentChannelConfig.label}
            </span>
          )}
        </div>

        {currentChannelConfig && (
          <nav
            aria-label={`Navegación ${currentChannelConfig.label}`}
            className="db-nav"
          >
            {currentChannelConfig.items.map(({ to, label }) => (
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
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginLeft: '12px',
            flexShrink: 0,
          }}
        >
          {user && (
            <span
              title={user.email || user.username}
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: '#334155',
                maxWidth: '160px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user.display_name || user.username}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            style={{
              border: '1px solid rgba(15, 23, 42, 0.2)',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              backgroundColor: 'transparent',
              color: '#0f172a',
              whiteSpace: 'nowrap',
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="db-main">
        {currentChannelConfig ? (
          <Suspense fallback={<RouteLoadingFallback />}>
            <Outlet />
          </Suspense>
        ) : (
          <div className="db-state-box error">
            No tienes canales asignados. Contacta al administrador.
          </div>
        )}
      </main>
    </div>
  );
}
