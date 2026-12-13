import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { useCategories } from '../categories/CategoryContext';
import {
  SearchIcon, CartIcon, GlobeIcon, MoonIcon, SunIcon, ChevronDownIcon,
  WrenchIcon, UserIcon, ClockIcon, LogOutIcon,
} from './icons/FlatIcons';

export default function PrimaryNav() {
  const { theme, toggle } = useTheme();
  const { t, language, toggleLanguage, currentLanguage } = useLanguage();
  const { user, ready, logout } = useAuth();
  const { count, openCart } = useCart();
  const { categories, label: categoryLabel } = useCategories();
  const navigate = useNavigate();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const catalogLinks = [
    { label: t('nav.allProducts'), to: '/catalog' },
    ...categories.map(category => ({
      label: categoryLabel(category.name_en),
      to: `/catalog?category=${encodeURIComponent(category.slug)}`,
    })),
  ];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      const target = e.target;
      if (!target.closest('.nav-right') && userDropdownOpen) {
        setUserDropdownOpen(false);
      }
      if (!target.closest('.nav-center') && catalogOpen) {
        setCatalogOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [userDropdownOpen, catalogOpen]);

  const isDark = theme === 'dark';
  const navBorder = 'var(--border-strong)';
  const fieldBorder = 'var(--border-strong)';
  const fieldBg = 'var(--surface)';
  const fieldColor = 'var(--text)';
  const controlBg = 'var(--surface)';

  const navStyle = {
    position: 'sticky',
    top: 0,
    zIndex: 60,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.75rem clamp(1rem, 3vw, 2rem)',
    backgroundColor: 'var(--nav-bg)',
    backdropFilter: 'blur(14px) saturate(1.4)',
    WebkitBackdropFilter: 'blur(14px) saturate(1.4)',
    boxShadow: 'var(--nav-shadow)',
    color: 'var(--text)',
    borderBottom: `1px solid ${'var(--border)'}`,
    fontFamily: 'inherit',
    gap: '1.25rem',
  };

  const leftStyle = { display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 700, fontSize: '1.25rem' };
  const centerStyle = { display: 'flex', alignItems: 'center', flex: 1, maxWidth: '600px', margin: '0 auto' };
  const rightStyle = { display: 'flex', alignItems: 'center', gap: '0.5rem' };

  const inputStyle = {
    flex: 1,
    minWidth: 0,
    height: '44px',
    boxSizing: 'border-box',
    padding: '0 0.85rem',
    borderRadius: 'var(--radius-sm) 0 0 var(--radius-sm)',
    border: `1px solid ${fieldBorder}`,
    borderRight: 'none',
    backgroundColor: fieldBg,
    color: fieldColor,
    fontSize: '0.875rem',
    outline: 'none',
  };

  const searchButtonStyle = {
    height: '44px',
    minHeight: '44px',
    width: '44px',
    padding: 0,
    boxSizing: 'border-box',
    borderRadius: 0,
    borderLeft: 'none',
    borderColor: fieldBorder,
    backgroundColor: controlBg,
    color: fieldColor,
  };

  const catalogButtonStyle = {
    height: '44px',
    minHeight: '44px',
    padding: '0 0.85rem',
    boxSizing: 'border-box',
    borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
    borderLeft: 'none',
    borderColor: fieldBorder,
    backgroundColor: controlBg,
    color: fieldColor,
    fontSize: '0.85rem',
    fontWeight: 600,
  };

  const submitSearch = (event) => {
    event.preventDefault();
    const query = searchValue.trim();
    navigate(query ? `/catalog?q=${encodeURIComponent(query)}` : '/catalog');
    setCatalogOpen(false);
  };

  return (
    <nav className="primary-nav" style={navStyle} aria-label={t('nav.primary')}>
      {/* Left: Logo + Web Name */}
      <Link to="/" className="nav-left" aria-label={t('nav.home')} style={{ ...leftStyle, color: 'inherit', textDecoration: 'none' }}>
        <img src="/Logo.png" alt="Logo" style={{ height: '2rem', width: 'auto' }} />
        <span>WebShop3D</span>
      </Link>

      {/* Center: Search Bar + Catalog Dropdown */}
      <div className="nav-center" style={centerStyle}>
        <form
          className="nav-search"
          onSubmit={submitSearch}
          role="search"
          style={{ display: 'flex', width: '100%' }}
        >
          <input
            type="search"
            value={searchValue}
            onChange={e => setSearchValue(e.target.value)}
            placeholder={t('nav.searchProducts')}
            aria-label={t('nav.searchProducts')}
            style={inputStyle}
          />
          <button
            type="submit"
            className="btn-secondary"
            aria-label={t('nav.search')}
            style={{ ...searchButtonStyle, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <SearchIcon size={16} />
          </button>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setCatalogOpen(o => !o)}
              aria-expanded={catalogOpen}
              aria-haspopup="true"
              style={{ ...catalogButtonStyle, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span>{t('nav.catalog')}</span>
              <ChevronDownIcon size={14} />
            </button>
            {catalogOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '110%',
                  right: 0,
                  backgroundColor: 'var(--surface)',
                  border: `1px solid ${navBorder}`,
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                  zIndex: 10,
                  minWidth: '10rem',
                }}
              >
                {catalogLinks.map(link => (
                  <button
                    key={link.to}
                    type="button"
                    onClick={() => { navigate(link.to); setCatalogOpen(false); }}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '0.5rem 1rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: 'var(--text)',
                      cursor: 'pointer',
                    }}
                  >
                    {link.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>
      </div>

      {/* Cart */}
      <button
        className="nav-cart"
        type="button"
        onClick={openCart}
        aria-label={t('cart.openCount', { count })}
        style={{
          position: 'relative',
          width: '44px',
          height: '44px',
          padding: 0,
          boxSizing: 'border-box',
          borderRadius: 'var(--radius-sm)',
          border: `1px solid ${navBorder}`,
          backgroundColor: controlBg,
          color: 'var(--text)',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CartIcon size={19} />
        {count > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '-0.25rem',
              right: '-0.25rem',
              backgroundColor: 'var(--danger)',
              color: 'var(--on-accent)',
              borderRadius: '9999px',
              fontSize: '0.65rem',
              padding: '0.1rem 0.35rem',
              fontWeight: 700,
              minWidth: '1.1rem',
              textAlign: 'center',
            }}
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {/* Right: Language + Theme Toggle + Auth + User */}
      <div className="nav-right" style={rightStyle}>
        <button
          type="button"
          onClick={toggleLanguage}
          aria-label={language === 'en' ? t('nav.switchToVietnamese') : t('nav.switchToEnglish')}
          title={language === 'en' ? t('nav.switchToVietnamese') : t('nav.switchToEnglish')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem',
            height: '44px',
            padding: '0 0.7rem',
            boxSizing: 'border-box',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${navBorder}`,
            backgroundColor: controlBg,
            color: 'var(--text)',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.78rem',
            letterSpacing: '0.04em',
          }}
        >
          <GlobeIcon size={15} />
          <span>{currentLanguage.short}</span>
        </button>

        <button
          type="button"
          onClick={toggle}
          aria-label={t('nav.toggleTheme')}
          title={t('nav.toggleTheme')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '44px',
            height: '44px',
            padding: 0,
            boxSizing: 'border-box',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${navBorder}`,
            backgroundColor: controlBg,
            color: 'var(--text)',
            cursor: 'pointer',
          }}
        >
          {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
        </button>

        {ready &&
          (!user ? (
            <>
              <button onClick={() => navigate('/login')} style={btnStyle(isDark)}>{t('nav.logIn')}</button>
              <button onClick={() => navigate('/signup')} style={btnStyle(isDark, true)}>{t('nav.signUp')}</button>
            </>
          ) : (
            <div style={{ position: 'relative' }}>
              {/* User avatar + name trigger */}
              <button
                onClick={() => setUserDropdownOpen(o => !o)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  height: '44px',
                  padding: '0 0.7rem 0 0.35rem',
                  boxSizing: 'border-box',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${navBorder}`,
                  backgroundColor: controlBg,
                  color: 'var(--text)',
                  cursor: 'pointer',
                  fontWeight: 500,
                  fontSize: '0.85rem',
                }}
                aria-expanded={userDropdownOpen}
                aria-haspopup="true"
              >
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  {(user.first_name?.[0] || user.username[0]).toUpperCase()}
                </span>
                <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.username}
                </span>
                <span style={{ fontSize: '0.7rem', marginLeft: '0.2rem' }}>{userDropdownOpen ? '▲' : '▼'}</span>
              </button>

              {userDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '110%',
                    right: 0,
                    minWidth: '160px',
                    backgroundColor: 'var(--surface)',
                    border: `1px solid ${navBorder}`,
                    borderRadius: 'var(--radius-md)',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                    zIndex: 20,
                    overflow: 'hidden',
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  {(user.role === 'admin' || user.role === 'owner') && (
                    <button
                      onClick={() => { navigate('/admin'); setUserDropdownOpen(false); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        padding: '0.6rem 1rem',
                        textAlign: 'left',
                        backgroundColor: 'transparent',
                        border: 'none',
                        color: 'var(--text)',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                      }}
                    >
                      <WrenchIcon size={15} />
                      <span>{t('nav.workspace')}</span>
                    </button>
                  )}
                  <button
                    onClick={() => { navigate('/profile'); setUserDropdownOpen(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      width: '100%',
                      padding: '0.6rem 1rem',
                      textAlign: 'left',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                    }}
                  >
                    <UserIcon size={15} />
                    <span>{t('nav.profile')}</span>
                  </button>
                  <button
                    onClick={() => { navigate('/history'); setUserDropdownOpen(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      width: '100%',
                      padding: '0.6rem 1rem',
                      textAlign: 'left',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                    }}
                  >
                    <ClockIcon size={15} />
                    <span>{t('nav.history')}</span>
                  </button>
                  <hr style={{ margin: '0.25rem 0', border: 'none', borderTop: `1px solid ${'var(--border-strong)'}` }} />
                  <button
                    onClick={() => { logout(); setUserDropdownOpen(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      width: '100%',
                      padding: '0.6rem 1rem',
                      textAlign: 'left',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: 'var(--danger)',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 500,
                    }}
                  >
                    <LogOutIcon size={15} />
                    <span>{t('nav.logOut')}</span>
                  </button>
                </div>
              )}
            </div>
          ))}
      </div>
    </nav>
  );
}

function btnStyle(isDark, primary = false) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '44px',
    padding: '0 0.85rem',
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-sm)',
    border: `1px solid ${primary ? ('var(--accent)') : ('var(--text-body)')}`,
    backgroundColor: primary ? ('var(--accent)') : ('var(--surface)'),
    color: primary ? 'var(--on-accent)' : ('var(--text)'),
    fontSize: '0.85rem',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'filter 0.15s ease, transform 0.05s ease, background-color 0.15s ease',
  };
}
