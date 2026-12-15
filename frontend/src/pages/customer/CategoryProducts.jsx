import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Star, PackageX, ChevronRight, Home, ChevronDown, ArrowLeftRight, Check } from 'lucide-react';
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

export default function CategoryProducts() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categoryName, setCategoryName] = useState('Đang tải...');
  const [loading, setLoading] = useState(true);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [sortBy, setSortBy] = useState('Theo Khuyến Nghị');
  const { toggleCompare, isInCompare } = useCompare();

  const sortOptions = [
    'Mới Nhất',
    'Phổ Biến Nhất',
    'Highest Rated',
    'Theo Khuyến Nghị',
    'Giá: từ cao đến thấp',
    'Giá: từ thấp đến cao'
  ];


  const getSortedProducts = () => {
    let sorted = [...products];
    switch (sortBy) {
      case 'Giá: từ thấp đến cao':
        sorted.sort((a, b) => (a.startingPrice || 0) - (b.startingPrice || 0));
        break;
      case 'Giá: từ cao đến thấp':
        sorted.sort((a, b) => (b.startingPrice || 0) - (a.startingPrice || 0));
        break;
      case 'Mới Nhất':
        sorted.sort((a, b) => b.id - a.id);
        break;
      default:
        // 'Theo Khuyến Nghị', 'Phổ Biến Nhất', 'Highest Rated' - giữ nguyên hoặc theo ID
        break;
    }
    return sorted;
  };

  const displayedProducts = getSortedProducts();

  useEffect(() => {
    const fetchCategoryAndProducts = async () => {
      setLoading(true);
      try {
        // Fetch all categories to get the name of the current one
        const catRes = await api.get('/Category');
        let cats = [];
        if (catRes.data && catRes.data.items) {
          cats = catRes.data.items;
        } else if (Array.isArray(catRes.data)) {
          cats = catRes.data;
        }
        
        const currentCat = cats.find(c => String(c.id) === String(id));
        if (currentCat) {
          setCategoryName(currentCat.name);
        } else {
          setCategoryName('Danh mục không xác định');
        }

        // Fetch products for this category
        const prodRes = await api.get(`/Product?page=1&pageSize=100&categoryId=${id}`);
        if (prodRes.data && prodRes.data.items) {
          setProducts(prodRes.data.items);
        } else if (Array.isArray(prodRes.data)) {
          setProducts(prodRes.data.filter(p => String(p.categoryId) === String(id))); // Fallback filtering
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
        <div className="cps-breadcrumb" style={{ padding: '20px 0' }}>
          <span onClick={() => navigate('/')}>Trang chủ</span>
          <ChevronRight size={14} />
          <span className="active">{categoryName}</span>
        </div>

        {/* Category Banner */}
        <div className="category-banner">
          <h1 className="category-banner-title">Mua {categoryName}.</h1>
          <p className="category-banner-subtitle">Sự lựa chọn hoàn hảo của bạn.</p>
        </div>

        {/* Dynamic Banner Slider */}
        <BannerSlider />

        {/* Filter Section */}
        <div className="category-filter-section">
          <div className="filter-top-bar">
            <div className="filter-info">
              <span className="filter-label">Bộ lọc</span>
              <span className="filter-divider">|</span>
              <span className="filter-results"><strong>{displayedProducts.length}</strong> Kết quả</span>
            </div>
            
            <div className="filter-sort">
              <span className="sort-label">Sắp xếp</span>
              <div className="sort-dropdown-container">
                <button 
                  className="sort-dropdown-button"
                  onClick={() => setShowSortDropdown(!showSortDropdown)}
                >
                  {sortBy} <ChevronDown size={18} />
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
          
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="cps-product-grid">
            {[...Array(10)].map((_, index) => (
              <div key={index} className="cps-skeleton-card"></div>
            ))}
          </div>
        ) : (
          /* Products Grid */
          displayedProducts.length > 0 ? (
            <div className="cps-product-grid category-products-grid">
              {displayedProducts.map((product) => {
                const compared = isInCompare(product.id);
                return (
                <Link to={`/product/${product.id}`} key={product.id} className="cps-product-card-new">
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

                  <div className="cps-card-header">
                    <h3 className="cps-product-title">{product.name}</h3>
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

                  <div className="cps-card-footer">
                    <div className="cps-price-text">
                      <span className="cps-price-prefix">Giá chỉ từ</span>
                      <span className="cps-price-amount">
                        {new Intl.NumberFormat('vi-VN').format(product.startingPrice || product.price || 0)} đ
                      </span>
                    </div>
                    <button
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
          ) : (
            /* Empty State */
            <div className="category-empty-state">
              <PackageX size={64} />
              <h3>Không tìm thấy sản phẩm</h3>
              <p>Hiện tại chưa có sản phẩm nào trong danh mục này. Vui lòng quay lại sau.</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
