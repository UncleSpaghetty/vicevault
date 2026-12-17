import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppData } from '../../app/AppDataProvider';
import { OfflineIndicator } from '../feedback/OfflineIndicator';
import { ToastRegion } from '../feedback/ToastRegion';
import { Icon } from '../ui/Icon';
import { PwaUpdatePrompt } from './PwaUpdatePrompt';

const navItems = [
  { to: '/', key: 'myGarage' as const, icon: 'garage' },
  { to: '/catalog', key: 'catalog' as const, icon: 'magnifying-glass' },
  { to: '/settings', key: 'settings' as const, icon: 'gear-six' },
];

export function AppShell() {
  const { t, ownedVehicles } = useAppData();
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <Link to="/" className="brand brand--sidebar" aria-label="ViceVault home">
          <img src="/pwa-192.png" width="44" height="44" alt="" loading="lazy" decoding="async" />
          <span>
            VICE<strong>VAULT</strong>
          </span>
        </Link>
        <p className="desktop-sidebar__tagline">{t('brandTagline')}</p>
        <nav aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}>
              <Icon name={item.icon} />
              <span>{t(item.key)}</span>
              {item.to === '/' && ownedVehicles.length ? <b>{ownedVehicles.length}</b> : null}
            </NavLink>
          ))}
        </nav>
        <div className="desktop-sidebar__secondary">
          <Link to="/garages">
            <Icon name="warehouse" />
            {t('garages')}
          </Link>
          <Link to="/about">
            <Icon name="info" />
            {t('about')}
          </Link>
        </div>
        <p className="desktop-sidebar__privacy">
          <Icon name="lock-key" />
          {t('storedOnly')}
        </p>
      </aside>

      <div className="app-shell__main">
        <header className="mobile-header">
          <Link to="/" className="brand" aria-label="ViceVault home">
            <span>
              VICE<strong>VAULT</strong>
            </span>
          </Link>
          <Link
            className="mobile-header__count"
            to="/"
            aria-label={t('vehicles', { count: ownedVehicles.length })}
          >
            <Icon name="garage" />
            <span>{ownedVehicles.length}</span>
          </Link>
        </header>
        <OfflineIndicator />
        <PwaUpdatePrompt />
        <Outlet />
      </div>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'}>
            <Icon name={item.icon} weight="regular" />
            <span>{t(item.key)}</span>
          </NavLink>
        ))}
      </nav>
      <ToastRegion />
    </div>
  );
}
