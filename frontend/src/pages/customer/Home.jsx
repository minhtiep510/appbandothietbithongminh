import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Laptop,
  Tablet,
  Watch,
  Headphones,
  Monitor,
  Box,
  ArrowLeftRight,
  Check,
  Sparkles,
  ArrowRight,
  Ticket,
  Copy,
  ShieldCheck,
  Truck,
  RefreshCw,
  CreditCard
} from 'lucide-react';
import api, { API_BASE_URL } from '../../services/api';
import { useCompare } from '../../context/CompareContext';
import '../../styles/Home.css';
import BannerSlider from '../../components/BannerSlider';

const FALLBACK_DEVICE_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><rect width='240' height='240' rx='24' fill='%23f5f5f7'/><rect x='76' y='36' width='88' height='168' rx='16' fill='%23ffffff' stroke='%23cbd5e1' stroke-width='4'/><circle cx='120' cy='50' r='3' fill='%2394a3b8'/><rect x='104' y='190' width='32' height='4' rx='2' fill='%2394a3b8'/></svg>";

const resolveProdImg = (url) => {
  if (!url) return FALLBACK_DEVICE_SVG;
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
};

const formatVnd = (price) => `${new Intl.NumberFormat('vi-VN').format(price || 0)} đ`;

const formatDateVi = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN');
};

