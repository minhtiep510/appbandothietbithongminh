import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  ChevronRight,
  Plus,
  X,
  ShoppingCart,
  Trash2,
  Award,
  CheckCircle2,
  XCircle,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import api, { API_BASE_URL } from '../../services/api';
import { useCompare, MAX_COMPARE_ITEMS } from '../../context/CompareContext';
import { useToast } from '../../components/Toast';
import ComparePickerModal from '../../components/ComparePickerModal';
import '../../styles/CompareProducts.css';

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)} đ`;

const resolveImgUrl = (url) => {
  if (!url) return 'https://via.placeholder.com/240';
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
};

export default function CompareProducts() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const { compareItems, addToCompare, removeFromCompare, clearCompare } = useCompare();

  const [compareData, setCompareData] = useState({ products: [], specRows: [], lowestPrice: null });
  const [selectedVariantByProd, setSelectedVariantByProd] = useState({});
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [suggestedList, setSuggestedList] = useState([]);

  // Đồng bộ nếu mở từ link chia sẻ ?ids=id1,id2
  useEffect(() => {
    const queryIds = searchParams.get('ids');
    if (!queryIds || compareItems.length > 0) return;
    const ids = queryIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_COMPARE_ITEMS);
    if (ids.length === 0) return;

    api
      .get(`/Product/compare?ids=${encodeURIComponent(ids.join(','))}`)
      .then((res) => {
        const prods = res.data?.products || [];
        prods.forEach((p) => addToCompare(p));
      })
      .catch(() => {});
  }, [searchParams, compareItems.length, addToCompare]);

  // Gọi API Backend lấy dữ liệu đối chiếu chi tiết mỗi khi danh sách sản phẩm thay đổi
  useEffect(() => {
    if (compareItems.length === 0) {
      setCompareData({ products: [], specRows: [], lowestPrice: null });
      // Tải vài sản phẩm gợi ý để khách chọn nhanh khi trang đang trống
      api
        .get('/Product?page=1&pageSize=6')
        .then((res) => setSuggestedList(res.data?.items || []))
        .catch(() => {});
      return;
    }

    let cancelled = false;
    const fetchCompare = async () => {
      setLoading(true);
      try {
        const ids = compareItems.map((i) => i.id).join(',');
        const res = await api.get(`/Product/compare?ids=${encodeURIComponent(ids)}`);
        if (!cancelled && res.data) {
          setCompareData(res.data);
          setSelectedVariantByProd((prev) => {
            const next = { ...prev };
            for (const p of res.data.products || []) {
              if (!next[p.id] || !p.variants?.some((v) => v.id === next[p.id])) {
                const firstInStock = p.variants?.find((v) => v.stockQuantity > 0) || p.variants?.[0];
                if (firstInStock) next[p.id] = firstInStock.id;
              }
            }
            return next;
          });
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu so sánh:', err);
        toast.error(err.response?.data?.message || 'Không thể tải bảng so sánh sản phẩm.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchCompare();
    return () => {
      cancelled = true;
    };
  }, [compareItems, toast]);

  const products = compareData.products || [];
  const canAddMore = compareItems.length < MAX_COMPARE_ITEMS;
  const totalProductCols = products.length + (canAddMore ? 1 : 0);

  const getActiveVariant = (prod) => {
    const varId = selectedVariantByProd[prod.id];
    return prod.variants?.find((v) => v.id === varId) || prod.variants?.[0] || null;
  };

  const getActivePrice = (prod) => {
    const v = getActiveVariant(prod);
    return v ? v.price : prod.startingPrice || 0;
  };

  const getActiveImage = (prod) => {
    const v = getActiveVariant(prod);
    const vImg = v?.images?.find((i) => i.isMain)?.imageUrl || v?.images?.[0]?.imageUrl;
    return resolveImgUrl(vImg || prod.thumbnailUrl);
  };

  const activePrices = products.map(getActivePrice).filter((p) => p > 0);
  const minActivePrice = activePrices.length > 0 ? Math.min(...activePrices) : null;

  const handleQuickAddCart = async (prod) => {
    const variant = getActiveVariant(prod);
    if (!variant) return;
    if (!localStorage.getItem('token')) {
      toast.warning('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      navigate('/login');
      return;
    }
    try {
      setAddingId(prod.id);
      await api.post('/Cart/items', {
        productVariantId: variant.id,
        quantity: 1,
      });
      toast.success(`Đã thêm "${prod.name}" vào giỏ hàng!`);
      window.dispatchEvent(new Event('cartUpdated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể thêm vào giỏ hàng.');
    } finally {
      setAddingId(null);
    }
  };

  const overviewRows = [
    {
      label: 'Danh mục',
      values: products.map((p) => p.categoryName || 'Khác'),
    },
    {
      label: 'Khoảng giá niêm yết',
      values: products.map((p) =>
        p.startingPrice === p.maxPrice
          ? formatVnd(p.startingPrice)
          : `${formatVnd(p.startingPrice)} – ${formatVnd(p.maxPrice)}`
      ),
    },
    {
      label: 'Tình trạng kho',
      values: products.map((p) => (p.inStock ? `Còn hàng (${p.totalStock} máy)` : 'Tạm hết hàng')),
      rawStatus: products.map((p) => p.inStock),
    },
    {
      label: 'Tùy chọn phiên bản / lưu trữ',
      values: products.map((p) => (p.sizes?.length > 0 ? p.sizes.join(' • ') : 'Tiêu chuẩn')),
    },
    {
      label: 'Tùy chọn màu sắc',
      values: products.map((p) => (p.colors?.length > 0 ? p.colors.join(', ') : 'Mặc định')),
    },
    {
      label: 'Tình trạng máy',
      values: products.map((p) => (p.conditions?.length > 0 ? p.conditions.join(', ') : 'Mới 100%')),
    },
  ].map((row) => {
    const distinct = new Set(row.values.map((v) => String(v).trim().toLowerCase()));
    return {
      ...row,
      isDifferent: products.length > 1 && distinct.size > 1,
    };
  });

  const displayedOverviewRows = onlyDifferences ? overviewRows.filter((r) => r.isDifferent) : overviewRows;
  const displayedSpecRows = onlyDifferences
    ? (compareData.specRows || []).filter((r) => r.isDifferent)
    : compareData.specRows || [];

  return (
    <div className="cmp-page-wrapper">
      <div className="cps-container">
        {/* Breadcrumb */}
        <div className="cps-breadcrumb" style={{ padding: '18px 0 10px' }}>
          <span onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
            Trang chủ
          </span>
          <ChevronRight size={14} />
          <span className="active">So sánh sản phẩm</span>
        </div>

        {/* Page Header */}
        <div className="cmp-page-topbar">
          <div>
            <h1 className="cmp-page-title">
              <ArrowLeftRight size={26} color="var(--cps-red)" />
              So sánh chi tiết sản phẩm
            </h1>
            <p className="cmp-page-subtitle">
              Đối chiếu trực tiếp giá bán, phiên bản cấu hình và thông số kỹ thuật (tối đa {MAX_COMPARE_ITEMS} sản phẩm)
            </p>
          </div>

          {products.length > 0 && (
            <div className="cmp-toolbar-controls">
              {products.length > 1 && (
                <>
                  <label className="cmp-toggle-label">
                    <input
                      type="checkbox"
                      checked={highlightDiff}
                      onChange={(e) => setHighlightDiff(e.target.checked)}
                    />
                    <span>Tô nổi bật khác biệt</span>
                  </label>

                  <label className="cmp-toggle-label">
                    <input
                      type="checkbox"
                      checked={onlyDifferences}
                      onChange={(e) => setOnlyDifferences(e.target.checked)}
                    />
                    <span>Chỉ hiện điểm khác nhau</span>
                  </label>
                </>
              )}

              {canAddMore && (
                <button type="button" className="cmp-btn-outline" onClick={() => setShowPicker(true)}>
                  <Plus size={16} /> Thêm sản phẩm
                </button>
              )}

              <button type="button" className="cmp-btn-danger-ghost" onClick={clearCompare}>
                <Trash2 size={16} /> Xóa tất cả
              </button>
            </div>
          )}
        </div>

        {/* Empty State */}
        {compareItems.length === 0 ? (
          <div className="cmp-empty-box">
            <div className="cmp-empty-icon">
              <ArrowLeftRight size={42} />
            </div>
            <h2>Chưa có sản phẩm nào trong bảng so sánh</h2>
            <p>Hãy chọn từ 2 đến 4 sản phẩm để xem bảng đối chiếu cấu hình, giá bán và điểm khác biệt chi tiết.</p>
            <button type="button" className="cmp-btn-primary-lg" onClick={() => setShowPicker(true)}>
              <Plus size={18} /> Chọn sản phẩm để so sánh ngay
            </button>

            {suggestedList.length > 0 && (
              <div className="cmp-quick-suggest">
                <h3>
                  <Sparkles size={16} color="var(--cps-red)" /> Gợi ý chọn nhanh sản phẩm nổi bật
                </h3>
                <div className="cmp-quick-grid">
                  {suggestedList.map((item) => (
                    <div key={item.id} className="cmp-quick-card">
                      <img src={resolveImgUrl(item.thumbnailUrl)} alt={item.name} />
                      <div className="cmp-quick-info">
                        <h4>{item.name}</h4>
                        <span>{formatVnd(item.startingPrice)}</span>
                      </div>
                      <button type="button" onClick={() => addToCompare(item)}>
                        <Plus size={14} /> So sánh
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : loading && products.length === 0 ? (
          <div className="cmp-loading-box">Đang tải dữ liệu đối chiếu sản phẩm...</div>
        ) : (
          <div className="cmp-table-scroll">
            <table className="cmp-matrix-table">
              <thead>
                <tr>
                  <th className="cmp-label-col cmp-corner-cell">
                    <div className="cmp-corner-info">
                      <span>Sản phẩm đối chiếu</span>
                      <strong>
                        {products.length}/{MAX_COMPARE_ITEMS} máy đã chọn
                      </strong>
                    </div>
                  </th>

                  {products.map((prod) => {
                    const activeVar = getActiveVariant(prod);
                    const activePrice = getActivePrice(prod);
                    const isBestPrice =
                      products.length > 1 && minActivePrice !== null && activePrice === minActivePrice;
                    const priceDiff = minActivePrice !== null ? activePrice - minActivePrice : 0;

                    return (
                      <th key={prod.id} className="cmp-prod-col">
                        <div className="cmp-prod-header-card">
                          <button
                            type="button"
                            className="cmp-prod-remove-btn"
                            title="Bỏ khỏi so sánh"
                            onClick={() => removeFromCompare(prod.id)}
                          >
                            <X size={15} />
                          </button>

                          {isBestPrice && (
                            <span className="cmp-best-price-badge">
                              <Award size={13} /> Giá tốt nhất
                            </span>
                          )}

                          <Link to={`/product/${prod.id}`} className="cmp-prod-thumb-wrap">
                            <img src={getActiveImage(prod)} alt={prod.name} />
                          </Link>

                          <span className="cmp-prod-cat-tag">{prod.categoryName}</span>
                          <Link to={`/product/${prod.id}`} className="cmp-prod-title-link">
                            {prod.name}
                          </Link>

                          {/* Chọn phiên bản ngay trên cột so sánh */}
                          {prod.variants?.length > 0 && (
                            <select
                              className="cmp-variant-select"
                              value={activeVar?.id || ''}
                              onChange={(e) =>
                                setSelectedVariantByProd((prev) => ({
                                  ...prev,
                                  [prod.id]: e.target.value,
                                }))
                              }
                            >
                              {prod.variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {[v.size, v.color].filter(Boolean).join(' - ') || v.sku} ({formatVnd(v.price)})
                                </option>
                              ))}
                            </select>
                          )}

                          <div className="cmp-prod-price-block">
                            <span className="cmp-prod-price-main">{formatVnd(activePrice)}</span>
                            {products.length > 1 && priceDiff > 0 && (
                              <span className="cmp-prod-price-diff">+ {formatVnd(priceDiff)}</span>
                            )}
                          </div>

                          <div className="cmp-prod-cta-row">
                            <button
                              type="button"
                              className="cmp-btn-buy"
                              disabled={!activeVar || activeVar.stockQuantity <= 0 || addingId === prod.id}
                              onClick={() => handleQuickAddCart(prod)}
                            >
                              <ShoppingCart size={15} />
                              {activeVar?.stockQuantity > 0 ? 'Thêm vào giỏ' : 'Hết hàng'}
                            </button>
                            <Link to={`/product/${prod.id}`} className="cmp-btn-detail" title="Xem trang chi tiết">
                              <ExternalLink size={15} />
                            </Link>
                          </div>
                        </div>
                      </th>
                    );
                  })}

                  {canAddMore && (
                    <th className="cmp-prod-col">
                      <button
                        type="button"
                        className="cmp-add-col-card"
                        onClick={() => setShowPicker(true)}
                      >
                        <div className="cmp-add-col-circle">
                          <Plus size={26} />
                        </div>
                        <strong>Thêm sản phẩm</strong>
                        <span>Chọn thêm máy để đối chiếu trực tiếp</span>
                      </button>
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {/* NHÓM 1: TỔNG QUAN & PHIÊN BẢN */}
                <tr className="cmp-section-banner">
                  <td colSpan={totalProductCols + 1}>TỔNG QUAN &amp; TÙY CHỌN PHIÊN BẢN</td>
                </tr>

                {displayedOverviewRows.map((row) => (
                  <tr
                    key={row.label}
                    className={highlightDiff && row.isDifferent ? 'cmp-row-diff' : ''}
                  >
                    <th className="cmp-label-col">
                      <span>{row.label}</span>
                      {row.isDifferent && <span className="cmp-diff-dot" title="Có sự khác biệt" />}
                    </th>
                    {row.values.map((val, idx) => (
                      <td key={idx} className="cmp-val-cell">
                        {row.rawStatus ? (
                          row.rawStatus[idx] ? (
                            <span className="cmp-stock-ok">
                              <CheckCircle2 size={15} /> {val}
                            </span>
                          ) : (
                            <span className="cmp-stock-out">
                              <XCircle size={15} /> {val}
                            </span>
                          )
                        ) : (
                          val
                        )}
                      </td>
                    ))}
                    {canAddMore && <td className="cmp-val-cell cmp-empty-col">—</td>}
                  </tr>
                ))}

                {/* NHÓM 2: THÔNG SỐ KỸ THUẬT */}
                <tr className="cmp-section-banner">
                  <td colSpan={totalProductCols + 1}>THÔNG SỐ KỸ THUẬT CHI TIẾT</td>
                </tr>

                {displayedSpecRows.length === 0 ? (
                  <tr>
                    <td colSpan={totalProductCols + 1} className="cmp-no-diff-msg">
                      {onlyDifferences
                        ? 'Không có thông số kỹ thuật nào khác nhau giữa các sản phẩm đang chọn.'
                        : 'Chưa có dữ liệu thông số kỹ thuật cho các sản phẩm này.'}
                    </td>
                  </tr>
                ) : (
                  displayedSpecRows.map((row) => (
                    <tr
                      key={row.label}
                      className={highlightDiff && row.isDifferent ? 'cmp-row-diff' : ''}
                    >
                      <th className="cmp-label-col">
                        <span>{row.label}</span>
                        {row.isDifferent && <span className="cmp-diff-dot" title="Có sự khác biệt" />}
                      </th>
                      {row.values.map((val, idx) => (
                        <td key={idx} className="cmp-val-cell">
                          {val}
                        </td>
                      ))}
                      {canAddMore && <td className="cmp-val-cell cmp-empty-col">—</td>}
                    </tr>
                  ))
                )}

                {/* NHÓM 3: ĐẶC ĐIỂM NỔI BẬT */}
                {!onlyDifferences && (
                  <>
                    <tr className="cmp-section-banner">
                      <td colSpan={totalProductCols + 1}>ĐẶC ĐIỂM &amp; MÔ TẢ NỔI BẬT</td>
                    </tr>
                    <tr>
                      <th className="cmp-label-col">Mô tả tổng quan</th>
                      {products.map((prod) => (
                        <td key={prod.id} className="cmp-val-cell cmp-desc-cell">
                          {prod.description
                            ? prod.description.replace(/<[^>]+>/g, '')
                            : 'Đang cập nhật mô tả...'}
                        </td>
                      ))}
                      {canAddMore && <td className="cmp-val-cell cmp-empty-col">—</td>}
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ComparePickerModal
        isOpen={showPicker}
        onClose={() => setShowPicker(false)}
        preferredCategoryId={products[0]?.categoryId || compareItems[0]?.categoryId || null}
      />
    </div>
  );
}
