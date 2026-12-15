import React, { useState, useEffect } from 'react';
import { ShoppingCart, Package, DollarSign, TrendingUp, PieChart as PieIcon, Award, BarChart3 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { API_BASE_URL } from '../../services/api';

const PIE_COLORS = ['#0071e3', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5856d6', '#00c7be'];

const STATUS_LABELS = {
  pending: 'Chờ xử lý',
  processing: 'Đang chuẩn bị',
  shipped: 'Đang giao',
  delivered: 'Đã giao',
  cancelled: 'Đã hủy',
};

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalProducts: 0,
    totalStock: 0,
  });
  const navigate = useNavigate();
  const [recentOrders, setRecentOrders] = useState([]);
  const [revenueData, setRevenueData] = useState([]);
  const [categoryRevenueData, setCategoryRevenueData] = useState([]);
  const [bestSellersData, setBestSellersData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [ordersRes, productsRes, stockRes, revenueRes, bestSellersRes, categoryRes] = await Promise.all([
          api.get('/Order?page=1&pageSize=6'),
          api.get('/Product?page=1&pageSize=1'),
          api.get('/Product/total-stock'),
          api.get('/Dashboard/monthly-revenue'),
          api.get('/Dashboard/best-sellers?limit=10'),
          api.get('/Dashboard/category-revenue'),
        ]);

        const ordersData = ordersRes.data;
        const productsData = productsRes.data;
        const stockData = stockRes.data;

        if (ordersData.items) {
          setRecentOrders(ordersData.items);
        }

        setRevenueData(
          (revenueRes.data || []).map((item) => ({
            name: `T${item.month}`,
            fullMonth: `Tháng ${item.month}`,
            revenue: item.revenue,
          }))
        );

        const realTotalRevenue = (revenueRes.data || []).reduce((sum, item) => sum + item.revenue, 0);

        setStats({
          totalOrders: ordersData.totalCount || 0,
          totalRevenue: realTotalRevenue,
          totalProducts: productsData.totalCount || 0,
          totalStock: stockData?.totalStock || 0,
        });

        setBestSellersData(bestSellersRes.data || []);

        setCategoryRevenueData(
          (categoryRes.data || [])
            .filter((item) => (item.totalRevenue || 0) > 0)
            .map((item) => ({
              name: item.categoryName,
              value: item.totalRevenue,
              sold: item.totalSold,
            }))
        );
      } catch (error) {
        console.error('Lỗi khi tải dữ liệu dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '64vh' }}>
        <div
          className="loader"
          style={{
            border: '3px solid #e5e5ea',
            borderTop: '3px solid #0071e3',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            animation: 'spin 1s linear infinite',
          }}
        />
      </div>
    );
  }

  const totalCatRevenue = categoryRevenueData.reduce((sum, c) => sum + (c.value || 0), 0) || 1;

  const statCards = [
    {
      title: 'Tổng đơn hàng',
      value: stats.totalOrders,
      icon: <ShoppingCart size={22} />,
      colorClass: 'blue',
      link: '/admin/orders',
    },
    {
      title: `Doanh thu năm ${new Date().getFullYear()}`,
      value: `${new Intl.NumberFormat('vi-VN').format(stats.totalRevenue)} đ`,
      icon: <DollarSign size={22} />,
      colorClass: 'green',
      link: '/admin/orders',
    },
    {
      title: 'Tổng sản phẩm',
      value: stats.totalProducts,
      icon: <Package size={22} />,
      colorClass: 'purple',
      link: '/admin/products',
    },
    {
      title: 'Tổng tồn kho',
      value: new Intl.NumberFormat('vi-VN').format(stats.totalStock),
      icon: <TrendingUp size={22} />,
      colorClass: 'orange',
      link: '/admin/products',
    },
  ];

  const formatOrderCode = (order) => {
    if (order.orderNumber) {
      return `DH-${String(order.orderNumber).padStart(4, '0')}`;
    }
    return `DH-${String(order.id || '').slice(-6).toUpperCase()}`;
  };

  return (
    <div className="dashboard-wrapper">
      <div className="admin-header" style={{ marginBottom: 0 }}>
        <h1 className="admin-title">Tổng quan thống kê</h1>
      </div>

      {/* TẦNG 1: 4 Thẻ thống kê KPI vừa khít 1 hàng */}
      <div className="stat-grid" style={{ marginBottom: 0 }}>
        {statCards.map((card, index) => (
          <div
            key={index}
            className="stat-card"
            onClick={() => navigate(card.link)}
            style={{ cursor: 'pointer' }}
            title={`${card.title}: ${card.value}`}
          >
            <div className={`stat-icon ${card.colorClass}`}>{card.icon}</div>
            <div className="stat-info">
              <p>{card.title}</p>
              <h3>{card.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* TẦNG 2: Biểu đồ Doanh thu theo tháng (Toàn chiều ngang khung hình) */}
      <div className="admin-card dashboard-full-card">
        <div className="admin-card-header dashboard-card-header-compact">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={20} color="#0071e3" />
            <h2 className="admin-card-title">Doanh thu theo tháng (Năm {new Date().getFullYear()})</h2>
          </div>
        </div>
        <div style={{ width: '100%', height: 300, padding: '14px 16px 10px 4px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={revenueData} margin={{ top: 12, right: 20, left: 16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f5" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fontSize: 12, fill: '#515154', fontWeight: 500 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={64}
                tick={{ fontSize: 12, fill: '#86868b' }}
                tickFormatter={(value) =>
                  new Intl.NumberFormat('vi-VN', { notation: 'compact', compactDisplay: 'short' }).format(value)
                }
              />
              <Tooltip
                labelFormatter={(_, payload) => payload?.[0]?.payload?.fullMonth || ''}
                formatter={(value) => [`${new Intl.NumberFormat('vi-VN').format(value)} đ`, 'Doanh thu']}
                cursor={{ fill: 'rgba(0, 113, 227, 0.05)' }}
                contentStyle={{ borderRadius: '12px', border: '1px solid #e5e5ea' }}
              />
              <Bar dataKey="revenue" name="Doanh thu" fill="#0071e3" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* TẦNG 3: Doanh thu theo Danh mục & Top 10 sản phẩm bán chạy (Song song 2 cột khớp khung hình) */}
      <div className="dashboard-mid-grid">
        {/* Cột trái: Doanh thu theo Danh mục */}
        <div className="admin-card">
          <div className="admin-card-header dashboard-card-header-compact" style={{ justifyContent: 'flex-start', gap: '8px' }}>
            <PieIcon size={20} color="#0071e3" />
            <h2 className="admin-card-title">Doanh thu theo Danh mục</h2>
          </div>

          {categoryRevenueData.length === 0 ? (
            <div style={{ display: 'flex', flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', color: '#86868b' }}>
              Chưa có dữ liệu danh mục
            </div>
          ) : (
            <div className="cat-revenue-layout">
              <div style={{ width: '100%', height: 225 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip
                      formatter={(value) => [`${new Intl.NumberFormat('vi-VN').format(value)} đ`, 'Doanh thu']}
                      contentStyle={{ borderRadius: '12px', border: '1px solid #e5e5ea' }}
                    />
                    <Pie
                      data={categoryRevenueData}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {categoryRevenueData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="cat-legend-list">
                {categoryRevenueData.map((entry, index) => {
                  const pct = Math.round(((entry.value || 0) / totalCatRevenue) * 100);
                  return (
                    <div key={entry.name} className="cat-legend-item" title={`${entry.name}: ${new Intl.NumberFormat('vi-VN').format(entry.value)} đ`}>
                      <span className="cat-legend-name">
                        <span
                          className="cat-legend-dot"
                          style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                        />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.name}</span>
                      </span>
                      <span className="cat-legend-pct">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Cột phải: Top 10 sản phẩm bán chạy nhất */}
        <div className="admin-card">
          <div className="admin-card-header dashboard-card-header-compact">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Award size={20} color="#ff9500" />
              <h2 className="admin-card-title">Top 10 sản phẩm bán chạy nhất</h2>
            </div>
            <button
              type="button"
              className="dashboard-view-all-btn"
              onClick={() => navigate('/admin/products')}
            >
              Sản phẩm
            </button>
          </div>

          <div className="bestseller-scroll-body">
            {bestSellersData.length === 0 ? (
              <div style={{ display: 'flex', height: 260, alignItems: 'center', justifyContent: 'center', color: '#86868b' }}>
                Chưa có dữ liệu
              </div>
            ) : (
              <ul className="bestseller-list">
                {bestSellersData.map((item, index) => {
                  const imgSrc = item.thumbnailUrl
                    ? item.thumbnailUrl.startsWith('/')
                      ? `${API_BASE_URL}${item.thumbnailUrl}`
                      : item.thumbnailUrl
                    : 'https://via.placeholder.com/50';

                  return (
                    <li key={index} className="bestseller-row">
                      <div
                        className="bestseller-rank"
                        style={{ background: index === 0 ? '#ff9500' : index < 3 ? '#0071e3' : '#8e8e93' }}
                      >
                        {index + 1}
                      </div>
                      <img
                        src={imgSrc}
                        alt={item.productName}
                        style={{ width: '42px', height: '42px', objectFit: 'contain', borderRadius: '8px', background: '#f5f5f7', padding: '2px', flexShrink: 0 }}
                        onError={(e) => {
                          e.target.src = 'https://via.placeholder.com/50';
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600, color: '#1d1d1f', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.productName}
                        </h4>
                        <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#86868b' }}>
                          SKU: <strong style={{ color: '#0071e3' }}>{item.variantSku}</strong>
                          {item.price ? ` • ${new Intl.NumberFormat('vi-VN').format(item.price)} đ` : ''}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <span style={{ display: 'block', fontSize: '0.72rem', color: '#86868b' }}>Đã bán</span>
                        <strong style={{ color: '#34c759', fontSize: '0.95rem' }}>{item.totalSold}</strong>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* TẦNG 4 (DƯỚI CÙNG): Bảng Đơn hàng gần đây (Toàn chiều ngang khung hình) */}
      <div className="admin-card dashboard-full-card">
        <div className="admin-card-header dashboard-card-header-compact">
          <h2 className="admin-card-title">Đơn hàng gần đây</h2>
          <button
            type="button"
            className="dashboard-view-all-btn"
            onClick={() => navigate('/admin/orders')}
          >
            Xem tất cả đơn hàng
          </button>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ padding: '0.95rem 1.5rem' }}>Mã ĐH</th>
                <th style={{ padding: '0.95rem 1.5rem' }}>Khách hàng</th>
                <th style={{ padding: '0.95rem 1.5rem' }}>Thanh toán</th>
                <th style={{ padding: '0.95rem 1.5rem' }}>Ngày đặt</th>
                <th style={{ padding: '0.95rem 1.5rem' }}>Tổng tiền</th>
                <th style={{ padding: '0.95rem 1.5rem' }}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: '#86868b', padding: '2rem' }}>
                    Chưa có đơn hàng nào.
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => {
                  const statusKey = (order.status || 'pending').toLowerCase();
                  const badgeColor =
                    statusKey === 'delivered'
                      ? 'green'
                      : statusKey === 'shipped'
                      ? 'blue'
                      : statusKey === 'cancelled'
                      ? 'red'
                      : 'yellow';

                  return (
                    <tr key={order.id}>
                      <td style={{ padding: '0.95rem 1.5rem', whiteSpace: 'nowrap' }}>
                        <strong>{formatOrderCode(order)}</strong>
                      </td>
                      <td style={{ padding: '0.95rem 1.5rem' }}>{order.customerName}</td>
                      <td style={{ padding: '0.95rem 1.5rem', color: '#515154', fontSize: '0.88rem' }}>
                        {order.paymentMethod || 'COD'}
                      </td>
                      <td style={{ padding: '0.95rem 1.5rem', whiteSpace: 'nowrap' }}>
                        {new Date(order.date).toLocaleDateString('vi-VN')}
                      </td>
                      <td style={{ padding: '0.95rem 1.5rem', fontWeight: 600, color: '#0071e3', whiteSpace: 'nowrap' }}>
                        {new Intl.NumberFormat('vi-VN').format(order.totalAmount)} đ
                      </td>
                      <td style={{ padding: '0.95rem 1.5rem', whiteSpace: 'nowrap' }}>
                        <span className={`admin-badge badge-${badgeColor}`}>
                          {STATUS_LABELS[statusKey] || order.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