export default function Home() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [copiedCode, setCopiedCode] = useState('');
  const { toggleCompare, isInCompare } = useCompare();
  const PAGE_SIZE = 10;

  const newCarouselRef = useRef(null);
  const productGridTopRef = useRef(null);

  const scrollCarousel = (ref, direction) => {
    if (ref.current) {
      const scrollAmount = direction === 'left' ? -340 : 340;
      ref.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [prodRes, catRes, couponRes] = await Promise.all([
          api.get('/Product?page=1&pageSize=200'),
          api.get('/Category?page=1&pageSize=100'),
          api.get('/Coupon').catch(() => ({ data: [] }))
        ]);

        if (prodRes.data && prodRes.data.items) setProducts(prodRes.data.items);
        else if (Array.isArray(prodRes.data)) setProducts(prodRes.data);

        if (catRes.data && catRes.data.items) setCategories(catRes.data.items);
        else if (Array.isArray(catRes.data)) setCategories(catRes.data);

        const rawCoupons = Array.isArray(couponRes.data) ? couponRes.data : [];
        const now = new Date();
        const activeCoupons = rawCoupons.filter(
          (c) =>
            c.isActive &&
            (!c.expirationDate || new Date(c.expirationDate) >= now) &&
            (!c.usageLimit || (Number(c.timesUsed) || 0) < Number(c.usageLimit))
        );
        setCoupons(activeCoupons);
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Scroll reveal animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('animate-fade-in-up');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    const timer = setTimeout(() => {
      const elements = document.querySelectorAll('.animate-on-scroll');
      elements.forEach((el) => observer.observe(el));
    }, 80);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [products, categories, coupons, selectedCategory, currentPage]);

  // Lọc sản phẩm theo danh mục đang chọn
  const filteredProducts = useMemo(() => {
    return selectedCategory === 'all'
      ? products
      : products.filter((p) => String(p.categoryId) === String(selectedCategory));
  }, [products, selectedCategory]);

  const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  const pagedProducts = filteredProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Gom nhóm sản phẩm theo đúng các danh mục thực tế trong DB
  const categorySections = useMemo(() => {
    return categories
      .map((cat) => {
        const items = products.filter((p) => String(p.categoryId) === String(cat.id));
        return {
          cat,
          items,
          count: items.length,
          coverImage: items[0]?.thumbnailUrl || ''
        };
      })
      .filter((section) => section.count > 0);
  }, [categories, products]);

  // Bento Grid lấy hoàn toàn từ các danh mục thực tế trong DB (tối đa 5 danh mục đầu có sản phẩm)
  const bentoItems = useMemo(() => {
    const layouts = [
      { size: 'bento-large', theme: 'bento-dark' },
      { size: 'bento-medium', theme: 'bento-slate' },
      { size: 'bento-small', theme: 'bento-light' },
      { size: 'bento-small', theme: 'bento-warm' },
      { size: 'bento-medium', theme: 'bento-indigo' }
    ];
    return categorySections.slice(0, 5).map((sec, idx) => ({
      cat: sec.cat,
      count: sec.count,
      image: sec.coverImage,
      ...layouts[idx]
    }));
  }, [categorySections]);

  // Sản phẩm mới nhất từ DB
  const newestProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const ta = a.createdDate ? new Date(a.createdDate).getTime() : 0;
        const tb = b.createdDate ? new Date(b.createdDate).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return String(b.id).localeCompare(String(a.id));
      })
      .slice(0, 10);
  }, [products]);

  const handleCategoryChange = (catId) => {
    setSelectedCategory(catId);
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    if (productGridTopRef.current) {
      productGridTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyCoupon = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 2000);
  };

  const getCategoryIcon = (name) => {
    const n = name.toLowerCase();
    if (n.includes('iphone') || n.includes('samsung') || n.includes('điện thoại') || n.includes('phone')) return <Smartphone />;
    if (n.includes('mac') || n.includes('laptop')) return <Laptop />;
    if (n.includes('ipad') || n.includes('tablet')) return <Tablet />;
    if (n.includes('watch') || n.includes('đồng hồ')) return <Watch />;
    if (n.includes('airpods') || n.includes('tai nghe') || n.includes('audio')) return <Headphones />;
    if (n.includes('màn hình') || n.includes('display')) return <Monitor />;
    return <Box />;
  };

  const renderProductCard = (product, keyPrefix = 'prod') => {
    const compared = isInCompare(product.id);
    return (
      <Link to={`/product/${product.id}`} key={`${keyPrefix}-${product.id}`} className="cps-product-card">
        <button
          type="button"
          className={`cps-compare-chip-btn cps-card-compare-pos ${compared ? 'active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleCompare(product);
          }}
          title="So sánh sản phẩm này"
        >
          {compared ? <Check size={13} /> : <ArrowLeftRight size={13} />}
          <span>{compared ? 'Đã chọn' : 'So sánh'}</span>
        </button>
        <div className="cps-product-image">
          <img
            src={resolveProdImg(product.thumbnailUrl)}
            alt={product.name}
            loading="lazy"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = FALLBACK_DEVICE_SVG;
            }}
          />
        </div>
        <div className="cps-product-info">
          <h3 className="cps-product-name">{product.name}</h3>
          {product.startingPrice > 0 && (
            <div className="cps-product-price-highlight">{formatVnd(product.startingPrice)}</div>
          )}
        </div>
      </Link>
    );
  };

  return (
    <div className="cps-home">
      <div className="cps-container">
        {/* 1. Thanh Danh mục từ DB */}
        {!loading && categories.length > 0 && (
          <nav className="cps-home-menu animate-on-scroll">
            <ul className="cps-menu-list">
              {categories.map((cat) => (
                <li key={`nav-${cat.id}`}>
                  <Link to={`/category/${cat.id}`} className="cps-menu-item">
                    {getCategoryIcon(cat.name)}
                    <span>{cat.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* 2. Banner động từ DB */}
        <BannerSlider mode="grid" />

        {/* 3. Mã giảm giá (Coupon) thực tế đang hoạt động trong DB */}
        {!loading && coupons.length > 0 && (
          <section className="home-coupons-section animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow"><Ticket size={14} /> ƯU ĐÃI TỪ HỆ THỐNG</span>
                <h2 className="home-section-title">Mã Giảm Giá Đang Áp Dụng</h2>
              </div>
              <span className="home-product-count-pill">{coupons.length} mã khả dụng</span>
            </div>
            <div className="home-coupons-grid">
              {coupons.map((c) => {
                const isCopied = copiedCode === c.code;
                return (
                  <div key={c.id || c.code} className="home-coupon-card">
                    <div className="home-coupon-left">
                      <span className="home-coupon-code">{c.code}</span>
                      <strong className="home-coupon-discount">Giảm {formatVnd(c.discountAmount)}</strong>
                      <p className="home-coupon-cond">
                        {c.minimumOrderAmount > 0
                          ? `Đơn tối thiểu ${formatVnd(c.minimumOrderAmount)}`
                          : 'Áp dụng cho mọi đơn hàng'}
                      </p>
                      <div className="home-coupon-meta">
                        {c.requiredRank && c.requiredRank !== 'All' && (
                          <span className="home-coupon-rank">Hạng: {c.requiredRank}</span>
                        )}
                        {c.expirationDate && (
                          <span>HSD: {formatDateVi(c.expirationDate)}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`home-coupon-copy-btn ${isCopied ? 'copied' : ''}`}
                      onClick={() => handleCopyCoupon(c.code)}
                    >
                      {isCopied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{isCopied ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Bento Grid Danh mục thực tế từ DB */}
        {!loading && bentoItems.length >= 2 && (
          <section className="home-bento-showcase animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow"><Sparkles size={14} /> DANH MỤC SẢN PHẨM</span>
                <h2 className="home-section-title">Khám phá theo danh mục</h2>
              </div>
              <span className="home-product-count-pill">{categories.length} danh mục</span>
            </div>

            <div className="home-bento-grid">
              {bentoItems.map((item) => (
                <Link
                  to={`/category/${item.cat.id}`}
                  key={`bento-${item.cat.id}`}
                  className={`home-bento-card ${item.size} ${item.theme}`}
                >
                  <div className="home-bento-text">
                    <span className="home-bento-count">{item.count} sản phẩm</span>
                    <h3>{item.cat.name}</h3>
                    {item.cat.description && <p>{item.cat.description}</p>}
                    <span className="home-bento-cta">
                      Xem danh mục <ArrowRight size={14} />
                    </span>
                  </div>
                  {item.image && (
                    <div className="home-bento-media">
                      <img
                        src={resolveProdImg(item.image)}
                        alt={item.cat.name}
                        loading="lazy"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = FALLBACK_DEVICE_SVG;
                        }}
                      />
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 5. Bộ lọc & Lưới Tất Cả Sản Phẩm từ DB */}
        {!loading && categories.length > 0 && (
          <section className="home-category-tabs animate-on-scroll" ref={productGridTopRef}>
            <div className="home-category-header">
              <div>
                <span className="home-eyebrow">KHO SẢN PHẨM</span>
                <h2 className="home-category-title">Tất Cả Sản Phẩm</h2>
              </div>
              <span className="home-product-count-pill">{filteredProducts.length} sản phẩm</span>
            </div>
            <div className="home-category-list">
              <button
                className={`home-cat-tab ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => handleCategoryChange('all')}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  className={`home-cat-tab ${selectedCategory === String(cat.id) ? 'active' : ''}`}
                  onClick={() => handleCategoryChange(String(cat.id))}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {!loading && filteredProducts.length > 0 && (
          <section className="cps-block-products animate-on-scroll">
            <div className="cps-product-grid">
              {pagedProducts.map((product) => renderProductCard(product, 'main'))}
            </div>

            {totalPages > 1 && (
              <div className="home-pagination">
                <button
                  className="home-page-btn"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  &#8249;
                </button>
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i}
                    className={`home-page-btn ${currentPage === i + 1 ? 'active' : ''}`}
                    onClick={() => handlePageChange(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  className="home-page-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  &#8250;
                </button>
              </div>
            )}
          </section>
        )}

        {/* Loading skeleton */}
        {loading && (
          <section className="cps-block-products">
            <div className="cps-product-grid">
              {[...Array(10)].map((_, index) => (
                <div key={index} className="cps-skeleton-card"></div>
              ))}
            </div>
          </section>
        )}

        {!loading && filteredProducts.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#86868b' }}>
            <p style={{ fontSize: '1.1rem' }}>Không có sản phẩm nào trong danh mục này.</p>
          </div>
        )}

        {/* 6. Thế hệ mới nhất - Dark Mode Carousel từ DB */}
        {!loading && newestProducts.length > 0 && (
          <section className="cps-block-products apple-new-arrivals-block dark-mode-section animate-on-scroll">
            <div className="apple-new-arrivals-header">
              <span className="dark-section-eyebrow">MỚI CẬP NHẬT</span>
              <h2 className="apple-new-title">
                <strong>Thế hệ mới nhất.</strong> <span>Sản phẩm mới thêm vào cửa hàng.</span>
              </h2>
            </div>

            <div className="cps-new-arrivals-content">
              <div className="cps-carousel-container">
                <button
                  type="button"
                  className="cps-carousel-btn cps-carousel-prev"
                  onClick={() => scrollCarousel(newCarouselRef, 'left')}
                  aria-label="Trước"
                >
                  <ChevronLeft size={24} />
                </button>

                <div className="cps-product-carousel apple-hero-carousel" ref={newCarouselRef}>
                  {newestProducts.map((product, index) => (
                    <Link
                      to={`/product/${product.id}`}
                      key={`new-${product.id}`}
                      className={`apple-hero-card ${index % 2 === 0 ? 'dark' : 'light'}`}
                    >
                      <div className="apple-hero-info">
                        <span className="apple-hero-label">{product.categoryName || 'MỚI'}</span>
                        <h3 className="apple-hero-name">{product.name}</h3>
                        {product.startingPrice > 0 && (
                          <p className="apple-hero-desc">Từ {formatVnd(product.startingPrice)}</p>
                        )}
                      </div>
                      <div className="apple-hero-image-wrap">
                        <img
                          src={resolveProdImg(product.thumbnailUrl)}
                          alt={product.name}
                          className="apple-hero-image"
                          loading="lazy"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = FALLBACK_DEVICE_SVG;
                          }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>

                <button
                  type="button"
                  className="cps-carousel-btn cps-carousel-next"
                  onClick={() => scrollCarousel(newCarouselRef, 'right')}
                  aria-label="Sau"
                >
                  <ChevronRight size={24} />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 7. Tự động hiển thị Showcase theo TỪNG DANH MỤC có thật trong DB */}
        {!loading &&
          categorySections.map((section) => (
            <section key={`sec-${section.cat.id}`} className="home-spotlight-section animate-on-scroll">
              <div className="home-section-head">
                <div>
                  <span className="home-eyebrow">{section.count} SẢN PHẨM</span>
                  <h2 className="home-section-title">{section.cat.name}</h2>
                </div>
                <Link to={`/category/${section.cat.id}`} className="home-view-all-link">
                  Xem tất cả <ArrowRight size={16} />
                </Link>
              </div>
              <div className="cps-product-grid">
                {section.items.slice(0, 5).map((product) => renderProductCard(product, `cat-${section.cat.id}`))}
              </div>
            </section>
          ))}

        {/* 8. Cam kết dịch vụ */}
        <section className="home-commitments-wrap animate-on-scroll">
          <div className="home-commitments-box">
            <div className="home-commitment-card">
              <div className="home-commitment-icon">
                <ShieldCheck size={32} strokeWidth={1.8} />
              </div>
              <h4>Bảo hành 12 tháng</h4>
              <p>Chính hãng 100%</p>
            </div>
            <div className="home-commitment-card">
              <div className="home-commitment-icon">
                <Truck size={32} strokeWidth={1.8} />
              </div>
              <h4>Giao hàng siêu tốc</h4>
              <p>Miễn phí toàn quốc</p>
            </div>
            <div className="home-commitment-card">
              <div className="home-commitment-icon">
                <RefreshCw size={32} strokeWidth={1.8} />
              </div>
              <h4>Đổi trả 30 ngày</h4>
              <p>Lỗi là đổi mới</p>
            </div>
            <div className="home-commitment-card">
              <div className="home-commitment-icon">
                <CreditCard size={32} strokeWidth={1.8} />
              </div>
              <h4>Thanh toán VietQR</h4>
              <p>Xác nhận tự động 3 giây</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
