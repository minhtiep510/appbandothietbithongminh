import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Search, Layers, Image as ImageIcon, Link as LinkIcon, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api, { resolveImageUrl } from '../../services/api';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';

const createEmptyVariant = () => ({
  sku: '',
  price: '',
  stockQuantity: 10,
  color: '',
  size: '',
  condition: 'Mới 100%',
  images: [],
  imageUrlInput: '',
});

export default function ProductManagement() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const searchTimeoutRef = React.useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = (() => {
    try {
      return (JSON.parse(localStorage.getItem('user') || 'null')?.role || '').toLowerCase() === 'admin';
    } catch {
      return false;
    }
  })();

  // Product Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingVariantIdx, setUploadingVariantIdx] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    categoryId: '',
    variants: [createEmptyVariant()],
    specifications: [],
  });

  const fetchProducts = async (page = currentPage, search = searchTerm, category = filterCategory) => {
    try {
      setLoading(true);
      let url = `/Product?page=${page}&pageSize=8`;
      if (search) url += `&searchTerm=${encodeURIComponent(search)}`;
      if (category) url += `&categoryId=${category}`;
      const res = await api.get(url);
      if (res.data && res.data.items) {
        setProducts(res.data.items);
        setTotalPages(res.data.totalPages || 1);
      } else if (Array.isArray(res.data)) {
        setProducts(res.data);
        setTotalPages(1);
      }
    } catch (err) {
      console.error('Lỗi khi tải sản phẩm:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/Category?page=1&pageSize=100');
      if (res.data && res.data.items) {
        setCategories(res.data.items);
      } else if (Array.isArray(res.data)) {
        setCategories(res.data);
      }
    } catch (err) {
      console.error('Lỗi khi tải danh mục:', err);
    }
  };

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      fetchProducts(currentPage, searchTerm, filterCategory);
    }, 400);
    return () => clearTimeout(searchTimeoutRef.current);
  }, [currentPage, searchTerm, filterCategory]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenModal = async (productInfo = null) => {
    if (productInfo) {
      try {
        const res = await api.get(`/Product/${productInfo.id}`);
        const detail = res.data;
        setEditingId(detail.id);
        setFormData({
          name: detail.name || '',
          description: detail.description || '',
          categoryId: detail.categoryId ? String(detail.categoryId) : categories[0]?.id || '',
          variants:
            detail.variants && detail.variants.length > 0
              ? detail.variants
              : [createEmptyVariant()],
          specifications: (detail.specifications || []).map((s) => ({
            key: s.key || s.specName || '',
            value: s.value || s.specValue || '',
          })),
        });
      } catch (err) {
        console.error('Lỗi lấy chi tiết sản phẩm:', err);
        toast.error('Không thể tải thông tin sản phẩm.');
        return;
      }
    } else {
      setEditingId(null);
      setFormData({
        name: '',
        description: '',
        categoryId: categories[0]?.id ? String(categories[0].id) : '',
        variants: [createEmptyVariant()],
        specifications: [],
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.name.trim()) {
      toast.warning('Vui lòng nhập tên sản phẩm.');
      return;
    }
    if (!formData.categoryId) {
      toast.warning('Vui lòng chọn danh mục sản phẩm.');
      return;
    }

    try {
      setSubmitting(true);

      const cleanedSpecs = (formData.specifications || [])
        .filter((s) => (s.key || '').trim() || (s.value || '').trim())
        .map((s) => ({
          specName: (s.key || '').trim(),
          specValue: (s.value || '').trim(),
        }));

      if (editingId) {
        const updatePayload = {
          name: formData.name.trim(),
          description: (formData.description || '').trim(),
          categoryId: String(formData.categoryId),
          specifications: cleanedSpecs,
        };
        await api.put(`/Product/${editingId}`, updatePayload);
        toast.success('Cập nhật thông tin sản phẩm thành công!');
      } else {
        for (let i = 0; i < formData.variants.length; i++) {
          const v = formData.variants[i];
          const numPrice = Number(v.price);
          if (v.price === '' || Number.isNaN(numPrice) || numPrice < 0) {
            toast.warning(`Vui lòng nhập giá bán hợp lệ cho biến thể #${i + 1}.`);
            setSubmitting(false);
            return;
          }
        }

        const cleanedVariants = formData.variants.map((v, idx) => {
          const imgs = (v.images || [])
            .filter((img) => img && img.imageUrl)
            .map((img, imgIdx) => ({
              imageUrl: img.imageUrl.trim(),
              isMain: img.isMain !== undefined ? Boolean(img.isMain) : imgIdx === 0,
            }));
          if (imgs.length > 0 && !imgs.some((img) => img.isMain)) {
            imgs[0].isMain = true;
          }

          return {
            sku: (v.sku || '').trim() || `SKU-${Date.now()}-${idx + 1}`,
            price: Math.max(0, Number(v.price) || 0),
            stockQuantity: Math.max(0, parseInt(v.stockQuantity, 10) || 0),
            color: (v.color || '').trim() || 'Mặc định',
            size: (v.size || '').trim(),
            condition: (v.condition || '').trim() || 'Mới 100%',
            images: imgs,
          };
        });

        const createPayload = {
          name: formData.name.trim(),
          description: (formData.description || '').trim(),
          categoryId: String(formData.categoryId),
          variants: cleanedVariants,
          specifications: cleanedSpecs,
        };

        await api.post('/Product', createPayload);
        toast.success('Thêm sản phẩm mới thành công!');
        setCurrentPage(1);
      }

      setShowModal(false);
      fetchProducts(editingId ? currentPage : 1, searchTerm, filterCategory);
    } catch (err) {
      console.error('Lỗi khi lưu sản phẩm:', err);
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra khi lưu sản phẩm. Vui lòng kiểm tra lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Xóa sản phẩm',
      message: 'Bạn có chắc muốn xóa sản phẩm này?',
      confirmLabel: 'Xóa',
      confirmType: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/Product/${id}`);
      fetchProducts();
      toast.success('Xóa sản phẩm thành công!');
    } catch (err) {
      console.error('Lỗi khi xóa:', err);
      toast.error('Không thể xóa sản phẩm này.');
    }
  };

  // Quản lý danh sách biến thể ngay trong Modal Thêm sản phẩm
  const handleVariantChange = (index, field, value) => {
    setFormData((prev) => {
      const newVariants = [...prev.variants];
      newVariants[index] = { ...newVariants[index], [field]: value };
      return { ...prev, variants: newVariants };
    });
  };

  const addNewVariantRow = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [...prev.variants, createEmptyVariant()],
    }));
  };

  const removeVariantRow = (index) => {
    if (formData.variants.length <= 1) {
      toast.warning('Sản phẩm cần ít nhất 1 biến thể.');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const handleVariantImageUpload = async (variantIdx, e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    try {
      setUploadingVariantIdx(variantIdx);
      const uploadPromises = files.map((file) => {
        const uploadData = new FormData();
        uploadData.append('file', file);
        return api.post('/Upload', uploadData);
      });

      const responses = await Promise.all(uploadPromises);
      const newImages = responses
        .filter((res) => res.data && res.data.url)
        .map((res) => ({ imageUrl: res.data.url, isMain: false }));

      setFormData((prev) => {
        const newVariants = [...prev.variants];
        const currentImages = newVariants[variantIdx].images || [];
        const updatedImages = [...currentImages, ...newImages];
        if (updatedImages.length > 0 && !updatedImages.some((i) => i.isMain)) {
          updatedImages[0].isMain = true;
        }
        newVariants[variantIdx] = { ...newVariants[variantIdx], images: updatedImages };
        return { ...prev, variants: newVariants };
      });
      toast.success(`Đã tải lên ${newImages.length} ảnh thành công!`);
    } catch (err) {
      console.error('Lỗi upload ảnh:', err);
      toast.error(err.response?.data?.message || 'Không thể tải ảnh lên, vui lòng thử lại.');
    } finally {
      setUploadingVariantIdx(null);
      e.target.value = '';
    }
  };

  const handleAddVariantImageUrl = (variantIdx) => {
    const rawUrl = (formData.variants[variantIdx]?.imageUrlInput || '').trim();
    if (!rawUrl) {
      toast.warning('Vui lòng dán đường dẫn (URL) hình ảnh.');
      return;
    }
    setFormData((prev) => {
      const newVariants = [...prev.variants];
      const currentImages = newVariants[variantIdx].images || [];
      const updatedImages = [...currentImages, { imageUrl: rawUrl, isMain: currentImages.length === 0 }];
      newVariants[variantIdx] = {
        ...newVariants[variantIdx],
        images: updatedImages,
        imageUrlInput: '',
      };
      return { ...prev, variants: newVariants };
    });
  };

  const setMainVariantImage = (variantIdx, imgIdx) => {
    setFormData((prev) => {
      const newVariants = [...prev.variants];
      const updatedImages = (newVariants[variantIdx].images || []).map((img, i) => ({
        ...img,
        isMain: i === imgIdx,
      }));
      newVariants[variantIdx] = { ...newVariants[variantIdx], images: updatedImages };
      return { ...prev, variants: newVariants };
    });
  };

  const removeVariantImage = (variantIdx, indexToRemove) => {
    setFormData((prev) => {
      const newVariants = [...prev.variants];
      const updatedImages = (newVariants[variantIdx].images || []).filter((_, i) => i !== indexToRemove);
      if (updatedImages.length > 0 && !updatedImages.some((i) => i.isMain)) {
        updatedImages[0].isMain = true;
      }
      newVariants[variantIdx] = { ...newVariants[variantIdx], images: updatedImages };
      return { ...prev, variants: newVariants };
    });
  };

  const handleSpecChange = (index, field, value) => {
    const newSpecs = [...formData.specifications];
    newSpecs[index] = { ...newSpecs[index], [field]: value };
    setFormData({ ...formData, specifications: newSpecs });
  };

  const addSpec = () => {
    setFormData({
      ...formData,
      specifications: [...formData.specifications, { key: '', value: '' }],
    });
  };

  const removeSpec = (index) => {
    const newSpecs = [...formData.specifications];
    newSpecs.splice(index, 1);
    setFormData({ ...formData, specifications: newSpecs });
  };

  return (
    <div>
      <div className="admin-header">
        <h1 className="admin-title">{isAdmin ? 'Quản lý Sản phẩm' : 'Kho & Sản phẩm'}</h1>
        {isAdmin && (
          <button
            className="btn-primary"
            onClick={() => handleOpenModal()}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Plus size={20} />
            Thêm sản phẩm
          </button>
        )}
      </div>

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="admin-search-box">
            <Search className="admin-search-icon" size={18} />
            <input
              type="text"
              placeholder="Tìm kiếm sản phẩm..."
              className="admin-search-input"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="admin-filter-box" style={{ marginLeft: 'auto' }}>
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="admin-form-select"
              style={{ width: '250px' }}
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <div
              className="loader inline-block"
              style={{
                border: '3px solid var(--background)',
                borderTop: '3px solid var(--primary)',
                borderRadius: '50%',
                width: '30px',
                height: '30px',
                animation: 'spin 1s linear infinite',
              }}
            ></div>
          </div>
        ) : (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Hình ảnh</th>
                  <th>Tên sản phẩm</th>
                  <th>Danh mục</th>
                  <th>Giá khởi điểm</th>
                  <th>Biến thể / Kho</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      Không có sản phẩm nào.
                    </td>
                  </tr>
                ) : (
                  products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <img
                          src={resolveImageUrl(product.thumbnailUrl) || 'https://via.placeholder.com/40'}
                          alt={product.name}
                          className="admin-thumbnail"
                          onError={(e) => {
                            e.target.src = 'https://via.placeholder.com/40';
                          }}
                        />
                      </td>
                      <td>
                        <strong>{product.name}</strong>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{product.categoryName || 'N/A'}</td>
                      <td>
                        <strong style={{ color: '#d70018' }}>
                          {new Intl.NumberFormat('vi-VN').format(product.startingPrice || 0)} đ
                        </strong>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>
                          {product.variantsCount ?? 1} bản • Kho:{' '}
                          <strong style={{ color: (product.totalStock ?? 1) > 0 ? '#16a34a' : '#dc2626' }}>
                            {product.totalStock ?? '—'}
                          </strong>
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions">
                          <button
                            className="action-btn view"
                            onClick={() => navigate(`/admin/products/${product.id}/variants`)}
                            title="Quản lý biến thể"
                          >
                            <Layers size={18} />
                          </button>
                          <button
                            className="action-btn edit"
                            onClick={() => handleOpenModal(product)}
                            title="Sửa sản phẩm"
                          >
                            <Edit size={18} />
                          </button>
                          {isAdmin && (
                            <button
                              className="action-btn delete"
                              onClick={() => handleDelete(product.id)}
                              title="Xóa sản phẩm"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginTop: '1.5rem',
                  padding: '1rem 0',
                }}
              >
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="btn-outline"
                  style={{ padding: '0.4rem 0.8rem' }}
                >
                  Trước
                </button>
                <span style={{ margin: '0 1rem', fontWeight: '500' }}>
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="btn-outline"
                  style={{ padding: '0.4rem 0.8rem' }}
                >
                  Sau
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Product Modal */}
      {showModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-content large" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">
                {editingId ? 'Cập nhật Thông tin Sản phẩm' : 'Thêm Sản phẩm mới'}
              </h2>
              <button onClick={() => setShowModal(false)} className="admin-modal-close">
                <span style={{ fontSize: '1.5rem', lineHeight: 1 }}>&times;</span>
              </button>
            </div>

            <div className="admin-modal-body" style={{ overflowY: 'auto' }}>
              <form id="productForm" onSubmit={handleSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Tên sản phẩm *</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: iPhone 16 Pro Max VN/A"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="admin-form-input"
                    />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Danh mục *</label>
                    <select
                      required
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      className="admin-form-select"
                    >
                      <option value="">-- Chọn danh mục --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">Mô tả chi tiết</label>
                  <textarea
                    rows={3}
                    placeholder="Nhập mô tả nổi bật của sản phẩm..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="admin-form-textarea"
                  />
                </div>

                {editingId && (
                  <div
                    className="admin-variant-box"
                    style={{ background: '#f8f9fa', borderLeft: '4px solid var(--primary)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                      <div>
                        <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                          Quản lý Giá & Tồn kho sản phẩm
                        </h4>
                        <p style={{ margin: 0, fontSize: '0.825rem', color: 'var(--text-muted)' }}>
                          Sản phẩm đang có <strong>{formData.variants?.length || 0}</strong> biến thể (màu sắc / dung lượng).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/products/${editingId}/variants`)}
                        className="btn-primary"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.5rem 0.85rem',
                          fontSize: '0.85rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Layers size={16} /> Sửa Giá & Biến thể
                      </button>
                    </div>
                  </div>
                )}

                {!editingId && (
                  <div className="admin-variant-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                      <h3 className="admin-variant-title" style={{ margin: 0 }}>
                        Danh sách Biến thể ({formData.variants.length})
                      </h3>
                      <button
                        type="button"
                        onClick={addNewVariantRow}
                        className="btn-outline"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', fontSize: '0.8rem' }}
                      >
                        <Plus size={14} /> Thêm biến thể khác
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {formData.variants.map((variant, vIdx) => (
                        <div
                          key={vIdx}
                          style={{
                            border: '1px solid var(--border, #e5e7eb)',
                            borderRadius: '10px',
                            padding: '14px',
                            background: '#fafafa',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <strong style={{ fontSize: '0.88rem', color: '#0071e3' }}>
                              Biến thể #{vIdx + 1}
                            </strong>
                            {formData.variants.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeVariantRow(vIdx)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                  fontSize: '0.8rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <Trash2 size={14} /> Xóa biến thể
                              </button>
                            )}
                          </div>

                          <div className="admin-form-row">
                            <div className="admin-form-group">
                              <label className="admin-form-label">Giá bán (VNĐ) *</label>
                              <input
                                type="number"
                                required
                                min="0"
                                step="1000"
                                placeholder="VD: 28990000"
                                value={variant.price}
                                onChange={(e) =>
                                  handleVariantChange(
                                    vIdx,
                                    'price',
                                    e.target.value === '' ? '' : Number(e.target.value)
                                  )
                                }
                                className="admin-form-input"
                              />
                            </div>
                            <div className="admin-form-group">
                              <label className="admin-form-label">Số lượng kho *</label>
                              <input
                                type="number"
                                required
                                min="0"
                                placeholder="VD: 20"
                                value={variant.stockQuantity}
                                onChange={(e) =>
                                  handleVariantChange(
                                    vIdx,
                                    'stockQuantity',
                                    e.target.value === '' ? '' : parseInt(e.target.value, 10)
                                  )
                                }
                                className="admin-form-input"
                              />
                            </div>
                            <div className="admin-form-group">
                              <label className="admin-form-label">Màu sắc</label>
                              <input
                                type="text"
                                placeholder="VD: Titan Sa Mạc, Đen..."
                                value={variant.color}
                                onChange={(e) => handleVariantChange(vIdx, 'color', e.target.value)}
                                className="admin-form-input"
                              />
                            </div>
                            <div className="admin-form-group">
                              <label className="admin-form-label">Dung lượng / Kích thước</label>
                              <input
                                type="text"
                                placeholder="VD: 256GB, 16GB/512GB..."
                                value={variant.size}
                                onChange={(e) => handleVariantChange(vIdx, 'size', e.target.value)}
                                className="admin-form-input"
                              />
                            </div>
                            <div className="admin-form-group">
                              <label className="admin-form-label">Mã SKU (Tuỳ chọn)</label>
                              <input
                                type="text"
                                placeholder="Để trống tự tạo SKU"
                                value={variant.sku}
                                onChange={(e) => handleVariantChange(vIdx, 'sku', e.target.value)}
                                className="admin-form-input"
                              />
                            </div>
                            <div className="admin-form-group">
                              <label className="admin-form-label">Tình trạng *</label>
                              <input
                                type="text"
                                required
                                value={variant.condition}
                                onChange={(e) => handleVariantChange(vIdx, 'condition', e.target.value)}
                                className="admin-form-input"
                              />
                            </div>

                            {/* Khu vực Upload ảnh hoặc dán URL ảnh */}
                            <div className="admin-form-group full" style={{ marginTop: '0.35rem' }}>
                              <label className="admin-form-label">Hình ảnh biến thể (Tải file hoặc dán Link URL)</label>
                              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                <label
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '8px 14px',
                                    borderRadius: '8px',
                                    border: '1px dashed #0071e3',
                                    background: '#eff6ff',
                                    color: '#0071e3',
                                    fontWeight: 600,
                                    fontSize: '0.82rem',
                                    cursor: uploadingVariantIdx === vIdx ? 'wait' : 'pointer',
                                  }}
                                >
                                  <ImageIcon size={16} />
                                  {uploadingVariantIdx === vIdx ? 'Đang tải ảnh...' : 'Chọn ảnh từ máy'}
                                  <input
                                    type="file"
                                    multiple
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    disabled={uploadingVariantIdx !== null}
                                    onChange={(e) => handleVariantImageUpload(vIdx, e)}
                                  />
                                </label>

                                <div style={{ display: 'flex', flex: 1, minWidth: '220px', gap: '6px' }}>
                                  <input
                                    type="url"
                                    placeholder="Hoặc dán link ảnh https://..."
                                    value={variant.imageUrlInput || ''}
                                    onChange={(e) => handleVariantChange(vIdx, 'imageUrlInput', e.target.value)}
                                    className="admin-form-input"
                                    style={{ flex: 1, padding: '7px 10px', fontSize: '0.85rem' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleAddVariantImageUrl(vIdx)}
                                    className="btn-outline"
                                    style={{ padding: '7px 12px', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  >
                                    <LinkIcon size={14} /> Thêm link
                                  </button>
                                </div>
                              </div>

                              {variant.images && variant.images.length > 0 && (
                                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
                                  {variant.images.map((img, idx) => (
                                    <div
                                      key={idx}
                                      onClick={() => setMainVariantImage(vIdx, idx)}
                                      title={img.isMain ? 'Ảnh đại diện chính' : 'Bấm để đặt làm ảnh chính'}
                                      style={{
                                        position: 'relative',
                                        cursor: 'pointer',
                                        border: img.isMain ? '2px solid #0071e3' : '1px solid #d1d5db',
                                        borderRadius: '8px',
                                        padding: '2px',
                                        background: '#fff',
                                      }}
                                    >
                                      <img
                                        src={resolveImageUrl(img.imageUrl)}
                                        alt="preview"
                                        style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '6px', display: 'block' }}
                                        onError={(e) => {
                                          e.target.src = 'https://via.placeholder.com/54';
                                        }}
                                      />
                                      {img.isMain && (
                                        <span
                                          style={{
                                            position: 'absolute',
                                            bottom: 2,
                                            left: 2,
                                            background: '#0071e3',
                                            color: '#fff',
                                            borderRadius: '4px',
                                            padding: '1px 4px',
                                            fontSize: '9px',
                                            fontWeight: 700,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '2px',
                                          }}
                                        >
                                          <Star size={8} fill="#fff" /> Chính
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={(ev) => {
                                          ev.stopPropagation();
                                          removeVariantImage(vIdx, idx);
                                        }}
                                        style={{
                                          position: 'absolute',
                                          top: -6,
                                          right: -6,
                                          background: '#dc2626',
                                          color: 'white',
                                          borderRadius: '50%',
                                          width: 18,
                                          height: 18,
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          border: 'none',
                                          cursor: 'pointer',
                                          fontSize: '11px',
                                          lineHeight: 1,
                                        }}
                                      >
                                        &times;
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="admin-variant-box" style={{ marginTop: '1rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '1rem',
                    }}
                  >
                    <h3 className="admin-variant-title" style={{ margin: 0 }}>
                      Thông số kỹ thuật
                    </h3>
                    <button
                      type="button"
                      onClick={addSpec}
                      className="btn-outline"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.25rem 0.5rem',
                        fontSize: '0.75rem',
                      }}
                    >
                      <Plus size={14} /> Thêm thông số
                    </button>
                  </div>
                  {formData.specifications.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                      Chưa có thông số kỹ thuật nào.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {formData.specifications.map((spec, index) => (
                        <div key={index} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <input
                            type="text"
                            placeholder="Tên (VD: Màn hình, Chip xử lý, RAM...)"
                            value={spec.key}
                            onChange={(e) => handleSpecChange(index, 'key', e.target.value)}
                            className="admin-form-input"
                            style={{ flex: 1 }}
                            required
                          />
                          <input
                            type="text"
                            placeholder="Giá trị (VD: 6.9 inch Super Retina XDR)"
                            value={spec.value}
                            onChange={(e) => handleSpecChange(index, 'value', e.target.value)}
                            className="admin-form-input"
                            style={{ flex: 2 }}
                            required
                          />
                          <button
                            type="button"
                            onClick={() => removeSpec(index)}
                            className="action-btn delete"
                            style={{ padding: '0.4rem' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            </div>

            <div className="admin-modal-footer">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline" disabled={submitting}>
                Hủy
              </button>
              <button
                type="submit"
                form="productForm"
                className="btn-primary"
                disabled={submitting || uploadingVariantIdx !== null}
              >
                {submitting
                  ? 'Đang lưu...'
                  : uploadingVariantIdx !== null
                  ? 'Đang tải ảnh...'
                  : editingId
                  ? 'Cập nhật Thông tin'
                  : 'Thêm Sản phẩm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
