import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeftRight, X, Plus, ChevronDown, Trash2 } from 'lucide-react';
import { useCompare, MAX_COMPARE_ITEMS } from '../context/CompareContext';
import ComparePickerModal from './ComparePickerModal';
import '../styles/CompareProducts.css';

export default function CompareFloatingBar() {
  const { compareItems, removeFromCompare, clearCompare, isBarCollapsed, setIsBarCollapsed } = useCompare();
  const [showPicker, setShowPicker] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Ẩn thanh nổi khi chưa chọn máy nào hoặc khi đang đứng ở trang /compare
  if (compareItems.length === 0 || location.pathname.startsWith('/compare')) {
    return null;
  }

  if (isBarCollapsed) {
    return (
      <button
        type="button"
        className="cmp-floating-pill"
        onClick={() => setIsBarCollapsed(false)}
      >
        <ArrowLeftRight size={18} />
        <span>So sánh ({compareItems.length})</span>
      </button>
    );
  }

  const emptySlots = Math.max(0, MAX_COMPARE_ITEMS - compareItems.length);

  return (
    <>
      <div className="cmp-floating-tray">
        <div className="cmp-tray-inner">
          <div className="cmp-tray-slots">
            {compareItems.map((item) => (
              <div key={item.id} className="cmp-tray-slot filled">
                <button
                  type="button"
                  className="cmp-slot-remove"
                  title="Bỏ sản phẩm này"
                  onClick={() => removeFromCompare(item.id)}
                >
                  <X size={13} />
                </button>
                <img src={item.thumbnailUrl} alt={item.name} />
                <div className="cmp-slot-meta">
                  <span className="cmp-slot-name" title={item.name}>
                    {item.name}
                  </span>
                  {item.startingPrice > 0 && (
                    <span className="cmp-slot-price">
                      {new Intl.NumberFormat('vi-VN').format(item.startingPrice)} đ
                    </span>
                  )}
                </div>
              </div>
            ))}

            {[...Array(emptySlots)].map((_, idx) => (
              <button
                key={`empty-${idx}`}
                type="button"
                className="cmp-tray-slot empty"
                onClick={() => setShowPicker(true)}
              >
                <div className="cmp-slot-plus">
                  <Plus size={18} />
                </div>
                <span>Thêm sản phẩm</span>
              </button>
            ))}
          </div>

          <div className="cmp-tray-actions">
            <button
              type="button"
              className="cmp-btn-compare-now"
              onClick={() => navigate('/compare')}
            >
              <ArrowLeftRight size={16} />
              So sánh ngay ({compareItems.length})
            </button>
            <div className="cmp-tray-sub-actions">
              <button type="button" className="cmp-link-clear" onClick={clearCompare}>
                <Trash2 size={13} /> Xóa tất cả
              </button>
              <button
                type="button"
                className="cmp-link-collapse"
                onClick={() => setIsBarCollapsed(true)}
              >
                Thu gọn <ChevronDown size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <ComparePickerModal
        isOpen={showPicker}
        onClose={() => setShowPicker(false)}
        preferredCategoryId={compareItems[0]?.categoryId || null}
      />
    </>
  );
}
