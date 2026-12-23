import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  RefreshCw,
  CreditCard,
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
  Flame,
  Clock,
  Sparkles,
  ArrowRight,
  BadgePercent,
  Repeat,
  Zap,
  Award,
  BookOpen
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

export default function Home() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [countdown, setCountdown] = useState({ hours: 5, minutes: 42, seconds: 18 });
  const { toggleCompare, isInCompare } = useCompare();
  const PAGE_SIZE = 10;

  // Refs for carousels & scroll targets
  const newCarouselRef = useRef(null);
  const flashSaleRef = useRef(null);
  const productGridTopRef = useRef(null);

  const scrollCarousel = (ref, direction) => {
    if (ref.current) {
      const scrollAmount = direction === 'left' ? -340 : 340;
      ref.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Live countdown timer for Flash Sale
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 5, minutes: 59, seconds: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [prodRes, catRes] = await Promise.all([
          api.get('/Product?page=1&pageSize=200'),
          api.get('/Category?page=1&pageSize=100')
        ]);

        if (prodRes.data && prodRes.data.items) setProducts(prodRes.data.items);
        else if (Array.isArray(prodRes.data)) setProducts(prodRes.data);

        if (catRes.data && catRes.data.items) setCategories(catRes.data.items);
        else if (Array.isArray(catRes.data)) setCategories(catRes.data);
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Intersection Observer for scroll animations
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
  }, [products, categories, selectedCategory, currentPage]);

  // Lọc sản phẩm theo danh mục đang chọn
  const filteredProducts = useMemo(() => {
    return selectedCategory === 'all'
      ? products
      : products.filter((p) => String(p.categoryId) === String(selectedCategory));
  }, [products, selectedCategory]);

  const totalPages = Math.ceil(filteredProducts.length / PAGE_SIZE);
  const pagedProducts = filteredProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Flash Sale items (pick diverse products across categories)
  const flashSaleProducts = useMemo(() => {
    if (!products.length) return [];
    const priced = products.filter((p) => p.startingPrice > 0);
    const step = Math.max(1, Math.floor(priced.length / 10));
    const picks = [];
    for (let i = 0; i < priced.length && picks.length < 10; i += step) {
      picks.push(priced[i]);
    }
    return picks;
  }, [products]);

  // Helper to find category by keywords
  const findCategoryByKeywords = (keywords) =>
    categories.find((c) => keywords.some((kw) => c.name.toLowerCase().includes(kw)));

  // Spotlight groups for longer, structured homepage
  const phoneCat = findCategoryByKeywords(['iphone', 'điện thoại']);
  const samsungCat = findCategoryByKeywords(['samsung']);
  const laptopCat = findCategoryByKeywords(['macbook', 'laptop']);
  const tabletCat = findCategoryByKeywords(['ipad', 'tablet']);
  const watchCat = findCategoryByKeywords(['watch', 'đồng hồ']);
  const audioCat = findCategoryByKeywords(['airpods', 'tai nghe']);
  const accCat = findCategoryByKeywords(['màn hình', 'phụ kiện']);

  const phoneProducts = useMemo(() => {
    const ids = new Set([phoneCat?.id, samsungCat?.id].filter(Boolean).map(String));
    return products.filter((p) => ids.has(String(p.categoryId))).slice(0, 5);
  }, [products, phoneCat, samsungCat]);

  const laptopTabletProducts = useMemo(() => {
    const ids = new Set([laptopCat?.id, tabletCat?.id].filter(Boolean).map(String));
    return products.filter((p) => ids.has(String(p.categoryId))).slice(0, 5);
  }, [products, laptopCat, tabletCat]);

  const ecosystemProducts = useMemo(() => {
    const ids = new Set([watchCat?.id, audioCat?.id, accCat?.id].filter(Boolean).map(String));
    return products.filter((p) => ids.has(String(p.categoryId))).slice(0, 5);
  }, [products, watchCat, audioCat, accCat]);

  // Bento showcase cards built from real categories & products
  const bentoItems = useMemo(() => {
    const ordered = [phoneCat, laptopCat, tabletCat, watchCat, audioCat].filter(Boolean);
    const meta = [
      { size: 'bento-large', theme: 'bento-dark', tagline: 'Hiệu năng đỉnh cao, camera chuyên nghiệp' },
      { size: 'bento-medium', theme: 'bento-slate', tagline: 'Mỏng nhẹ vượt trội, làm việc cả ngày dài' },
      { size: 'bento-small', theme: 'bento-light', tagline: 'Sáng tạo mọi lúc mọi nơi' },
      { size: 'bento-small', theme: 'bento-warm', tagline: 'Theo dõi sức khỏe thông minh' },
      { size: 'bento-medium', theme: 'bento-indigo', tagline: 'Âm thanh sống động, chống ồn chủ động' }
    ];
    return ordered.slice(0, 5).map((cat, idx) => {
      const catProds = products.filter((p) => String(p.categoryId) === String(cat.id));
      return {
        cat,
        count: catProds.length,
        image: catProds[0]?.thumbnailUrl,
        ...meta[idx]
      };
    });
  }, [products, phoneCat, laptopCat, tabletCat, watchCat, audioCat]);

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
          <div className="cps-product-meta-row">
            <span className="cps-installment-tag">Trả góp 0%</span>
          </div>
        </div>
      </Link>
    );
  };

  const pad2 = (n) => String(n).padStart(2, '0');

  return (
    <div className="cps-home">
      <div className="cps-container">
        {/* 1. Category Navigation Bar */}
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

        {/* 2. Dynamic Banner Slider - Grid layout: 1 lớn + 2 nhỏ */}
        <BannerSlider mode="grid" />

        {/* 3. Quick Promo Highlights Strip */}
        <section className="home-promo-strip animate-on-scroll">
          <div className="home-promo-card">
            <div className="home-promo-icon red"><Repeat size={22} /></div>
            <div>
              <h4>Thu cũ đổi mới</h4>
              <p>Trợ giá lên đến 2.000.000đ</p>
            </div>
          </div>
          <div className="home-promo-card">
            <div className="home-promo-icon blue"><BadgePercent size={22} /></div>
            <div>
              <h4>Trả góp 0% lãi suất</h4>
              <p>Duyệt nhanh qua thẻ & CCCD</p>
            </div>
          </div>
          <div className="home-promo-card">
            <div className="home-promo-icon amber"><Zap size={22} /></div>
            <div>
              <h4>Giao siêu tốc 2H</h4>
              <p>Miễn phí vận chuyển toàn quốc</p>
            </div>
          </div>
          <div className="home-promo-card">
            <div className="home-promo-icon green"><Award size={22} /></div>
            <div>
              <h4>Chính hãng VN/A</h4>
              <p>Bảo hành 1 đổi 1 chuẩn hãng</p>
            </div>
          </div>
        </section>

        {/* 4. Flash Sale Section */}
        {!loading && flashSaleProducts.length > 0 && (
          <section className="home-flash-sale animate-on-scroll">
            <div className="flash-sale-header">
              <div className="flash-sale-title-group">
                <span className="flash-sale-badge">
                  <Flame size={20} fill="#fde047" color="#fde047" />
                  HOT SALE CUỐI TUẦN
                </span>
                <p className="flash-sale-sub">Giá sốc số lượng có hạn — Săn ngay kẻo lỡ</p>
              </div>
              <div className="flash-sale-timer">
                <Clock size={16} />
                <span>Kết thúc sau:</span>
                <div className="timer-boxes">
                  <span className="timer-box">{pad2(countdown.hours)}</span>
                  <span className="timer-sep">:</span>
                  <span className="timer-box">{pad2(countdown.minutes)}</span>
                  <span className="timer-sep">:</span>
                  <span className="timer-box">{pad2(countdown.seconds)}</span>
                </div>
              </div>
            </div>

            <div className="cps-carousel-container">
              <button
                type="button"
                className="cps-carousel-btn cps-carousel-prev"
                onClick={() => scrollCarousel(flashSaleRef, 'left')}
                aria-label="Trước"
              >
                <ChevronLeft size={22} />
              </button>

              <div className="flash-sale-track" ref={flashSaleRef}>
                {flashSaleProducts.map((product, idx) => {
                  const discountPct = [10, 12, 15, 8, 14][idx % 5];
                  const oldPrice = Math.round((product.startingPrice / (1 - discountPct / 100)) / 10000) * 10000;
                  const soldCount = 11 + ((idx * 3) % 8);
                  const soldPercent = Math.min(92, Math.round((soldCount / 20) * 100));
                  return (
                    <Link to={`/product/${product.id}`} key={`flash-${product.id}`} className="flash-card">
                      <span className="flash-discount-pill">-{discountPct}%</span>
                      <div className="flash-card-img">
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
                      <h3 className="flash-card-name">{product.name}</h3>
                      <div className="flash-card-prices">
                        <span className="flash-price-new">{formatVnd(product.startingPrice)}</span>
                        <span className="flash-price-old">{formatVnd(oldPrice)}</span>
                      </div>
                      <div className="flash-progress-wrap">
                        <div className="flash-progress-bar" style={{ width: `${soldPercent}%` }} />
                        <span className="flash-progress-text">Đã bán {soldCount}/20 suất</span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                className="cps-carousel-btn cps-carousel-next"
                onClick={() => scrollCarousel(flashSaleRef, 'right')}
                aria-label="Sau"
              >
                <ChevronRight size={22} />
              </button>
            </div>
          </section>
        )}

        {/* 5. Bento Category Ecosystem Showcase */}
        {!loading && bentoItems.length >= 4 && (
          <section className="home-bento-showcase animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow"><Sparkles size={14} /> HỆ SINH THÁI CÔNG NGHỆ</span>
                <h2 className="home-section-title">Khám phá theo danh mục</h2>
              </div>
              <Link to={`/category/${bentoItems[0].cat.id}`} className="home-view-all-link">
                Xem tất cả <ArrowRight size={16} />
              </Link>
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
                    <p>{item.tagline}</p>
                    <span className="home-bento-cta">
                      Khám phá ngay <ArrowRight size={14} />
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

        {/* 6. Chọn danh mục & Lưới sản phẩm chính */}
        {!loading && categories.length > 0 && (
          <section className="home-category-tabs animate-on-scroll" ref={productGridTopRef}>
            <div className="home-category-header">
              <div>
                <span className="home-eyebrow">GỢI Ý CHO BẠN</span>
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

        {/* Lưới sản phẩm */}
        {!loading && filteredProducts.length > 0 && (
          <section className="cps-block-products animate-on-scroll">
            <div className="cps-product-grid">
              {pagedProducts.map((product) => renderProductCard(product, 'main'))}
            </div>

            {/* Phân trang */}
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

        {/* Không có sản phẩm */}
        {!loading && filteredProducts.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#86868b' }}>
            <p style={{ fontSize: '1.1rem' }}>Không có sản phẩm nào trong danh mục này.</p>
          </div>
        )}

        {/* 7. Showcase Row 1: Điện thoại nổi bật */}
        {!loading && phoneProducts.length > 0 && (
          <section className="home-spotlight-section animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow">SMARTPHONE CHÍNH HÃNG</span>
                <h2 className="home-section-title">Điện Thoại Nổi Bật</h2>
              </div>
              <div className="home-spotlight-links">
                {phoneCat && <Link to={`/category/${phoneCat.id}`} className="home-mini-pill">iPhone</Link>}
                {samsungCat && <Link to={`/category/${samsungCat.id}`} className="home-mini-pill">Samsung</Link>}
                {phoneCat && (
                  <Link to={`/category/${phoneCat.id}`} className="home-view-all-link">
                    Xem tất cả <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </div>
            <div className="cps-product-grid">
              {phoneProducts.map((product) => renderProductCard(product, 'phone'))}
            </div>
          </section>
        )}

        {/* 8. Showcase Row 2: Laptop & Máy tính bảng */}
        {!loading && laptopTabletProducts.length > 0 && (
          <section className="home-spotlight-section animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow">HỌC TẬP & LÀM VIỆC ĐỈNH CAO</span>
                <h2 className="home-section-title">MacBook, Laptop & iPad</h2>
              </div>
              <div className="home-spotlight-links">
                {laptopCat && <Link to={`/category/${laptopCat.id}`} className="home-mini-pill">MacBook & Laptop</Link>}
                {tabletCat && <Link to={`/category/${tabletCat.id}`} className="home-mini-pill">iPad & Tablet</Link>}
                {laptopCat && (
                  <Link to={`/category/${laptopCat.id}`} className="home-view-all-link">
                    Xem tất cả <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </div>
            <div className="cps-product-grid">
              {laptopTabletProducts.map((product) => renderProductCard(product, 'laptop'))}
            </div>
          </section>
        )}

        {/* 9. Thế hệ mới nhất - Dark Mode Apple Hero Carousel */}
        {!loading && products.length > 0 && (
          <section className="cps-block-products apple-new-arrivals-block dark-mode-section animate-on-scroll">
            <div className="apple-new-arrivals-header">
              <span className="dark-section-eyebrow">BỘ SƯU TẬP MỚI NHẤT</span>
              <h2 className="apple-new-title">
                <strong>Thế hệ mới nhất.</strong> <span>Xem ngay có gì mới.</span>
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
                  {[...products]
                    .sort((a, b) => String(b.id).localeCompare(String(a.id)))
                    .slice(0, 10)
                    .map((product, index) => (
                      <Link
                        to={`/product/${product.id}`}
                        key={`new-${product.id}`}
                        className={`apple-hero-card ${index % 2 === 0 ? 'dark' : 'light'}`}
                      >
                        <div className="apple-hero-info">
                          <span className="apple-hero-label">MỚI RA MẮT</span>
                          <h3 className="apple-hero-name">{product.name}</h3>
                          <p className="apple-hero-desc">
                            {product.startingPrice > 0
                              ? `Chỉ từ ${formatVnd(product.startingPrice)}`
                              : product.categoryName || 'Siêu phẩm mới ra mắt'}
                          </p>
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

        {/* 10. Showcase Row 3: Đồng hồ, Tai nghe & Phụ kiện */}
        {!loading && ecosystemProducts.length > 0 && (
          <section className="home-spotlight-section animate-on-scroll">
            <div className="home-section-head">
              <div>
                <span className="home-eyebrow">PHỤ KIỆN & ÂM THANH</span>
                <h2 className="home-section-title">Apple Watch, Tai Nghe & Màn Hình</h2>
              </div>
              <div className="home-spotlight-links">
                {watchCat && <Link to={`/category/${watchCat.id}`} className="home-mini-pill">Apple Watch</Link>}
                {audioCat && <Link to={`/category/${audioCat.id}`} className="home-mini-pill">Tai nghe</Link>}
                {accCat && <Link to={`/category/${accCat.id}`} className="home-mini-pill">Phụ kiện</Link>}
              </div>
            </div>
            <div className="cps-product-grid">
              {ecosystemProducts.map((product) => renderProductCard(product, 'eco'))}
            </div>
          </section>
        )}

        {/* 11. Brand Showcase & Store Metrics */}
        <section className="home-trust-banner animate-on-scroll">
          <div className="trust-top-grid">
            <div className="trust-intro">
              <span className="home-eyebrow">ĐỐI TÁC PHÂN PHỐI CHÍNH HÃNG</span>
              <h2>An tâm mua sắm công nghệ chính hãng tại MobileStore</h2>
              <p>
                Cam kết 100% sản phẩm nguyên seal, đầy đủ hóa đơn VAT, hỗ trợ kỹ thuật trọn đời cùng hệ thống bảo hành chuẩn hãng trên toàn quốc.
              </p>
            </div>
            <div className="trust-stats-grid">
              <div className="trust-stat-box">
                <strong>{products.length || 120}+</strong>
                <span>Sản phẩm chính hãng</span>
              </div>
              <div className="trust-stat-box">
                <strong>50.000+</strong>
                <span>Khách hàng tin chọn</span>
              </div>
              <div className="trust-stat-box">
                <strong>99.4%</strong>
                <span>Đánh giá 5 sao</span>
              </div>
              <div className="trust-stat-box">
                <strong>24/7</strong>
                <span>CSKH & Tư vấn AI</span>
              </div>
            </div>
          </div>

          <div className="trust-brands-row">
            {['Apple', 'Samsung', 'Sony', 'LG', 'Dell', 'Anker', 'Bose', 'JBL'].map((brand) => (
              <span key={brand} className="trust-brand-chip">{brand}</span>
            ))}
          </div>
        </section>

        {/* 12. Góc Công Nghệ & Tư Vấn Chọn Mua */}
        <section className="home-guides-section animate-on-scroll">
          <div className="home-section-head">
            <div>
              <span className="home-eyebrow"><BookOpen size={14} /> GÓC CÔNG NGHỆ</span>
              <h2 className="home-section-title">Tư Vấn Chọn Mua & Xu Hướng</h2>
            </div>
          </div>

          <div className="home-guides-grid">
            <Link to={phoneCat ? `/category/${phoneCat.id}` : '/'} className="guide-card">
              <div className="guide-tag">So sánh Flagship</div>
              <h3>iPhone 16 Pro Max hay Samsung S25 Ultra: Đâu là lựa chọn tối ưu cho bạn?</h3>
              <p>Phân tích chi tiết camera zoom quang học, thời lượng pin thực tế và hệ sinh thái AI giúp bạn chốt đơn chuẩn xác.</p>
              <span className="guide-link">Xem dòng điện thoại <ArrowRight size={15} /></span>
            </Link>

            <Link to={laptopCat ? `/category/${laptopCat.id}` : '/'} className="guide-card">
              <div className="guide-tag">Gợi ý Laptop 2026</div>
              <h3>Top MacBook & Ultrabook mỏng nhẹ pin trâu nhất cho sinh viên và dân IT</h3>
              <p>Tổng hợp cấu hình tối ưu RAM 16GB+, màn hình sắc nét, cân mượt lập trình, đồ họa và di chuyển linh hoạt.</p>
              <span className="guide-link">Khám phá Laptop <ArrowRight size={15} /></span>
            </Link>

            <Link to={audioCat ? `/category/${audioCat.id}` : '/'} className="guide-card">
              <div className="guide-tag">Âm thanh & Phụ kiện</div>
              <h3>Bí quyết chọn tai nghe chống ồn ANC và đồng hồ thông minh đồng bộ</h3>
              <p>Tối ưu trải nghiệm nghe nhạc không dây, gọi thoại rõ nét và theo dõi sức khỏe chính xác mỗi ngày.</p>
              <span className="guide-link">Xem tai nghe & phụ kiện <ArrowRight size={15} /></span>
            </Link>
          </div>
        </section>

        {/* 13. Service Policies */}
        <section className="cps-services-section animate-on-scroll">
          <div className="cps-service-item">
            <ShieldCheck size={40} color="#d70018" />
            <div className="cps-service-text">
              <h4>Bảo hành 12 tháng</h4>
              <p>Chính hãng 100%</p>
            </div>
          </div>
          <div className="cps-service-item">
            <Truck size={40} color="#d70018" />
            <div className="cps-service-text">
              <h4>Giao hàng siêu tốc</h4>
              <p>Miễn phí toàn quốc</p>
            </div>
          </div>
          <div className="cps-service-item">
            <RefreshCw size={40} color="#d70018" />
            <div className="cps-service-text">
              <h4>Đổi trả 30 ngày</h4>
              <p>Lỗi là đổi mới</p>
            </div>
          </div>
          <div className="cps-service-item">
            <CreditCard size={40} color="#d70018" />
            <div className="cps-service-text">
              <h4>Thanh toán linh hoạt</h4>
              <p>Trả góp 0% lãi suất</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
