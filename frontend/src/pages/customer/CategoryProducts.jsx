import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { PackageX, ChevronRight, ChevronLeft, ChevronDown, ArrowLeftRight, Check, Sparkles, SlidersHorizontal } from 'lucide-react';
import api, { API_BASE_URL } from '../../services/api';
import { useCompare } from '../../context/CompareContext';
import '../../styles/CategoryProducts.css';
import BannerSlider from '../../components/BannerSlider';

const FALLBACK_DEVICE_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><rect width='240' height='240' rx='24' fill='%23f5f5f7'/><rect x='76' y='36' width='88' height='168' rx='16' fill='%23ffffff' stroke='%23cbd5e1' stroke-width='4'/><circle cx='120' cy='50' r='3' fill='%2394a3b8'/><rect x='104' y='190' width='32' height='4' rx='2' fill='%2394a3b8'/></svg>";

const resolveProdImg = (url) => {
  if (!url) return FALLBACK_DEVICE_SVG;
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
};

const PRICE_RANGES = [
  { key: 'all', label: 'Tất cả mức giá', min: 0, max: Infinity },
  { key: 'under10', label: 'Dưới 10 triệu', min: 0, max: 10000000 },
  { key: '10to20', label: '10 – 20 triệu', min: 10000000, max: 20000000 },
  { key: '20to30', label: '20 – 30 triệu', min: 20000000, max: 30000000 },
  { key: 'over30', label: 'Trên 30 triệu', min: 30000000, max: Infinity },
];

