import { Routes, Route, useLocation } from 'react-router-dom';
import { useTheme } from './theme/ThemeContext';
import PrimaryNav from './components/PrimaryNav';
import SecondaryNav from './components/SecondaryNav';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import AdminPage from './pages/AdminPage';
import GoogleSetupPage from './pages/GoogleSetupPage';
import ProfilePage from './pages/ProfilePage';
import HistoryPage from './pages/HistoryPage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderPage from './pages/OrderPage';
import WishlistPage from './pages/WishlistPage';
import VoucherCenterPage from './pages/VoucherCenterPage';
import WalletPage from './pages/WalletPage';
import CreditsPage from './pages/CreditsPage';
import NotificationsPage from './pages/NotificationsPage';
import MembershipPage from './pages/MembershipPage';
import SystemPage from './pages/SystemPage';
import NotFoundPage from './pages/NotFoundPage';
import SiteFooter from './components/SiteFooter';
import CartDrawer from './components/cart/CartDrawer';
import { QuickViewProvider } from './components/products/QuickViewContext';
import { WishlistProvider } from './wishlist/WishlistContext';
import { DealsProvider } from './hooks/DealsContext';
import { ToastProvider } from './components/notifications/Toast';

export default function App() {
  const { theme } = useTheme();
  const { pathname } = useLocation();
  const isDark = theme === 'dark';
  const isAuthRoute = pathname === '/login' || pathname === '/signup' || pathname === '/forgot-password' || pathname === '/admin' || pathname === '/owner' || pathname === '/google-setup';
  const isFocusedAuthRoute = pathname === '/login' || pathname === '/signup' || pathname === '/forgot-password' || pathname === '/google-setup';

  return (
    <ToastProvider>
    <DealsProvider>
      <WishlistProvider>
      <QuickViewProvider>
      <div style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        transition: 'background-color 0.3s, color 0.3s',
      }}>
        {!isFocusedAuthRoute && <PrimaryNav />}
        {!isAuthRoute && <SecondaryNav />}
        <CartDrawer />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/owner" element={<AdminPage />} />
          <Route path="/google-setup" element={<GoogleSetupPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order/:id" element={<OrderPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/vouchers" element={<VoucherCenterPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/vip" element={<MembershipPage />} />
          <Route path="/system" element={<SystemPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        {!isAuthRoute && <SiteFooter />}
      </div>
      </QuickViewProvider>
      </WishlistProvider>
    </DealsProvider>
    </ToastProvider>
  );
}
