import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { User, Package, Key, LogOut, Shield, Crown, Menu, X } from 'lucide-react';
import api from '../services/api';
import '../styles/ProfileLayout.css';

export default function ProfileLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loyaltySummary, setLoyaltySummary] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userStr = localStorage.getItem('user');
  let user = null;
  if (userStr) {
    try { user = JSON.parse(userStr); } catch(e){}
  }

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api.get('/Profile')
      .then((res) => setLoyaltySummary(res.data))
      .catch(() => {});
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileMenuOpen]);

  const currentSectionTitle = location.pathname.includes('orders')
    ? 'Lịch sử mua hàng'
    : location.pathname.includes('password')
      ? 'Đổi mật khẩu'
      : 'Hồ sơ của tôi';

  return (
    <div className="cps-container py-8 account-page-wrap">
      <div className="account-layout">
        {/* Sidebar (Desktop; mobile uses Header Drawer) */}
        <div className="account-sidebar">
          <div className="account-sidebar-header">
            <div className="account-sidebar-avatar">
              <User size={28} />
            </div>
            <div className="account-sidebar-info">
              <h3>{loyaltySummary?.fullName || user.fullName || 'Thành viên'}</h3>
              {loyaltySummary ? (
                <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      width: 'fit-content',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                    }}
                  >
                    <Crown size={12} /> {loyaltySummary.rank || 'Thành viên Đồng'}
                  </span>
                  <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                    Tích lũy: <strong>{new Intl.NumberFormat('vi-VN').format(loyaltySummary.totalSpent || 0)}đ</strong>
                  </span>
                </div>
              ) : (
                <p>Tài khoản của tôi</p>
              )}
            </div>
          </div>
          <ul className="account-menu">
            <li>
              <NavLink to="/account/profile" className={({ isActive }) => `account-menu-link ${isActive ? 'active' : ''}`}>
                <User size={20} />
                Hồ sơ của tôi
              </NavLink>
            </li>
            <li>
              <NavLink to="/account/orders" className={({ isActive }) => `account-menu-link ${isActive ? 'active' : ''}`}>
                <Package size={20} />
                Lịch sử mua hàng
              </NavLink>
            </li>
            <li>
              <NavLink to="/account/password" className={({ isActive }) => `account-menu-link ${isActive ? 'active' : ''}`}>
                <Key size={20} />
                Đổi mật khẩu
              </NavLink>
            </li>
            {user && user.role && user.role.toLowerCase() === 'admin' && (
              <li style={{ borderTop: '1px solid var(--cps-border)', marginTop: '10px', paddingTop: '10px' }}>
                <NavLink to="/admin" className="account-menu-link" style={{ color: '#2563eb' }}>
                  <Shield size={20} />
                  Trang quản trị
                </NavLink>
              </li>
            )}
            <li style={{ borderTop: '1px solid var(--cps-border)', marginTop: '10px', paddingTop: '10px' }}>
              <button onClick={handleLogout} className="account-menu-link" style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', borderLeft: '3px solid transparent' }}>
                <LogOut size={20} />
                Đăng xuất
              </button>
            </li>
          </ul>
        </div>

        {/* Main Content Area */}
        <div className="account-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
