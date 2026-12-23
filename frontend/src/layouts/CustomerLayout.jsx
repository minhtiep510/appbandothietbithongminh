import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, User, Search, X, ArrowLeftRight, Home, ClipboardList, ShieldCheck, Menu, Package, Key, LogOut, Smartphone, Laptop, Tablet, Watch, Headphones, Monitor, Box } from 'lucide-react';
import api, { API_BASE_URL } from '../services/api';
import { useCompare } from '../context/CompareContext';
import CompareFloatingBar from '../components/CompareFloatingBar';
import AIChatBox from '../components/AIChatBox';
import '../styles/CustomerLayout.css';

export default function CustomerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  let user = null;
  if (userStr) {
    try { user = JSON.parse(userStr); } catch (e) { }
  }

  const [cartCount, setCartCount] = useState(0);
  const { compareItems } = useCompare();

  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [drawerCategories, setDrawerCategories] = useState([]);
  const searchTimeoutRef = useRef(null);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    api
      .get('/Category?page=1&pageSize=100')
      .then((res) => {
        if (res.data?.items) setDrawerCategories(res.data.items);
        else if (Array.isArray(res.data)) setDrawerCategories(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  const getCategoryIcon = (name = '') => {
    const n = name.toLowerCase();
    if (n.includes('iphone') || n.includes('điện thoại') || n.includes('phone')) return <Smartphone size={18} />;
    if (n.includes('mac') || n.includes('laptop')) return <Laptop size={18} />;
    if (n.includes('ipad') || n.includes('tablet')) return <Tablet size={18} />;
    if (n.includes('watch') || n.includes('đồng hồ')) return <Watch size={18} />;
    if (n.includes('airpods') || n.includes('tai nghe') || n.includes('audio')) return <Headphones size={18} />;
    if (n.includes('màn hình') || n.includes('display')) return <Monitor size={18} />;
    return <Box size={18} />;
  };

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/Product?searchTerm=${encodeURIComponent(searchTerm)}&pageSize=5`);
        if (res.data && res.data.items) {
          setSuggestions(res.data.items);
        }
      } catch (err) {
        console.error('Lỗi tìm kiếm:', err);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchTerm]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleProductClick = (id) => {
    setShowSuggestions(false);
    navigate(`/product/${id}`);
  };


  useEffect(() => {
    const fetchCartCount = async () => {
      if (token) {
        try {
          const res = await api.get('/Cart');
          if (res.data && res.data.items) {
            const count = res.data.items.reduce((sum, item) => sum + item.quantity, 0);
            setCartCount(count);
          }
        } catch (err) {
          console.error('Lỗi lấy số lượng giỏ hàng:', err);
        }
      } else {
        setCartCount(0);
      }
    };

    fetchCartCount();

    const handleCartUpdated = () => {
      fetchCartCount();
    };

    window.addEventListener('cartUpdated', handleCartUpdated);
    return () => {
      window.removeEventListener('cartUpdated', handleCartUpdated);
    };
  }, [token]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const isAdminOrStaff = ['admin', 'staff'].includes(user?.role?.toLowerCase());
  const accountMobilePath = token
    ? isAdminOrStaff
      ? user?.role?.toLowerCase() === 'staff'
        ? '/admin/workspace'
        : '/admin/dashboard'
      : '/account/profile'
    : '/login';

  return (
    <div className="cps-layout">
      {/* Mobile Promo Ticker Strip (CellphoneS style) */}
      <div className="cps-mobile-promo-bar">
        <span>Chính hãng VN/A • Bảo hành 12 tháng • Giao nhanh miễn phí</span>
      </div>

      {/* Header */}
      <header className="cps-header">
        <div className="cps-container cps-header-inner">
          <button
            type="button"
            className="cps-mobile-menu-btn"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Mở menu"
          >
            <Menu size={22} />
          </button>

          <Link to="/" className="cps-logo">
            <span className="cps-logo-short" aria-hidden="true">A</span>
            <span className="cps-logo-full">Apple Store</span>
          </Link>

          <div className="cps-search-box" ref={searchBoxRef}>
            <Search className="cps-search-icon-left" size={18} />
            <input 
              type="text" 
              placeholder="Bạn cần tìm gì?" 
              className="cps-search-input" 
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => {
                if (searchTerm.trim() !== '') setShowSuggestions(true);
              }}
            />
            {searchTerm && (
              <button className="cps-clear-btn" onClick={() => { setSearchTerm(''); setSuggestions([]); }}>
                <X size={16} />
              </button>
            )}

            {/* Suggestions Dropdown */}
            {showSuggestions && searchTerm.trim() !== '' && (
              <div className="cps-search-suggestions">
                <div className="suggestions-section-title fire">
                  <span role="img" aria-label="fire">🔥</span> Sản phẩm gợi ý
                </div>
                
                {isSearching ? (
                  <div className="suggestions-loading">Đang tìm kiếm...</div>
                ) : suggestions.length > 0 ? (
                  <div className="suggestions-list">
                    {suggestions.map(product => {
                      const discountPrice = product.startingPrice || 0;
                      const originalPrice = discountPrice > 0 ? discountPrice + 1000000 : 0;
                      return (
                        <div key={product.id} className="suggestion-item" onClick={() => handleProductClick(product.id)}>
                          <img
                            src={product.thumbnailUrl ? (product.thumbnailUrl.startsWith('/') ? `${API_BASE_URL}${product.thumbnailUrl}` : product.thumbnailUrl) : 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=120&q=80'}
                            alt={product.name}
                          />
                          <div className="suggestion-info">
                            <h4>{product.name} | Chính hãng</h4>
                            <div className="suggestion-price">
                              <span className="price-discount">{new Intl.NumberFormat('vi-VN').format(discountPrice)}</span>
                              {originalPrice > 0 && (
                                <span className="price-original">{new Intl.NumberFormat('vi-VN').format(originalPrice)}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="suggestions-empty">Không tìm thấy sản phẩm nào</div>
                )}
              </div>
            )}
          </div>

          <div className="cps-header-actions">
            <Link to="/compare" className="cps-action-item header-cart-item cps-hide-mobile">
              <ArrowLeftRight size={24} />
              <span>So<br />sánh</span>
              {compareItems.length > 0 && <span className="cart-badge">{compareItems.length}</span>}
            </Link>

            <Link to="/cart" className="cps-action-item header-cart-item cps-header-cart-mobile">
              <ShoppingCart size={24} />
              <span>Giỏ<br />hàng</span>
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </Link>

            {token ? (
              isAdminOrStaff ? (
                <div className="cps-user-dropdown cps-hide-mobile">
                  <div className="cps-action-item user-item">
                    <User size={24} />
                    <span>{user?.fullName || (user?.role?.toLowerCase() === 'staff' ? 'Nhân viên' : 'Admin')}</span>
                  </div>
                  <div className="cps-dropdown-menu">
                    <Link to="/account/profile" className="cps-dropdown-link">Trang cá nhân</Link>
                    <Link
                      to={user?.role?.toLowerCase() === 'staff' ? '/admin/workspace' : '/admin/dashboard'}
                      className="cps-dropdown-link text-primary"
                    >
                      {user?.role?.toLowerCase() === 'staff' ? 'Portal Nhân viên' : 'Trang quản trị'}
                    </Link>
                    <button onClick={handleLogout} className="cps-dropdown-link text-danger w-full text-left">Đăng xuất</button>
                  </div>
                </div>
              ) : (
                <Link to="/account/profile" className="cps-action-item user-item cps-hide-mobile" style={{ textDecoration: 'none' }}>
                  <User size={24} />
                  <span>{user?.fullName || 'Smember'}</span>
                </Link>
              )
            ) : (
              <Link to="/login" className="cps-action-item user-item cps-hide-mobile">
                <User size={24} />
                <span>Đăng<br />nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="cps-main">
        <Outlet />
      </main>

      {/* Floating Product Comparison Tray */}
      <CompareFloatingBar />

      {/* Floating Real-time AI Shopping Assistant */}
      <AIChatBox />

      {/* Footer */}
      <footer className="cps-footer">
        <div className="cps-container">
          <div className="footer-grid">
            <div className="footer-col footer-brand-col">
              <div className="footer-brand-logo">Apple Store</div>
              <p className="footer-brand-desc">
                Hệ thống thương mại điện tử kinh doanh điện thoại, laptop, máy tính bảng và phụ kiện công nghệ chính hãng.
              </p>
              <div className="footer-contact-list">
                <p><strong>Hỗ trợ trực tuyến:</strong> Trợ lý AI & Nhân viên CSKH ngay góc dưới màn hình</p>
                <p><strong>Tích hợp:</strong> So sánh cấu hình, tích điểm Hạng thành viên VIP</p>
              </div>
            </div>

            <div className="footer-col">
              <h3>Danh Mục Sản Phẩm</h3>
              <ul>
                {drawerCategories.length > 0 ? (
                  drawerCategories.map((cat) => (
                    <li key={`footer-cat-${cat.id}`}>
                      <Link to={`/category/${cat.id}`}>{cat.name}</Link>
                    </li>
                  ))
                ) : (
                  <li><Link to="/">Tất cả sản phẩm</Link></li>
                )}
              </ul>
            </div>

            <div className="footer-col">
              <h3>Mua Sắm & Tài Khoản</h3>
              <ul>
                <li><Link to="/">Trang chủ</Link></li>
                <li><Link to="/cart">Giỏ hàng của bạn</Link></li>
                <li><Link to="/compare">So sánh sản phẩm</Link></li>
                <li><Link to={token ? '/account/orders' : '/login'}>Đơn hàng của tôi</Link></li>
                <li><Link to={token ? '/account/profile' : '/login'}>Hồ sơ & Hạng thành viên</Link></li>
                {!token && <li><Link to="/register">Đăng ký tài khoản</Link></li>}
              </ul>
            </div>

            <div className="footer-col">
              <h3>Thanh Toán & Tiện Ích</h3>
              <div className="footer-payment-badges">
                <span className="footer-pay-badge">VietQR • SePay</span>
                <span className="footer-pay-badge">COD Nhận hàng</span>
              </div>
              <ul className="footer-policy-list">
                <li>Xác nhận thanh toán VietQR tự động</li>
                <li>Áp dụng Mã giảm giá (Coupon) & Chiết khấu VIP</li>
                <li>Xác thực tài khoản OTP & Hóa đơn qua Email</li>
                <li>Chat trực tuyến realtime với Nhân viên CSKH</li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>&copy; {new Date().getFullYear()} Apple Store. All rights reserved.</span>
            <span className="footer-bottom-sub">Hệ thống bán lẻ thiết bị di động & công nghệ</span>
          </div>
        </div>
      </footer>

      {/* Mobile Unified Slide-out Drawer (Account + Categories) */}
      {mobileDrawerOpen && (
        <div
          className="cps-mobile-drawer-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`cps-mobile-drawer ${mobileDrawerOpen ? 'open' : ''}`} aria-label="Menu di động">
        <div className="cps-drawer-header">
          <div className="cps-drawer-user">
            <div className="cps-drawer-avatar">
              <User size={22} />
            </div>
            <div className="cps-drawer-user-info">
              <div className="cps-drawer-user-name">
                {token ? (user?.fullName || 'Thành viên') : 'Chào bạn!'}
              </div>
              <div className="cps-drawer-user-sub">
                {token
                  ? isAdminOrStaff
                    ? user?.role?.toLowerCase() === 'staff'
                      ? 'Nhân viên CSKH'
                      : 'Quản trị viên'
                    : 'Thành viên Apple Store'
                  : 'Đăng nhập để nhận ưu đãi'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="cps-drawer-close"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="cps-drawer-body">
          {/* Account Section */}
          <div className="cps-drawer-section">
            <div className="cps-drawer-section-title">Tài khoản</div>
            {token ? (
              <div className="cps-drawer-links">
                <Link to="/account/profile" className={`cps-drawer-link ${location.pathname === '/account/profile' ? 'active' : ''}`}>
                  <User size={18} /> <span>Hồ sơ của tôi</span>
                </Link>
                <Link to="/account/orders" className={`cps-drawer-link ${location.pathname === '/account/orders' ? 'active' : ''}`}>
                  <Package size={18} /> <span>Lịch sử mua hàng</span>
                </Link>
                <Link to="/account/password" className={`cps-drawer-link ${location.pathname === '/account/password' ? 'active' : ''}`}>
                  <Key size={18} /> <span>Đổi mật khẩu</span>
                </Link>
                {isAdminOrStaff && (
                  <Link
                    to={user?.role?.toLowerCase() === 'staff' ? '/admin/workspace' : '/admin/dashboard'}
                    className="cps-drawer-link highlight"
                  >
                    <ShieldCheck size={18} />
                    <span>{user?.role?.toLowerCase() === 'staff' ? 'Portal Nhân viên' : 'Trang quản trị'}</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="cps-drawer-auth-row">
                <Link to="/login" className="cps-drawer-auth-btn primary">Đăng nhập</Link>
                <Link to="/register" className="cps-drawer-auth-btn">Đăng ký</Link>
              </div>
            )}
          </div>

          {/* Categories Section */}
          {drawerCategories.length > 0 && (
            <div className="cps-drawer-section">
              <div className="cps-drawer-section-title">Danh mục sản phẩm</div>
              <div className="cps-drawer-links">
                {drawerCategories.map((cat) => (
                  <Link
                    key={`drawer-cat-${cat.id}`}
                    to={`/category/${cat.id}`}
                    className={`cps-drawer-link ${location.pathname === `/category/${cat.id}` ? 'active' : ''}`}
                  >
                    {getCategoryIcon(cat.name)}
                    <span>{cat.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {token && (
          <div className="cps-drawer-footer">
            <button
              type="button"
              className="cps-drawer-logout-btn"
              onClick={() => {
                setMobileDrawerOpen(false);
                handleLogout();
              }}
            >
              <LogOut size={18} />
              <span>Đăng xuất</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Bottom Navigation Bar (CellphoneS Style) */}
      <nav className="cps-mobile-bottom-nav" aria-label="Điều hướng điện thoại">
        <Link
          to="/"
          className={`cps-bottom-nav-item ${location.pathname === '/' ? 'active' : ''}`}
        >
          <span className="cps-bottom-nav-icon-wrap">
            <Home size={20} />
          </span>
          <span>Trang chủ</span>
        </Link>

        <Link
          to="/compare"
          className={`cps-bottom-nav-item ${location.pathname.startsWith('/compare') ? 'active' : ''}`}
        >
          <span className="cps-bottom-nav-icon-wrap">
            <ArrowLeftRight size={20} />
            {compareItems.length > 0 && (
              <span className="cps-bottom-nav-badge">{compareItems.length}</span>
            )}
          </span>
          <span>So sánh</span>
        </Link>

        <Link
          to="/cart"
          className={`cps-bottom-nav-item ${location.pathname.startsWith('/cart') ? 'active' : ''}`}
        >
          <span className="cps-bottom-nav-icon-wrap">
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span className="cps-bottom-nav-badge">{cartCount > 99 ? '99+' : cartCount}</span>
            )}
          </span>
          <span>Giỏ hàng</span>
        </Link>

        <Link
          to={token ? '/account/orders' : '/login'}
          className={`cps-bottom-nav-item ${location.pathname.startsWith('/account/orders') ? 'active' : ''}`}
        >
          <span className="cps-bottom-nav-icon-wrap">
            <ClipboardList size={20} />
          </span>
          <span>Đơn hàng</span>
        </Link>

        <Link
          to={accountMobilePath}
          className={`cps-bottom-nav-item ${
            location.pathname.startsWith('/account/profile') ||
            location.pathname.startsWith('/login') ||
            location.pathname.startsWith('/admin')
              ? 'active'
              : ''
          }`}
        >
          <span className="cps-bottom-nav-icon-wrap">
            {isAdminOrStaff ? <ShieldCheck size={20} /> : <User size={20} />}
          </span>
          <span>{isAdminOrStaff ? (user?.role?.toLowerCase() === 'staff' ? 'Staff' : 'Admin') : token ? 'Tài khoản' : 'Đăng nhập'}</span>
        </Link>
      </nav>
    </div>
  );
}
