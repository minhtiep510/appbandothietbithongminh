import React, { useState, useEffect } from 'react';
import { Outlet, Link, useNavigate, Navigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  LogOut,
  Users,
  Home,
  List,
  Image,
  Tag,
  MessageSquare,
  Briefcase,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import api from '../services/api';
import '../styles/Admin.css';

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  const [supportBadge, setSupportBadge] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  let user = null;
  if (token && userStr) {
    try {
      user = JSON.parse(userStr);
    } catch {
      user = null;
    }
  }

  const role = (user?.role || '').toLowerCase();
  const isAllowed = Boolean(token && user && (role === 'admin' || role === 'staff'));
  const isAdmin = role === 'admin';
  const isStaff = role === 'staff';

  useEffect(() => {
    if (!isAllowed) return;
    let mounted = true;
    const pollBadge = async () => {
      try {
        const res = await api.get('/Support/staff-overview');
        if (mounted && res.data) {
          setSupportBadge(res.data.badgeCount || 0);
        }
      } catch {
        // ignore silent poll error
      }
    };
    pollBadge();
    const timer = setInterval(pollBadge, 5000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [isAllowed]);

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAllowed) {
    return <Navigate to="/" replace />;
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const isActive = (segment) => (location.pathname.includes(segment) ? 'active' : '');

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sidebarOpen]);

  const userInitial = (user?.fullName || (isStaff ? 'S' : 'A')).trim().charAt(0).toUpperCase();

  return (
    <div className={`admin-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Mobile Topbar */}
      <header className="admin-mobile-topbar">
        <button
          type="button"
          className="admin-menu-toggle-btn"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label="Mở/đóng thanh điều hướng"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <Link to={isAdmin ? '/admin/dashboard' : '/admin/workspace'} className="admin-mobile-brand">
          {isStaff ? 'Staff Portal' : 'Admin Panel'}
        </Link>
        {supportBadge > 0 && (
          <Link to="/admin/support" className="admin-mobile-badge">
            CSKH {supportBadge}
          </Link>
        )}
      </header>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-toprow">
            <Link to={isAdmin ? '/admin/dashboard' : '/admin/workspace'} className="admin-sidebar-logo">
              <span className={`admin-brand-dot ${isStaff ? 'staff' : 'admin'}`}>
                {isStaff ? 'S' : 'A'}
              </span>
              <span className="admin-logo-text">{isStaff ? 'Staff Portal' : 'Admin Panel'}</span>
            </Link>
            <button
              type="button"
              className="admin-collapse-btn"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
              aria-label={sidebarCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <button
              type="button"
              className="admin-sidebar-close-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Đóng menu"
            >
              <X size={20} />
            </button>
          </div>

          <div className="admin-user-card">
            <div className={`admin-user-avatar ${isStaff ? 'staff' : 'admin'}`}>{userInitial}</div>
            <div className="admin-user-info">
              <div className="admin-user-name" title={user?.fullName || ''}>
                {user?.fullName || (isStaff ? 'Nhân viên' : 'Quản trị viên')}
              </div>
              <span className={`admin-role-pill ${isStaff ? 'staff' : 'admin'}`}>
                {isStaff ? 'NHÂN VIÊN' : 'QUẢN TRỊ VIÊN'}
              </span>
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          <div className="admin-nav-group-label">Tổng quan</div>

          {isAdmin ? (
            <Link
              to="/admin/dashboard"
              className={`admin-nav-link ${isActive('dashboard')}`}
              title="Dashboard"
            >
              <LayoutDashboard size={20} className="admin-nav-icon" />
              <span className="admin-nav-label">Dashboard</span>
            </Link>
          ) : (
            <Link
              to="/admin/workspace"
              className={`admin-nav-link ${isActive('workspace')}`}
              title="Tổng quan ca trực"
            >
              <Briefcase size={20} className="admin-nav-icon" />
              <span className="admin-nav-label">Tổng quan ca trực</span>
            </Link>
          )}

          <Link
            to="/admin/support"
            className={`admin-nav-link ${isActive('support')}`}
            title="CSKH Trực tuyến"
          >
            <MessageSquare size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">CSKH Trực tuyến</span>
            {supportBadge > 0 && (
              <span className="admin-nav-badge">{supportBadge > 99 ? '99+' : supportBadge}</span>
            )}
          </Link>

          <div className="admin-nav-divider" />
          <div className="admin-nav-group-label">Quản lý</div>

          <Link
            to="/admin/orders"
            className={`admin-nav-link ${isActive('orders')}`}
            title={isStaff ? 'Xử lý Đơn hàng' : 'Đơn hàng'}
          >
            <ShoppingCart size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">{isStaff ? 'Xử lý Đơn hàng' : 'Đơn hàng'}</span>
          </Link>

          <Link
            to="/admin/products"
            className={`admin-nav-link ${isActive('products')}`}
            title={isStaff ? 'Kho & Sản phẩm' : 'Sản phẩm'}
          >
            <Package size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">{isStaff ? 'Kho & Sản phẩm' : 'Sản phẩm'}</span>
          </Link>

          {isAdmin && (
            <Link
              to="/admin/categories"
              className={`admin-nav-link ${isActive('categories')}`}
              title="Danh mục"
            >
              <List size={20} className="admin-nav-icon" />
              <span className="admin-nav-label">Danh mục</span>
            </Link>
          )}

          {isAdmin && (
            <Link
              to="/admin/coupons"
              className={`admin-nav-link ${isActive('coupons')}`}
              title="Mã giảm giá"
            >
              <Tag size={20} className="admin-nav-icon" />
              <span className="admin-nav-label">Mã giảm giá</span>
            </Link>
          )}

          {isAdmin && (
            <Link
              to="/admin/users"
              className={`admin-nav-link ${isActive('users')}`}
              title="Người dùng"
            >
              <Users size={20} className="admin-nav-icon" />
              <span className="admin-nav-label">Người dùng</span>
            </Link>
          )}

          <Link
            to="/admin/banners"
            className={`admin-nav-link ${isActive('banners')}`}
            title="Banner"
          >
            <Image size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">Banner</span>
          </Link>

          <div className="admin-nav-divider" />

          <Link to="/" className="admin-nav-link" title="Về trang chủ">
            <Home size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">Về trang chủ</span>
          </Link>
        </nav>

        <div className="admin-sidebar-footer">
          <button onClick={handleLogout} className="admin-logout-btn" title="Đăng xuất">
            <LogOut size={20} className="admin-nav-icon" />
            <span className="admin-nav-label">Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
