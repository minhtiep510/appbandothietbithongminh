import React, { useState, useEffect } from 'react';
import { Search, X, Plus, Check } from 'lucide-react';
import api, { API_BASE_URL } from '../services/api';
import { useCompare } from '../context/CompareContext';

export default function ComparePickerModal({ isOpen, onClose, preferredCategoryId = null }) {
  const { compareItems, addToCompare, isInCompare } = useCompare();
  const [keyword, setKeyword] = useState('');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState(preferredCategoryId || 'all');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveCat(preferredCategoryId || compareItems[0]?.categoryId || 'all');
    setKeyword('');
  }, [isOpen, preferredCategoryId, compareItems]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          api.get('/Product?page=1&pageSize=100'),
          api.get('/Category?page=1&pageSize=100'),
        ]);
        if (!cancelled) {
          setProducts(prodRes.data?.items || (Array.isArray(prodRes.data) ? prodRes.data : []));
          setCategories(catRes.data?.items || (Array.isArray(catRes.data) ? catRes.data : []));
        }
      } catch (err) {
        console.error('Lỗi tải danh sách sản phẩm so sánh:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = products.filter((p) => {
    const matchCat = activeCat === 'all' || String(p.categoryId) === String(activeCat);
    const matchKey = !keyword.trim() || (p.name || '').toLowerCase().includes(keyword.trim().toLowerCase());
    return matchCat && matchKey;
  });

  const getThumb = (url) => {
    if (!url) return 'https://via.placeholder.com/100';
    return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
  };

  return (
    <div className="cmp-modal-overlay" onClick={onClose}>
      <div className="cmp-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="cmp-modal-header">
          <div>
            <h3>Chọn sản phẩm để so sánh</h3>
            <p>Đã chọn {compareItems.length}/4 sản phẩm</p>
          </div>
          <button type="button" className="cmp-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="cmp-modal-search-wrap">
          <Search size={18} className="cmp-modal-search-icon" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Nhập tên điện thoại, laptop, tablet cần so sánh..."
            autoFocus
          />
          {keyword && (
            <button type="button" className="cmp-modal-clear-input" onClick={() => setKeyword('')}>
              <X size={15} />
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <div className="cmp-modal-cats">
            <button
              type="button"
              className={`cmp-cat-pill ${activeCat === 'all' ? 'active' : ''}`}
              onClick={() => setActiveCat('all')}
            >
              Tất cả
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`cmp-cat-pill ${String(activeCat) === String(cat.id) ? 'active' : ''}`}
                onClick={() => setActiveCat(String(cat.id))}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        <div className="cmp-modal-list">
          {loading ? (
            <div className="cmp-modal-empty">Đang tải danh sách sản phẩm...</div>
          ) : filtered.length === 0 ? (
            <div className="cmp-modal-empty">Không tìm thấy sản phẩm phù hợp.</div>
          ) : (
            filtered.map((prod) => {
              const selected = isInCompare(prod.id);
              return (
                <div key={prod.id} className={`cmp-modal-item ${selected ? 'selected' : ''}`}>
                  <img src={getThumb(prod.thumbnailUrl)} alt={prod.name} />
                  <div className="cmp-modal-item-info">
                    <span className="cmp-modal-item-cat">{prod.categoryName}</span>
                    <h4>{prod.name}</h4>
                    <span className="cmp-modal-item-price">
                      {prod.startingPrice > 0
                        ? `${new Intl.NumberFormat('vi-VN').format(prod.startingPrice)} đ`
                        : 'Liên hệ'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={selected}
                    className={`cmp-modal-add-btn ${selected ? 'added' : ''}`}
                    onClick={() => {
                      const ok = addToCompare(prod);
                      if (ok && compareItems.length + 1 >= 4) {
                        onClose();
                      }
                    }}
                  >
                    {selected ? (
                      <>
                        <Check size={15} /> Đã chọn
                      </>
                    ) : (
                      <>
                        <Plus size={15} /> Thêm
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
