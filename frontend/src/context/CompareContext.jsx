import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/Toast';
import { API_BASE_URL } from '../services/api';

const CompareContext = createContext(null);
const STORAGE_KEY = 'cps_compare_items';
export const MAX_COMPARE_ITEMS = 4;

const resolveImage = (product) => {
  let url = product.thumbnailUrl || '';
  if (!url && product.variants?.length > 0) {
    for (const v of product.variants) {
      const main = v.images?.find((img) => img.isMain) || v.images?.[0];
      if (main?.imageUrl) {
        url = main.imageUrl;
        break;
      }
    }
  }
  if (url && url.startsWith('/')) return `${API_BASE_URL}${url}`;
  return url || 'https://via.placeholder.com/160';
};

const resolveStartingPrice = (product) => {
  if (typeof product.startingPrice === 'number' && product.startingPrice > 0) {
    return product.startingPrice;
  }
  if (typeof product.price === 'number' && product.price > 0) {
    return product.price;
  }
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const prices = product.variants.map((v) => Number(v.price) || 0).filter((p) => p > 0);
    if (prices.length > 0) return Math.min(...prices);
  }
  return 0;
};

export function CompareProvider({ children }) {
  const toast = useToast();
  const [compareItems, setCompareItems] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE_ITEMS) : [];
    } catch {
      return [];
    }
  });
  const [isBarCollapsed, setIsBarCollapsed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compareItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [compareItems]);

  const isInCompare = useCallback(
    (productId) => compareItems.some((item) => String(item.id) === String(productId)),
    [compareItems]
  );

  const addToCompare = useCallback(
    (product) => {
      if (!product || !product.id) return false;

      if (compareItems.some((item) => String(item.id) === String(product.id))) {
        setIsBarCollapsed(false);
        return true;
      }

      if (compareItems.length >= MAX_COMPARE_ITEMS) {
        toast?.warning(`Chỉ có thể so sánh tối đa ${MAX_COMPARE_ITEMS} sản phẩm cùng lúc.`);
        return false;
      }

      const normalized = {
        id: String(product.id),
        name: product.name || 'Sản phẩm',
        categoryId: product.categoryId ? String(product.categoryId) : null,
        categoryName: product.categoryName || '',
        startingPrice: resolveStartingPrice(product),
        thumbnailUrl: resolveImage(product),
      };

      setCompareItems((prev) => [...prev, normalized]);
      setIsBarCollapsed(false);
      toast?.success(`Đã thêm "${normalized.name}" vào danh sách so sánh.`);
      return true;
    },
    [compareItems, toast]
  );

  const removeFromCompare = useCallback((productId) => {
    setCompareItems((prev) => prev.filter((item) => String(item.id) !== String(productId)));
  }, []);

  const toggleCompare = useCallback(
    (product) => {
      if (!product || !product.id) return;
      if (compareItems.some((item) => String(item.id) === String(product.id))) {
        removeFromCompare(product.id);
        toast?.info(`Đã bỏ "${product.name}" khỏi danh sách so sánh.`);
      } else {
        addToCompare(product);
      }
    },
    [compareItems, addToCompare, removeFromCompare, toast]
  );

  const clearCompare = useCallback(() => {
    setCompareItems([]);
  }, []);

  return (
    <CompareContext.Provider
      value={{
        compareItems,
        maxItems: MAX_COMPARE_ITEMS,
        isBarCollapsed,
        setIsBarCollapsed,
        isInCompare,
        addToCompare,
        removeFromCompare,
        toggleCompare,
        clearCompare,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare phải được sử dụng bên trong CompareProvider');
  }
  return ctx;
}
