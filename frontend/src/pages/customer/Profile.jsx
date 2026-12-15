import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, GraduationCap, Briefcase, MapPin, Gift, X, Crown, CheckCircle2, Lock, Copy } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../components/Toast';
import '../../styles/Profile.css';

const DEFAULT_TIERS = [
  { code: 'Bronze', badge: 'S-BRONZE', label: 'Thành viên Đồng', minSpent: 0, discountPercent: 0, perks: 'Tích lũy chi tiêu & sử dụng mã giảm giá hạng Đồng' },
  { code: 'Silver', badge: 'S-SILVER', label: 'Hạng Bạc', minSpent: 5000000, discountPercent: 1, perks: 'Giảm trực tiếp 1% mọi đơn (tối đa 300K) + Mở khóa Voucher Bạc' },
  { code: 'Gold', badge: 'S-GOLD', label: 'Hạng Vàng', minSpent: 15000000, discountPercent: 2, perks: 'Giảm trực tiếp 2% mọi đơn (tối đa 600K) + Mở khóa Voucher Vàng' },
  { code: 'Diamond', badge: 'S-DIAMOND', label: 'Hạng Kim Cương', minSpent: 30000000, discountPercent: 3, perks: 'Giảm VIP 3% mọi đơn (tối đa 1.2 Triệu) + Mở khóa toàn bộ Voucher Kim Cương' },
];

