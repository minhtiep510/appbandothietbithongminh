import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { ConfirmProvider } from './components/ConfirmDialog';
import { CompareProvider } from './context/CompareContext';
import CustomerLayout from './layouts/CustomerLayout';
import AdminLayout from './layouts/AdminLayout';

// Customer Pages
import Home from './pages/customer/Home';
import ProductDetail from './pages/customer/ProductDetail';
import CategoryProducts from './pages/customer/CategoryProducts';
import CompareProducts from './pages/customer/CompareProducts';
import Cart from './pages/customer/Cart';
import Checkout from './pages/customer/Checkout';
import VietQrPayment from './pages/customer/VietQrPayment';
import Login from './pages/customer/Login';
import Register from './pages/customer/Register';
import VerifyOtp from './pages/customer/VerifyOtp';
import MyOrders from './pages/customer/MyOrders';
import Profile from './pages/customer/Profile';
import ChangePassword from './pages/customer/ChangePassword';
import ForgotPassword from './pages/customer/ForgotPassword';
import ResetPassword from './pages/customer/ResetPassword';
import ProfileLayout from './layouts/ProfileLayout';

// Admin & Staff Pages
import Dashboard from './pages/admin/Dashboard';
import StaffWorkspace from './pages/admin/StaffWorkspace';
import SupportChatManagement from './pages/admin/SupportChatManagement';
import ProductManagement from './pages/admin/ProductManagement';
import VariantManagement from './pages/admin/VariantManagement';
import CategoryManagement from './pages/admin/CategoryManagement';
import OrderManagement from './pages/admin/OrderManagement';
import UserManagement from './pages/admin/UserManagement';
import BannerManagement from './pages/admin/BannerManagement';
import CouponManagement from './pages/admin/CouponManagement';

const getStoredRole = () => {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null');
    return (u?.role || '').toLowerCase();
  } catch {
    return '';
  }
};

function ManagementHomeRedirect() {
  const role = getStoredRole();
  return <Navigate to={role === 'staff' ? '/admin/workspace' : '/admin/dashboard'} replace />;
}

function AdminOnlyRoute({ children }) {
  const role = getStoredRole();
  if (role !== 'admin') {
    return <Navigate to="/admin/workspace" replace />;
  }
  return children;
}

function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <CompareProvider>
          <BrowserRouter>
            <Routes>
              {/* Customer Routes */}
              <Route path="/" element={<CustomerLayout />}>
                <Route index element={<Home />} />
                <Route path="product/:id" element={<ProductDetail />} />
                <Route path="category/:id" element={<CategoryProducts />} />
                <Route path="compare" element={<CompareProducts />} />
                <Route path="cart" element={<Cart />} />
                <Route path="checkout" element={<Checkout />} />
                <Route path="payment/vietqr" element={<VietQrPayment />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="verify-otp" element={<VerifyOtp />} />
                <Route path="forgot-password" element={<ForgotPassword />} />
                <Route path="reset-password" element={<ResetPassword />} />
                <Route path="account" element={<ProfileLayout />}>
                  <Route index element={<Navigate to="profile" replace />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="orders" element={<MyOrders />} />
                  <Route path="password" element={<ChangePassword />} />
                </Route>
              </Route>

              {/* Shortcut /staff -> Portal Nhân viên */}
              <Route path="/staff" element={<Navigate to="/admin/workspace" replace />} />

              {/* Admin & Staff Portal Routes */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<ManagementHomeRedirect />} />
                <Route
                  path="dashboard"
                  element={
                    <AdminOnlyRoute>
                      <Dashboard />
                    </AdminOnlyRoute>
                  }
                />
                <Route path="workspace" element={<StaffWorkspace />} />
                <Route path="support" element={<SupportChatManagement />} />
                <Route path="products" element={<ProductManagement />} />
                <Route path="products/:id/variants" element={<VariantManagement />} />
                <Route path="variants" element={<VariantManagement />} />
                <Route
                  path="categories"
                  element={
                    <AdminOnlyRoute>
                      <CategoryManagement />
                    </AdminOnlyRoute>
                  }
                />
                <Route path="orders" element={<OrderManagement />} />
                <Route
                  path="coupons"
                  element={
                    <AdminOnlyRoute>
                      <CouponManagement />
                    </AdminOnlyRoute>
                  }
                />
                <Route
                  path="users"
                  element={
                    <AdminOnlyRoute>
                      <UserManagement />
                    </AdminOnlyRoute>
                  }
                />
                <Route path="banners" element={<BannerManagement />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CompareProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}

export default App;