export default function CategoryProducts() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('Đang tải...');
  const [loading, setLoading] = useState(true);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [sortBy, setSortBy] = useState('Theo Khuyến Nghị');
  const [priceRange, setPriceRange] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const gridTopRef = useRef(null);
  const { toggleCompare, isInCompare } = useCompare();
  const PAGE_SIZE = 8;

  const sortOptions = [
    'Theo Khuyến Nghị',
    'Mới Nhất',
    'Phổ Biến Nhất',
    'Giá: từ thấp đến cao',
    'Giá: từ cao đến thấp',
  ];

  const getFilteredAndSortedProducts = () => {
    const activeRange = PRICE_RANGES.find((r) => r.key === priceRange) || PRICE_RANGES[0];
    let list = products.filter((p) => {
      const price = p.startingPrice || p.price || 0;
      return price >= activeRange.min && price <= activeRange.max;
    });

    switch (sortBy) {
      case 'Giá: từ thấp đến cao':
        list.sort((a, b) => (a.startingPrice || 0) - (b.startingPrice || 0));
        break;
      case 'Giá: từ cao đến thấp':
        list.sort((a, b) => (b.startingPrice || 0) - (a.startingPrice || 0));
        break;
      case 'Mới Nhất':
        list.sort((a, b) => String(b.id).localeCompare(String(a.id)));
        break;
      default:
        break;
    }
    return list;
  };

  const displayedProducts = getFilteredAndSortedProducts();
  const totalPages = Math.max(1, Math.ceil(displayedProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedProducts = displayedProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setCurrentPage(1);
  }, [id, sortBy, priceRange]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === safePage) return;
    setCurrentPage(newPage);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    setPriceRange('all');
    const fetchCategoryAndProducts = async () => {
      setLoading(true);
      try {
        const catRes = await api.get('/Category');
        let cats = [];
        if (catRes.data && catRes.data.items) {
          cats = catRes.data.items;
        } else if (Array.isArray(catRes.data)) {
          cats = catRes.data;
        }
        setAllCategories(cats);

        const currentCat = cats.find((c) => String(c.id) === String(id));
        if (currentCat) {
          setCategoryName(currentCat.name);
        } else {
          setCategoryName('Danh mục không xác định');
        }

        const prodRes = await api.get(`/Product?page=1&pageSize=100&categoryId=${id}`);
        if (prodRes.data && prodRes.data.items) {
          setProducts(prodRes.data.items);
        } else if (Array.isArray(prodRes.data)) {
          setProducts(prodRes.data.filter((p) => String(p.categoryId) === String(id)));
        }
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu danh mục:', err);
        setCategoryName('Lỗi tải danh mục');
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryAndProducts();
  }, [id]);

  return (
    <div className="category-page-wrapper">
      <div className="cps-container">

        {/* Breadcrumb */}
        <div className="cps-breadcrumb category-breadcrumb">
          <span onClick={() => navigate('/')}>Trang chủ</span>
          <ChevronRight size={14} />
          <span className="active">{categoryName}</span>
        </div>

        {/* Category Hero Banner */}
        <div className="category-banner">
          <div className="category-hero-pill">
            <Sparkles size={13} />
            <span>Chính hãng VN/A • Bảo hành 12 tháng • Trả góp 0%</span>
          </div>
          <h1 className="category-banner-title">Mua {categoryName}.</h1>
          <p className="category-banner-subtitle">Thiết kế đẳng cấp, hiệu năng vượt trội — lựa chọn hoàn hảo dành cho bạn.</p>

          {/* Quick Category Switcher Pills */}
          {allCategories.length > 0 && (
            <div className="category-quick-pills">
              {allCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`category-quick-pill ${String(cat.id) === String(id) ? 'active' : ''}`}
                  onClick={() => navigate(`/category/${cat.id}`)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Banner Slider */}
        <BannerSlider />

        {/* Filter & Sort Card */}
        <div className="category-filter-section" ref={gridTopRef}>
          <div className="filter-card">
            <div className="filter-top-bar">
              <div className="filter-info">
                <span className="filter-label">
                  <SlidersHorizontal size={15} /> Bộ lọc
                </span>
                <span className="filter-divider">|</span>
                <span className="filter-results">
                  <strong>{displayedProducts.length}</strong> sản phẩm
                </span>
              </div>

              <div className="filter-sort">
                <span className="sort-label">Sắp xếp:</span>
                <div className="sort-dropdown-container">
                  <button
                    type="button"
                    className={`sort-dropdown-button ${showSortDropdown ? 'open' : ''}`}
                    onClick={() => setShowSortDropdown(!showSortDropdown)}
                  >
                    <span>{sortBy}</span>
                    <ChevronDown size={16} className="sort-chevron" />
                  </button>
                  {showSortDropdown && (
                    <div className="sort-dropdown-menu">
                      {sortOptions.map((option, idx) => (
                        <div
                          key={idx}
                          className={`sort-option ${sortBy === option ? 'selected' : ''}`}
                          onClick={() => {
                            setSortBy(option);
                            setShowSortDropdown(false);
                          }}
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Price Filter Chips */}
            <div className="filter-bottom-bar">
              {PRICE_RANGES.map((range) => (
                <button
                  key={range.key}
                  type="button"
                  className={`filter-pill-button ${priceRange === range.key ? 'active' : ''}`}
                  onClick={() => setPriceRange(range.key)}
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="cps-product-grid category-products-grid">
            {[...Array(8)].map((_, index) => (
              <div key={index} className="cps-skeleton-card"></div>
            ))}
          </div>
        ) : displayedProducts.length > 0 ? (
          <>
          <div className="cps-product-grid category-products-grid" key={`${id}-${sortBy}-${priceRange}-${safePage}`}>
            {pagedProducts.map((product, index) => {
              const compared = isInCompare(product.id);
              return (
                <Link
                  to={`/product/${product.id}`}
                  key={product.id}
                  className="cps-product-card-new cat-card-animate"
                  style={{ '--card-index': index }}
                >
                  <div className="cps-card-top-bar">
                    <span className="cps-card-cat-badge">{categoryName}</span>
                    <button
                      type="button"
                      className={`cps-compare-chip-btn ${compared ? 'active' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleCompare({
                          ...product,
                          thumbnailUrl: resolveProdImg(product.thumbnailUrl),
                          categoryName,
                        });
                      }}
                    >
                      {compared ? <Check size={13} /> : <ArrowLeftRight size={13} />}
                      <span>{compared ? 'Đã chọn' : 'So sánh'}</span>
                    </button>
                  </div>

                  <div className="cps-card-image-wrapper">
                    <img
                      src={resolveProdImg(product.thumbnailUrl)}
                      alt={product.name}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = FALLBACK_DEVICE_SVG;
                      }}
                    />
                    <div className="cps-learn-more">Xem chi tiết</div>
                  </div>

                  <div className="cps-card-header">
                    <h3 className="cps-product-title">{product.name}</h3>
                    <div className="cps-card-perks">
                      <span className="cps-perk-tag">Trả góp 0%</span>
                      <span className="cps-perk-tag stock">Sẵn hàng</span>
                    </div>
                  </div>

                  <div className="cps-card-footer">
                    <div className="cps-price-text">
                      <span className="cps-price-prefix">Giá chỉ từ</span>
                      <span className="cps-price-amount">
                        {new Intl.NumberFormat('vi-VN').format(product.startingPrice || product.price || 0)} đ
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cps-buy-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product/${product.id}`);
                      }}
                    >
                      Mua
                    </button>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="cat-pagination" role="navigation" aria-label="Phân trang danh mục">
              <button
                type="button"
                className="cat-page-btn cat-page-nav"
                disabled={safePage === 1}
                onClick={() => handlePageChange(safePage - 1)}
              >
                <ChevronLeft size={16} />
                <span>Trước</span>
              </button>

              <div className="cat-page-numbers">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`cat-page-btn ${safePage === pageNum ? 'active' : ''}`}
                    onClick={() => handlePageChange(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="cat-page-btn cat-page-nav"
                disabled={safePage === totalPages}
                onClick={() => handlePageChange(safePage + 1)}
              >
                <span>Sau</span>
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          </>
        ) : (
          <div className="category-empty-state">
            <PackageX size={64} />
            <h3>Không tìm thấy sản phẩm</h3>
            <p>
              {priceRange !== 'all'
                ? 'Không có sản phẩm nào trong khoảng giá này. Hãy thử chọn mức giá khác nhé!'
                : 'Hiện tại chưa có sản phẩm nào trong danh mục này. Vui lòng quay lại sau.'}
            </p>
            {priceRange !== 'all' && (
              <button
                type="button"
                className="cps-empty-reset-btn"
                onClick={() => setPriceRange('all')}
              >
                Xem tất cả mức giá
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