const RANK_LEVEL = { All: 0, Bronze: 1, Silver: 2, Gold: 3, Diamond: 4 };
const RANK_VI_LABEL = { All: 'Tất cả thành viên', Bronze: 'Hạng Đồng', Silver: 'Hạng Bạc', Gold: 'Hạng Vàng', Diamond: 'Hạng Kim Cương' };

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [totalOrders, setTotalOrders] = useState(0);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();

  const [showEditModal, setShowEditModal] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [editForm, setEditForm] = useState({ fullName: '', phoneNumber: '', address: '' });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const [res, ordersRes, couponsRes] = await Promise.all([
          api.get('/Profile'),
          api.get('/Order/my-orders').catch(() => ({ data: { items: [] } })),
          api.get('/Coupon').catch(() => ({ data: [] })),
        ]);

        setProfile(res.data);
        setEditForm({
          fullName: res.data.fullName || '',
          phoneNumber: res.data.phoneNumber || '',
          address: res.data.address || '',
        });

        if (ordersRes.data && ordersRes.data.items) {
          setTotalOrders(ordersRes.data.totalCount || ordersRes.data.items.length);
        } else if (Array.isArray(ordersRes.data)) {
          setTotalOrders(ordersRes.data.length);
        }

        if (Array.isArray(couponsRes.data)) {
          const now = new Date();
          setCoupons(
            couponsRes.data.filter(
              (c) => c.isActive && new Date(c.expirationDate) >= now && (c.usageLimit === 0 || c.timesUsed < c.usageLimit)
            )
          );
        }
      } catch (err) {
        console.error('Lỗi lấy thông tin:', err);
        setError('Không thể lấy thông tin người dùng. Vui lòng thử lại sau.');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!editForm.fullName.trim()) {
      toast.warning('Vui lòng nhập họ và tên.');
      return;
    }

    try {
      setIsSaving(true);
      await api.put('/Profile', editForm);
      setProfile({ ...profile, ...editForm });
      setShowEditModal(false);
      toast.success('Cập nhật hồ sơ thành công!');
    } catch (err) {
      console.error('Lỗi khi cập nhật:', err);
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success(`Đã sao chép mã ${code}`);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <div
          className="loader inline-block"
          style={{
            borderTopColor: '#0071e3',
            width: '30px',
            height: '30px',
            animation: 'spin 1s linear infinite',
            border: '3px solid #f0f0f0',
            borderRadius: '50%',
          }}
        ></div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-danger">{error || 'Không tìm thấy người dùng'}</h2>
      </div>
    );
  }

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const formatVnd = (n) => `${new Intl.NumberFormat('vi-VN').format(Number(n) || 0)}đ`;

  const rankCode = profile.rankCode || 'Bronze';
  const rankDisplay = profile.rank || 'Thành viên Đồng';
  const rankBadge = profile.rankBadge || 'S-BRONZE';
  const totalSpent = Number(profile.totalSpent) || 0;
  const nextRankTarget = Number(profile.nextRankTarget) || 5000000;
  const remainingToNextRank =
    profile.remainingToNextRank !== undefined
      ? Number(profile.remainingToNextRank)
      : Math.max(0, nextRankTarget - totalSpent);
  const progressPercent =
    profile.progressPercent !== undefined
      ? Number(profile.progressPercent)
      : Math.min(100, Math.round((totalSpent / Math.max(1, nextRankTarget)) * 100));
  const tiers = Array.isArray(profile.tiers) && profile.tiers.length > 0 ? profile.tiers : DEFAULT_TIERS;
  const currentRankLevel = RANK_LEVEL[rankCode] || 1;

  return (
    <div className="profile-dashboard">
      {/* Row 1 */}
      <div className="profile-row-1">
        {/* User Card */}
        <div className="card-white profile-user-card">
          <div className="profile-avatar">{getInitials(profile.fullName)}</div>
          <h2 className="profile-name">{profile.fullName || 'Người dùng'}</h2>
          <div className="profile-phone">{profile.phoneNumber || 'Chưa cập nhật SĐT'}</div>

          <div className={`profile-rank-badge rank-${rankCode.toLowerCase()}`}>
            <Crown size={15} />
            {rankDisplay} ({rankBadge})
          </div>

          {profile.discountPercent > 0 ? (
            <div className="profile-vip-perk-tag">
              Đặc quyền VIP: Giảm tự động {profile.discountPercent}% mọi đơn hàng
            </div>
          ) : (
            <div style={{ fontSize: '0.8rem', color: '#6b7280', marginBottom: '16px' }}>
              Mua tích lũy từ 5.000.000đ để lên Hạng Bạc (-1% mọi đơn)
            </div>
          )}

          <div className="profile-last-update">
            <RefreshCw size={12} /> Cập nhật tự động theo đơn đã thanh toán & đã giao
          </div>
        </div>

        {/* Stats Card */}
        <div className="card-white profile-stats-card">
          <div className="stats-grid">
            <div>
              <div className="stat-item-label">TỔNG SỐ ĐƠN HÀNG</div>
              <div className="stat-item-value">{totalOrders}</div>
              {profile.qualifiedOrdersCount > 0 && (
                <div style={{ fontSize: '0.8rem', color: '#059669', marginTop: '4px', fontWeight: 500 }}>
                  {profile.qualifiedOrdersCount} đơn đã tích lũy
                </div>
              )}
            </div>
            <div>
              <div className="stat-item-label">TỔNG TIỀN TÍCH LŨY</div>
              <div className="stat-item-value blue">{formatVnd(totalSpent)}</div>
            </div>
          </div>

          <div className="rank-progress-container">
            <div className="rank-progress-header">
              <div className="rank-progress-title">
                {profile.nextRankLabel ? `Tiến trình lên ${profile.nextRankLabel}` : 'Đã đạt hạng thành viên cao nhất'}
              </div>
              <div className="rank-progress-amounts">
                {profile.nextRankLabel ? `${formatVnd(totalSpent)} / ${formatVnd(nextRankTarget)}` : `${formatVnd(totalSpent)} (MAX)`}
              </div>
            </div>
            <div className="progress-track">
              <div className="progress-fill active" style={{ width: `${progressPercent}%` }}></div>
            </div>
            {profile.nextRankLabel && remainingToNextRank > 0 ? (
              <div className="rank-progress-note">
                Bạn cần mua tích lũy thêm <strong>{formatVnd(remainingToNextRank)}</strong> để thăng lên{' '}
                <strong>{profile.nextRankLabel}</strong>.
              </div>
            ) : (
              <div className="rank-progress-note" style={{ color: '#1d4ed8', fontWeight: 600, fontStyle: 'normal' }}>
                Chúc mừng! Bạn đang sở hữu đặc quyền cao nhất của Hạng Kim Cương (-3% mọi đơn hàng).
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bảng lộ trình & đặc quyền 4 hạng thành viên */}
      <div className="card-white loyalty-tiers-card">
        <div className="loyalty-tiers-header">
          <h3 className="loyalty-tiers-title">
            <Crown size={20} color="#d97706" /> Lộ trình tích lũy & Đặc quyền Hạng thành viên
          </h3>
          <span className="loyalty-tiers-sub">Mua càng nhiều — Chiết khấu trực tiếp & Voucher càng lớn</span>
        </div>

        <div className="loyalty-tiers-grid">
          {tiers.map((tier) => {
            const isCurrent = tier.code === rankCode;
            const isUnlocked = totalSpent >= tier.minSpent;
            return (
              <div
                key={tier.code}
                className={`loyalty-tier-item ${isUnlocked ? 'unlocked' : ''} ${isCurrent ? 'current' : ''}`}
              >
                <div className="loyalty-tier-top">
                  <span className="loyalty-tier-name">{tier.label}</span>
                  {isCurrent ? (
                    <span className="loyalty-tier-status">Hiện tại</span>
                  ) : isUnlocked ? (
                    <CheckCircle2 size={16} color="#16a34a" />
                  ) : (
                    <Lock size={15} color="#9ca3af" />
                  )}
                </div>
                <div className="loyalty-tier-min">
                  {tier.minSpent === 0 ? 'Từ 0đ (Mặc định)' : `Tích lũy từ ${formatVnd(tier.minSpent)}`}
                </div>
                <div className="loyalty-tier-perk">{tier.perks}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 2 */}
      <div className="profile-row-2">
        <Link to="#" className="banner-card banner-blue">
          <div className="banner-content">
            <h3>S-Student</h3>
            <p>Ưu đãi dành cho Sinh viên</p>
          </div>
          <GraduationCap className="banner-icon" />
        </Link>
        <Link to="#" className="banner-card banner-red">
          <div className="banner-content">
            <h3>S-Business</h3>
            <p>Giải pháp cho doanh nghiệp</p>
          </div>
          <Briefcase className="banner-icon" />
        </Link>
        <div className="banner-card banner-black" onClick={() => setShowEditModal(true)}>
          <div className="banner-content">
            <h3>Địa chỉ nhận hàng</h3>
            <p>Thêm/Sửa địa chỉ giao hàng</p>
          </div>
          <MapPin className="banner-icon" />
        </div>
      </div>

      {/* Row 3 */}
      <div className="profile-row-3">
        <Link to="/account/orders" className="feature-card">
          <div className="feature-icon-wrapper red">
            <span style={{ fontWeight: '900', fontStyle: 'italic', color: '#fff', fontSize: '2.5rem' }}>ORDERS</span>
          </div>
          <h3>Đơn hàng gần đây</h3>
          <p>Xem danh sách các đơn hàng của bạn</p>
        </Link>
        <div className="feature-card" onClick={() => setShowVoucherModal(true)}>
          <div className="feature-icon-wrapper black">
            <Gift size={40} />
          </div>
          <h3>Ưu đãi theo Hạng của bạn</h3>
          <p>Khám phá {coupons.length} mã giảm giá theo hạng thành viên</p>
        </div>
      </div>

      {/* Voucher Modal theo Hạng */}
      {showVoucherModal && (
        <div className="profile-modal-overlay" onClick={() => setShowVoucherModal(false)}>
          <div
            className="profile-modal-content"
            style={{ maxWidth: '580px', maxHeight: '82vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="profile-modal-header">
              <div>
                <h2 className="profile-modal-title">Kho Voucher theo Hạng thành viên</h2>
                <div style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '2px' }}>
                  Hạng của bạn: <strong style={{ color: '#0071e3' }}>{rankDisplay}</strong> • Tích lũy:{' '}
                  <strong>{formatVnd(totalSpent)}</strong>
                </div>
              </div>
              <button className="profile-modal-close" onClick={() => setShowVoucherModal(false)}>
                <X size={24} />
              </button>
            </div>

            {coupons.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#6b7280', padding: '24px 0' }}>
                Hiện chưa có mã giảm giá nào đang hoạt động.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {coupons.map((c) => {
                  const reqRank = c.requiredRank || 'All';
                  const unlocked = currentRankLevel >= (RANK_LEVEL[reqRank] || 0);
                  return (
                    <div
                      key={c.id}
                      style={{
                        border: unlocked ? '1px solid #bfdbfe' : '1px dashed #d1d5db',
                        background: unlocked ? '#f8fafc' : '#f9fafb',
                        opacity: unlocked ? 1 : 0.72,
                        borderRadius: '12px',
                        padding: '14px 16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '1rem',
                              color: unlocked ? '#1d4ed8' : '#6b7280',
                              letterSpacing: '0.5px',
                            }}
                          >
                            {c.code}
                          </span>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: unlocked ? '#dcfce7' : '#f3f4f6',
                              color: unlocked ? '#15803d' : '#6b7280',
                            }}
                          >
                            {RANK_VI_LABEL[reqRank] || reqRank}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#111827', marginTop: '4px' }}>
                          Giảm {formatVnd(c.discountAmount)} • Đơn tối thiểu {formatVnd(c.minimumOrderAmount)}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#6b7280', marginTop: '2px' }}>
                          HSD: {new Date(c.expirationDate).toLocaleDateString('vi-VN')}
                        </div>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(c.code)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#0071e3',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <Copy size={14} /> Sao chép
                        </button>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.78rem',
                            color: '#9ca3af',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <Lock size={14} /> Cần {RANK_VI_LABEL[reqRank]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="profile-modal-overlay">
          <div className="profile-modal-content">
            <div className="profile-modal-header">
              <h2 className="profile-modal-title">Cập nhật thông tin</h2>
              <button className="profile-modal-close" onClick={() => setShowEditModal(false)}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSaveProfile}>
              <div className="profile-form-group">
                <label className="profile-form-label">Họ và tên</label>
                <input
                  type="text"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="profile-form-input"
                  required
                />
              </div>
              <div className="profile-form-group">
                <label className="profile-form-label">Số điện thoại</label>
                <input
                  type="text"
                  value={editForm.phoneNumber}
                  onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                  className="profile-form-input"
                />
              </div>
              <div className="profile-form-group">
                <label className="profile-form-label">Địa chỉ</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="profile-form-input"
                />
              </div>
              <div className="profile-form-actions">
                <button
                  type="button"
                  className="profile-btn-cancel"
                  onClick={() => setShowEditModal(false)}
                  disabled={isSaving}
                >
                  Hủy
                </button>
                <button type="submit" className="profile-btn-save" disabled={isSaving}>
                  {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
