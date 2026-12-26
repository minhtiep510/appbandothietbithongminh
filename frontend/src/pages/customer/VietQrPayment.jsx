import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Copy, AlertCircle, ShoppingBag, CheckCircle2, ArrowRight, ShieldCheck, Clock, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../components/Toast';
import '../../styles/VietQrPayment.css';

export default function VietQrPayment() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const state = location.state || {};
  const orderId = state.orderId;
  const amount = state.amount || 0;

  const [currentAmount, setCurrentAmount] = useState(amount);
  const [isPaid, setIsPaid] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(15 * 60);
  const [redirectCountdown, setRedirectCountdown] = useState(6);
  const notifiedRef = useRef(false);

  // Cấu hình tài khoản MB Bank nhận thanh toán
  const BANK_ID = 'MB';
  const ACCOUNT_NO = '7890105102005';
  const ACCOUNT_NAME = 'NGUYEN MINH TIEP';
  const TRANSFER_CONTENT = `DH${orderId}`;

  // Link sinh mã VietQR chuẩn Napas 247 chính thức
  const qrCodeUrl = `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${currentAmount}&addInfo=${encodeURIComponent(TRANSFER_CONTENT)}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`;

  useEffect(() => {
    if (!orderId) {
      toast.warning('Không tìm thấy thông tin đơn hàng');
      navigate('/account/orders');
      return;
    }

    // Nếu vào lại từ trang Lịch sử đơn hàng mà chưa có amount, tự động lấy chi tiết đơn
    api
      .get(`/Order/${orderId}`)
      .then((res) => {
        if (res.data?.totalAmount) {
          setCurrentAmount(res.data.totalAmount);
        }
        if (res.data?.paymentStatus === 'Paid') {
          setIsPaid(true);
        } else if ((res.data?.status || '').toLowerCase() === 'cancelled') {
          setIsExpired(true);
        } else if (res.data?.orderDate) {
          const expireAtMs = new Date(res.data.orderDate).getTime() + 15 * 60 * 1000;
          const left = Math.max(0, Math.floor((expireAtMs - Date.now()) / 1000));
          setRemainingSeconds(left);
          if (left <= 0) setIsExpired(true);
        }
      })
      .catch((err) => {
        console.error('Lỗi lấy chi tiết đơn hàng:', err);
      });
  }, [orderId, navigate, toast]);

  // Tự động kiểm tra giao dịch liên tục mỗi 2 giây và thông báo ngay khi nhận được tiền
  useEffect(() => {
    if (!orderId || isPaid || isExpired) return;

    const checkStatusNow = async () => {
      try {
        const res = await api.get(`/Sepay/check-status/${orderId}`);
        if (res.data?.expiresAt) {
          const left = Math.max(0, Math.floor((new Date(res.data.expiresAt).getTime() - Date.now()) / 1000));
          setRemainingSeconds(left);
        }
        if (res.data?.isCancelled) {
          setIsExpired(true);
          return;
        }
        if (res.data?.isPaid && !notifiedRef.current) {
          notifiedRef.current = true;
          setIsPaid(true);
          toast.success(`Thanh toán thành công đơn hàng #DH${orderId}! Hệ thống đã nhận được tiền.`);
        }
      } catch {
        // Bỏ qua lỗi kết nối tạm thời trong lúc chờ
      }
    };

    checkStatusNow();
    const intervalId = setInterval(checkStatusNow, 2000);
    return () => clearInterval(intervalId);
  }, [orderId, isPaid, isExpired, toast]);

  // Đếm ngược 15 phút hết hạn thanh toán
  useEffect(() => {
    if (isPaid || isExpired) return;
    if (remainingSeconds <= 0) {
      setIsExpired(true);
      return;
    }
    const timer = setTimeout(() => setRemainingSeconds((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [remainingSeconds, isPaid, isExpired]);

  const formatCountdown = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  // Khi đã thanh toán thành công -> Đếm ngược tự động chuyển về trang Đơn hàng của tôi
  useEffect(() => {
    if (!isPaid) return;
    if (redirectCountdown <= 0) {
      navigate('/account/orders');
      return;
    }
    const timer = setTimeout(() => setRedirectCountdown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [isPaid, redirectCountdown, navigate]);

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}!`);
  };

  // MÀN HÌNH TỰ ĐỘNG BẬT LÊN NGAY KHI NHẬN ĐƯỢC TIỀN
  if (isPaid) {
    return (
      <div className="vietqr-container">
        <div className="vietqr-card" style={{ textAlign: 'center', padding: '48px 32px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            <CheckCircle2 size={76} color="#10b981" />
          </div>
          <h2 style={{ fontSize: '25px', fontWeight: '800', color: '#10b981', marginBottom: '10px' }}>
            Thanh toán thành công!
          </h2>
          <p style={{ color: '#374151', fontSize: '15.5px', marginBottom: '10px', lineHeight: 1.55 }}>
            Hệ thống đã nhận được <strong>{new Intl.NumberFormat('vi-VN').format(currentAmount)} đ</strong> cho đơn hàng{' '}
            <strong>#DH{orderId}</strong> và tự động chuyển sang trạng thái chuẩn bị hàng.
          </p>
          <p style={{ color: '#6b7280', fontSize: '13.5px', marginBottom: '26px' }}>
            Tự động chuyển đến trang Đơn hàng của bạn sau <strong>{redirectCountdown}s</strong>...
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-confirm-paid"
              onClick={() => navigate('/account/orders')}
              style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px', background: '#10b981' }}
            >
              <ShoppingBag size={18} /> Xem đơn hàng ngay
            </button>
            <button
              type="button"
              className="btn-view-order"
              onClick={() => navigate('/')}
              style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              Tiếp tục mua sắm <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MÀN HÌNH KHI ĐƠN HÀNG HẾT HẠN THANH TOÁN (QUÁ 15 PHÚT)
  if (isExpired) {
    return (
      <div className="vietqr-container">
        <div className="vietqr-card" style={{ textAlign: 'center', padding: '48px 32px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            <XCircle size={74} color="#dc2626" />
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#dc2626', marginBottom: '10px' }}>
            Đơn hàng đã hết thời gian thanh toán
          </h2>
          <p style={{ color: '#374151', fontSize: '15px', marginBottom: '24px', lineHeight: 1.6 }}>
            Đơn hàng <strong>#DH{orderId}</strong> đã quá hạn <strong>15 phút</strong> chưa nhận được chuyển khoản nên hệ thống tự động hủy và hoàn lại sản phẩm về kho.
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-view-order"
              onClick={() => navigate('/account/orders')}
              style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <ShoppingBag size={18} /> Xem đơn hàng của tôi
            </button>
            <button
              type="button"
              className="btn-confirm-paid"
              onClick={() => navigate('/')}
              style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px', background: '#d70018' }}
            >
              Đặt lại đơn mới <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MÀN HÌNH QUÉT MÃ QR & TỰ ĐỘNG LẮNG NGHE TIỀN VÀO REAL-TIME
  return (
    <div className="vietqr-container">
      <div className="vietqr-card">
        {/* Header VietQR */}
        <div className="vietqr-header">
          <div className="bank-brand-badge">
            <span className="brand-mb">MB BANK</span>
            <span className="brand-napas">NAPAS 247</span>
          </div>
          <h2>Quét mã VietQR chuyển khoản</h2>
          <p>
            Mở ứng dụng <strong>MB Bank, MoMo hoặc bất kỳ App ngân hàng nào</strong> để quét mã
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              marginTop: '10px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: remainingSeconds <= 180 ? '#fef2f2' : '#fffbeb',
              border: `1px solid ${remainingSeconds <= 180 ? '#fecaca' : '#fde68a'}`,
              color: remainingSeconds <= 180 ? '#dc2626' : '#b45309',
              fontSize: '13.5px',
              fontWeight: 700,
            }}
          >
            <Clock size={15} />
            <span>Hết hạn thanh toán sau: {formatCountdown(remainingSeconds)}</span>
          </div>
        </div>

        {/* Khung mã QR VietQR Napas chuẩn */}
        <div className="vietqr-wrapper">
          <div className="vietqr-frame">
            <img src={qrCodeUrl} alt="Mã VietQR" className="vietqr-image" />
          </div>
          <div
            className="vietqr-scan-hint"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '16px',
              padding: '8px 16px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '999px',
              color: '#1d4ed8',
              fontWeight: 600,
              fontSize: '13.5px',
            }}
          >
            <div
              className="loader inline-block"
              style={{
                width: '15px',
                height: '15px',
                border: '2px solid #bfdbfe',
                borderTop: '2px solid #1d4ed8',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                flexShrink: 0,
              }}
            />
            <span>Đang tự động kiểm tra giao dịch — Sẽ tự báo thành công ngay khi nhận được tiền...</span>
          </div>
        </div>

        {/* Thông tin chuyển tiền chi tiết */}
        <div className="transfer-details">
          <div className="detail-row">
            <span className="label">Ngân hàng thụ hưởng:</span>
            <span className="value">
              <strong>MB Bank (Ngân hàng Quân Đội)</strong>
            </span>
          </div>

          <div className="detail-row">
            <span className="label">Chủ tài khoản:</span>
            <span className="value">
              <strong>{ACCOUNT_NAME}</strong>
            </span>
          </div>

          <div className="detail-row">
            <span className="label">Số tài khoản:</span>
            <div className="value-with-copy">
              <strong>{ACCOUNT_NO}</strong>
              <button
                type="button"
                className="btn-copy"
                onClick={() => copyToClipboard(ACCOUNT_NO, 'Số tài khoản')}
              >
                <Copy size={13} /> Sao chép
              </button>
            </div>
          </div>

          <div className="detail-row">
            <span className="label">Số tiền:</span>
            <div className="value-with-copy">
              <strong className="amount-highlight">
                {new Intl.NumberFormat('vi-VN').format(currentAmount)} đ
              </strong>
              <button
                type="button"
                className="btn-copy"
                onClick={() => copyToClipboard(currentAmount.toString(), 'Số tiền')}
              >
                <Copy size={13} /> Sao chép
              </button>
            </div>
          </div>

          <div className="detail-row">
            <span className="label">Nội dung chuyển khoản:</span>
            <div className="value-with-copy">
              <strong className="content-highlight">{TRANSFER_CONTENT}</strong>
              <button
                type="button"
                className="btn-copy"
                onClick={() => copyToClipboard(TRANSFER_CONTENT, 'Nội dung')}
              >
                <Copy size={13} /> Sao chép
              </button>
            </div>
          </div>
        </div>

        {/* Lưu ý tự động xác nhận */}
        <div className="notice-box" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534' }}>
          <ShieldCheck size={20} color="#16a34a" style={{ flexShrink: 0 }} />
          <span>
            Bạn <strong>không cần bấm nút xác nhận</strong>. Ngay khi chuyển khoản đúng nội dung{' '}
            <strong>{TRANSFER_CONTENT}</strong>, màn hình sẽ tự động thông báo thành công trong vài giây.
          </span>
        </div>

        {/* Nút phụ quay về đơn hàng */}
        <div className="action-buttons" style={{ marginTop: '14px' }}>
          <button
            type="button"
            className="btn-view-order"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => navigate('/account/orders')}
          >
            <ShoppingBag size={18} /> Xem danh sách đơn hàng của tôi
          </button>
        </div>
      </div>
    </div>
  );
}
