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
} from 'lucide-react';
import api from '../services/api';
import '../styles/Admin.css';

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  const [supportBadge, setSupportBadge] = useState(0);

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

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
          <Link to={isAdmin ? '/admin/dashboard' : '/admin/workspace'} className="admin-sidebar-logo">
            {isStaff ? 'Staff Portal' : 'Admin Panel'}
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                background: isStaff ? '#dcfce7' : '#ede9fe',
                color: isStaff ? '#15803d' : '#6d28d9',
              }}
            >
              {isStaff ? 'NHÂN VIÊN' : 'QUẢN TRỊ VIÊN'}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              {user?.fullName}
            </span>
          </div>
        </div>

        <nav className="admin-nav">
          {isAdmin ? (
            <Link to="/admin/dashboard" className={`admin-nav-link ${isActive('dashboard')}`}>
              <LayoutDashboard size={20} />
              <span>Dashboard</span>
            </Link>
          ) : (
            <Link to="/admin/workspace" className={`admin-nav-link ${isActive('workspace')}`}>
              <Briefcase size={20} />
              <span>Tổng quan ca trực</span>
            </Link>
          )}

          <Link
            to="/admin/support"
            className={`admin-nav-link ${isActive('support')}`}
            style={{ justifyContent: 'space-between' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <MessageSquare size={20} />
              <span>CSKH Trực tuyến</span>
            </span>
            {supportBadge > 0 && (
              <span
                style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '999px',
                  lineHeight: 1.4,
                }}
              >
                {supportBadge}
              </span>
            )}
          </Link>

          <Link to="/admin/orders" className={`admin-nav-link ${isActive('orders')}`}>
            <ShoppingCart size={20} />
            <span>{isStaff ? 'Xử lý Đơn hàng' : 'Đơn hàng'}</span>
          </Link>

          <Link to="/admin/products" className={`admin-nav-link ${isActive('products')}`}>
            <Package size={20} />
            <span>{isStaff ? 'Kho & Sản phẩm' : 'Sản phẩm'}</span>
          </Link>

          {isAdmin && (
            <Link to="/admin/categories" className={`admin-nav-link ${isActive('categories')}`}>
              <List size={20} />
              <span>Danh mục</span>
            </Link>
          )}

          {isAdmin && (
            <Link to="/admin/coupons" className={`admin-nav-link ${isActive('coupons')}`}>
              <Tag size={20} />
              <span>Mã giảm giá</span>
            </Link>
          )}

          {isAdmin && (
            <Link to="/admin/users" className={`admin-nav-link ${isActive('users')}`}>
              <Users size={20} />
              <span>Người dùng</span>
            </Link>
          )}

          <Link to="/admin/banners" className={`admin-nav-link ${isActive('banners')}`}>
            <Image size={20} />
            <span>Banner</span>
          </Link>

          <Link to="/" className="admin-nav-link">
            <Home size={20} />
            <span>Về trang chủ</span>
          </Link>
        </nav>

        <div className="admin-sidebar-footer">
          <button onClick={handleLogout} className="admin-logout-btn">
            <LogOut size={20} />
            <span>Đăng xuất</span>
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
