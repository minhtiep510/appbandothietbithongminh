import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  ShoppingCart,
  Truck,
  AlertTriangle,
  ArrowRight,
  Package,
  Image,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import api from '../../services/api';

export default function StaffWorkspace() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState({
    waitingChats: 0,
    activeChats: 0,
    unreadStaffMessages: 0,
    pendingOrders: 0,
    processingOrders: 0,
    shippedOrders: 0,
    lowStockVariants: [],
  });
  const [loading, setLoading] = useState(true);

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    currentUser = null;
  }

  useEffect(() => {
    let mounted = true;
    const fetchOverview = async () => {
      try {
        const res = await api.get('/Support/staff-overview');
        if (mounted && res.data) {
          setOverview(res.data);
        }
      } catch (err) {
        console.error('Lỗi tải tổng quan nhân viên:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchOverview();
    const timer = setInterval(fetchOverview, 6000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const kpiCards = [
    {
      title: 'Khách chờ tư vấn CSKH',
      value: overview.waitingChats,
      sub:
        overview.unreadStaffMessages > 0
          ? `${overview.unreadStaffMessages} tin nhắn mới chưa đọc`
          : `${overview.activeChats} phiên đang tư vấn`,
      icon: <MessageSquare size={22} />,
      bg: '#eff6ff',
      color: '#2563eb',
      urgent: overview.waitingChats > 0 || overview.unreadStaffMessages > 0,
      onClick: () => navigate('/admin/support'),
    },
    {
      title: 'Đơn hàng chờ xác nhận',
      value: overview.pendingOrders,
      sub: 'Cần kiểm tra & duyệt đơn',
      icon: <Clock size={22} />,
      bg: '#fef3c7',
      color: '#d97706',
      urgent: overview.pendingOrders > 0,
      onClick: () => navigate('/admin/orders'),
    },
    {
      title: 'Đơn đang xử lý & giao',
      value: (overview.processingOrders || 0) + (overview.shippedOrders || 0),
      sub: `${overview.processingOrders || 0} đang đóng gói • ${overview.shippedOrders || 0} đang giao`,
      icon: <Truck size={22} />,
      bg: '#ecfdf5',
      color: '#059669',
      urgent: false,
      onClick: () => navigate('/admin/orders'),
    },
    {
      title: 'Biến thể sắp hết kho',
      value: overview.lowStockVariants?.length || 0,
      sub: 'Tồn kho từ 5 máy trở xuống',
      icon: <AlertTriangle size={22} />,
      bg: '#fef2f2',
      color: '#dc2626',
      urgent: (overview.lowStockVariants?.length || 0) > 0,
      onClick: () => navigate('/admin/products'),
    },
  ];

  return (
    <div>
      <div
        className="admin-header"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          padding: '22px 26px',
          borderRadius: '16px',
          color: '#ffffff',
          marginBottom: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(16, 185, 129, 0.18)',
              color: '#34d399',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '0.76rem',
              fontWeight: 700,
              marginBottom: '8px',
            }}
          >
            <CheckCircle2 size={13} /> CA TRỰC NHÂN VIÊN VẬN HÀNH & CSKH
          </div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 700, color: '#ffffff' }}>
            Xin chào, {currentUser?.fullName || 'Nhân viên'}!
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#94a3b8' }}>
            Theo dõi tin nhắn khách hàng cần tư vấn trực tiếp, duyệt đơn hàng mới và kiểm soát tồn kho sản phẩm.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/support')}
          style={{
            background: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '10px',
            padding: '11px 18px',
            fontWeight: 600,
            fontSize: '0.9rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 8px 20px rgba(37, 99, 235, 0.35)',
          }}
        >
          <MessageSquare size={18} />
          Mở Hộp thư CSKH
          {overview.unreadStaffMessages > 0 && (
            <span
              style={{
                background: '#ef4444',
                color: '#fff',
                borderRadius: '999px',
                padding: '1px 8px',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              {overview.unreadStaffMessages}
            </span>
          )}
        </button>
      </div>

      {/* 4 Operational KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '22px',
        }}
      >
        {kpiCards.map((card, idx) => (
          <div
            key={idx}
            onClick={card.onClick}
            className="admin-card"
            style={{
              padding: '18px 20px',
              cursor: 'pointer',
              border: card.urgent ? `1.5px solid ${card.color}40` : undefined,
              transition: 'transform 0.18s ease, box-shadow 0.18s ease',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {card.title}
                </div>
                <div
                  style={{
                    fontSize: '1.9rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    margin: '6px 0 4px',
                  }}
                >
                  {loading ? '—' : card.value}
                </div>
                <div style={{ fontSize: '0.78rem', color: card.urgent ? card.color : 'var(--text-muted)', fontWeight: card.urgent ? 600 : 400 }}>
                  {card.sub}
                </div>
              </div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: card.bg,
                  color: card.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {card.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions + Low Stock Table */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '18px', alignItems: 'start' }}>
        <div className="admin-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              Cảnh báo Biến thể sắp hết hàng (Tồn kho ≤ 5)
            </h3>
            <button
              type="button"
              className="btn-outline"
              onClick={() => navigate('/admin/products')}
              style={{ fontSize: '0.8rem', padding: '6px 12px' }}
            >
              Xem toàn bộ kho
            </button>
          </div>

          {!overview.lowStockVariants || overview.lowStockVariants.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Tất cả các phiên bản sản phẩm trong kho đều đang dồi dào (trên 5 máy).
            </div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Phiên bản</th>
                    <th>Tồn kho</th>
                    <th style={{ textAlign: 'right' }}>Cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.lowStockVariants.map((item, i) => (
                    <tr key={`${item.productId}-${item.sku}-${i}`}>
                      <td><strong>{item.productName}</strong></td>
                      <td style={{ color: 'var(--text-muted)' }}>{item.variantLabel}</td>
                      <td>
                        <span
                          className={`admin-badge ${item.stockQuantity === 0 ? 'badge-red' : 'badge-yellow'}`}
                        >
                          {item.stockQuantity === 0 ? 'Hết hàng (0)' : `Còn ${item.stockQuantity} máy`}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                          onClick={() => navigate(`/admin/products/${item.productId}/variants`)}
                        >
                          Nhập kho
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="admin-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', fontWeight: 700 }}>
            Tác vụ nhanh trong ca
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={() => navigate('/admin/support')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '13px 14px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                cursor: 'pointer',
                fontWeight: 600,
                color: '#0f172a',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <MessageSquare size={18} color="#2563eb" /> Trả lời Chat khách hàng
              </span>
              <ArrowRight size={16} color="#64748b" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '13px 14px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                cursor: 'pointer',
                fontWeight: 600,
                color: '#0f172a',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShoppingCart size={18} color="#d97706" /> Duyệt & Cập nhật Đơn hàng
              </span>
              <ArrowRight size={16} color="#64748b" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/products')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '13px 14px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                cursor: 'pointer',
                fontWeight: 600,
                color: '#0f172a',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Package size={18} color="#059669" /> Quản lý Biến thể & Giá kho
              </span>
              <ArrowRight size={16} color="#64748b" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/banners')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '13px 14px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                cursor: 'pointer',
                fontWeight: 600,
                color: '#0f172a',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Image size={18} color="#7c3aed" /> Cập nhật Banner Chiến dịch
              </span>
              <ArrowRight size={16} color="#64748b" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
