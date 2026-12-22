import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Search, X, Shield, User, Crown, Briefcase } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';

const RANK_BADGE_STYLES = {
  Bronze: { bg: '#ffedd5', color: '#9a3412', border: '#fed7aa', label: 'Đồng' },
  Silver: { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1', label: 'Hạng Bạc (-1%)' },
  Gold: { bg: '#fef3c7', color: '#92400e', border: '#fde68a', label: 'Hạng Vàng (-2%)' },
  Diamond: { bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd', label: 'Kim Cương (-3%)' },
};

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const searchTimeoutRef = React.useRef(null);
  const toast = useToast();
  const confirm = useConfirm();

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    phoneNumber: '',
    address: '',
    role: 'User'
  });

  const fetchUsers = async (page = currentPage, search = searchTerm) => {
    try {
      setLoading(true);
      const url = search 
        ? `/User?page=${page}&pageSize=10&searchTerm=${encodeURIComponent(search)}` 
        : `/User?page=${page}&pageSize=10`;
      const res = await api.get(url);
      if (res.data && res.data.items) {
        setUsers(res.data.items);
        setTotalPages(res.data.totalPages || 1);
      } else if (Array.isArray(res.data)) {
        setUsers(res.data);
        setTotalPages(1);
      }
    } catch (err) {
      console.error('Lỗi khi tải người dùng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    searchTimeoutRef.current = setTimeout(() => {
      fetchUsers(currentPage, searchTerm);
    }, 400);

    return () => clearTimeout(searchTimeoutRef.current);
  }, [currentPage, searchTerm]);

  const handleOpenModal = (user = null) => {
    if (user) {
      setEditingId(user.id);
      setFormData({
        fullName: user.fullName || '',
        email: user.email || '',
        password: '',
        phoneNumber: user.phoneNumber || '',
        address: user.address || '',
        role: user.role || 'User'
      });
    } else {
      setEditingId(null);
      setFormData({
        fullName: '',
        email: '',
        password: '',
        phoneNumber: '',
        address: '',
        role: 'User'
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        const { password: _unused, ...updatePayload } = formData;
        await api.put(`/User/${editingId}`, updatePayload);
        toast.success('Cập nhật người dùng thành công!');
      } else {
        if (!formData.password || formData.password.length < 6) {
          toast.error('Mật khẩu phải có ít nhất 6 ký tự.');
          return;
        }
        await api.post('/User', formData);
        toast.success('Thêm người dùng thành công (đã tự động xác thực OTP)!');
      }
      setShowModal(false);
      fetchUsers();
    } catch (err) {
      console.error('Lỗi khi lưu người dùng:', err);
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra. Vui lòng thử lại.');
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Xóa người dùng',
      message: 'Bạn có chắc muốn xóa người dùng này?',
      confirmLabel: 'Xóa',
      confirmType: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/User/${id}`);
      fetchUsers();
      toast.success('Xóa người dùng thành công!');
    } catch (err) {
      console.error('Lỗi khi xóa:', err);
      toast.error('Không thể xóa người dùng này.');
    }
  };

  return (
    <div>
      <div className="admin-header">
        <h1 className="admin-title">Quản lý Người dùng</h1>
        <button className="btn-primary" onClick={() => handleOpenModal()} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Plus size={20} />
          Thêm người dùng
        </button>
      </div>

      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-search-box">
            <Search className="admin-search-icon" size={18} />
            <input
              type="text"
              placeholder="Tìm kiếm tên, email, sđt..."
              className="admin-search-input"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <div className="loader inline-block" style={{
              border: '3px solid var(--background)',
              borderTop: '3px solid var(--primary)',
              borderRadius: '50%', width: '30px', height: '30px', animation: 'spin 1s linear infinite'
            }}></div>
          </div>
        ) : (
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>Số điện thoại</th>
                  <th>Tổng tích lũy</th>
                  <th>Hạng thành viên</th>
                  <th>Quyền hạn</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Không có người dùng nào.</td>
                  </tr>
                ) : (
                  users.map((user) => {
                    const rStyle = RANK_BADGE_STYLES[user.rankCode || user.rank || 'Bronze'] || RANK_BADGE_STYLES.Bronze;
                    return (
                    <tr key={user.id}>

                      <td><strong>{user.fullName}</strong></td>
                      <td>{user.email}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{user.phoneNumber || 'N/A'}</td>
                      <td>
                        <div style={{ fontWeight: 700, color: (user.totalSpent || 0) > 0 ? '#0071e3' : 'var(--text-muted)' }}>
                          {new Intl.NumberFormat('vi-VN').format(user.totalSpent || 0)} đ
                        </div>
                        {user.qualifiedOrdersCount > 0 && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {user.qualifiedOrdersCount} đơn hoàn tất
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            background: rStyle.bg,
                            color: rStyle.color,
                            border: `1px solid ${rStyle.border}`,
                          }}
                        >
                          <Crown size={12} /> {rStyle.label}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-badge badge-${
                            user.role?.toLowerCase() === 'admin'
                              ? 'purple'
                              : user.role?.toLowerCase() === 'staff'
                                ? 'green'
                                : 'blue'
                          }`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          {user.role?.toLowerCase() === 'admin' ? (
                            <Shield size={12} />
                          ) : user.role?.toLowerCase() === 'staff' ? (
                            <Briefcase size={12} />
                          ) : (
                            <User size={12} />
                          )}
                          {user.role?.toLowerCase() === 'staff' ? 'Staff (Nhân viên)' : user.role}
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions">
                          <button className="action-btn edit" onClick={() => handleOpenModal(user)} title="Sửa">
                            <Edit size={18} />
                          </button>
                          <button className="action-btn delete" onClick={() => handleDelete(user.id)} title="Xóa">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="admin-pagination">
                <button 
                  className="page-btn" 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                >
                  &laquo;
                </button>
                
                {[...Array(totalPages)].map((_, i) => (
                  <button 
                    key={i + 1} 
                    className={`page-btn ${currentPage === i + 1 ? 'active' : ''}`}
                    onClick={() => setCurrentPage(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
                
                <button 
                  className="page-btn" 
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                >
                  &raquo;
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Modal */}
      {showModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-content">
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">{editingId ? 'Cập nhật Người dùng' : 'Thêm Người dùng mới'}</h2>
              <button onClick={() => setShowModal(false)} className="admin-modal-close">
                <span style={{ fontSize: '1.5rem', lineHeight: 1 }}>&times;</span>
              </button>
            </div>

            <div className="admin-modal-body">
              <form id="userForm" onSubmit={handleSubmit}>
                <div className="admin-form-group">
                  <label className="admin-form-label">Họ và tên *</label>
                  <input
                    type="text" required value={formData.fullName} onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    className="admin-form-input"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Email *</label>
                  <input
                    type="email" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
                    className="admin-form-input"
                    disabled={!!editingId}
                  />
                </div>
                {!editingId && (
                  <div className="admin-form-group">
                    <label className="admin-form-label">Mật khẩu *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                      className="admin-form-input"
                      placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
                    />
                    <small style={{ display: 'block', marginTop: '4px', color: '#64748b', fontSize: '0.78rem' }}>
                      Tài khoản do Admin tạo sẽ tự động xác thực OTP (emailConfirmed = true) và đăng nhập được ngay.
                    </small>
                  </div>
                )}
                <div className="admin-form-group">
                  <label className="admin-form-label">Số điện thoại</label>
                  <input
                    type="tel" value={formData.phoneNumber} onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                    className="admin-form-input"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Địa chỉ</label>
                  <input
                    type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })}
                    className="admin-form-input"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Quyền hạn *</label>
                  <select
                    required value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })}
                    className="admin-form-select"
                  >
                    <option value="User">User (Khách mua hàng)</option>
                    <option value="Staff">Staff (Nhân viên vận hành & CSKH)</option>
                    <option value="Admin">Admin (Quản trị viên)</option>
                  </select>
                </div>
              </form>
            </div>

            <div className="admin-modal-footer">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline">Hủy</button>
              <button type="submit" form="userForm" className="btn-primary">{editingId ? 'Cập nhật' : 'Thêm mới'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
