const nodemailer = require('nodemailer');

const buildTransporter = (portOverride) => {
  const cleanUser = (process.env.SMTP_USER || '').trim();
  const cleanPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const port = Number(portOverride || process.env.SMTP_PORT) || 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    family: 4,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    auth: {
      user: cleanUser,
      pass: cleanPass,
    },
  });
};

const sendEmail = async (to, subject, html) => {
  if (!to) return false;
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[EmailService] SMTP chưa được cấu hình. Bỏ qua gửi mail tới ${to}`);
    return false;
  }

  const senderEmail = (process.env.SMTP_SENDER_EMAIL || process.env.SMTP_USER).trim();
  const senderName = process.env.SMTP_SENDER_NAME || 'MobileStore';
  const mailOptions = {
    from: `"${senderName}" <${senderEmail}>`,
    to,
    subject,
    html,
  };

  try {
    const transporter = buildTransporter();
    const info = await transporter.sendMail(mailOptions);
    console.log(`[EmailService] Đã gửi email thành công tới ${to} (MessageId: ${info.messageId})`);
    return true;
  } catch (err) {
    const currentPort = Number(process.env.SMTP_PORT) || 465;
    if (currentPort !== 465) {
      try {
        const fallbackTransporter = buildTransporter(465);
        const info = await fallbackTransporter.sendMail(mailOptions);
        console.log(`[EmailService] Đã gửi email (qua cổng SSL 465) tới ${to} (MessageId: ${info.messageId})`);
        return true;
      } catch (err2) {
        console.error(`[EmailService] Lỗi gửi email tới ${to}:`, err2.message);
        return false;
      }
    }
    console.error(`[EmailService] Lỗi gửi email tới ${to}:`, err.message);
    return false;
  }
};

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)} đ`;

const formatOrderCode = (order) =>
  order.orderNumber
    ? `DH-${String(order.orderNumber).padStart(4, '0')}`
    : `DH-${String(order._id || '').slice(-6).toUpperCase()}`;

const PAYMENT_METHOD_LABELS = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  VietQR: 'Chuyển khoản nhanh qua mã VietQR',
  BankTransfer: 'Chuyển khoản ngân hàng',
};

const ORDER_STATUS_INFO = {
  pending: { label: 'Chờ xác nhận', color: '#d97706', note: 'Đơn hàng của bạn đã được tiếp nhận và đang chờ xác nhận.' },
  processing: { label: 'Đang chuẩn bị hàng', color: '#2563eb', note: 'Cửa hàng đang đóng gói sản phẩm để bàn giao cho đơn vị vận chuyển.' },
  shipped: { label: 'Đang giao hàng', color: '#0284c7', note: 'Đơn hàng đang trên đường giao tới địa chỉ của bạn. Vui lòng chú ý điện thoại!' },
  delivered: { label: 'Giao hàng thành công', color: '#16a34a', note: 'Đơn hàng đã được giao thành công. Cảm ơn bạn đã mua sắm tại MobileStore!' },
  cancelled: { label: 'Đã hủy', color: '#dc2626', note: 'Đơn hàng của bạn đã được hủy theo yêu cầu hoặc từ hệ thống.' },
};

/**
 * Gửi email hóa đơn xác nhận ngay khi khách đặt hàng (Checkout) thành công
 */
const sendOrderConfirmationEmail = async (user, order, subTotal) => {
  if (!user || !user.email || !order) return false;

  const orderCode = formatOrderCode(order);
  const orderDateStr = new Date(order.orderDate || Date.now()).toLocaleString('vi-VN');
  const paymentLabel = PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod || 'COD';
  const computedSubTotal =
    typeof subTotal === 'number'
      ? subTotal
      : (order.items || []).reduce((sum, it) => sum + (it.unitPrice || 0) * (it.quantity || 1), 0);

  const itemsRowsHtml = (order.items || [])
    .map((item) => {
      const variantText = [item.size, item.color].filter(Boolean).join(' • ');
      const lineTotal = (item.unitPrice || 0) * (item.quantity || 1);
      return `
        <tr>
          <td style="padding: 12px 10px; border-bottom: 1px solid #f1f5f9;">
            <div style="font-weight: 600; color: #111827; font-size: 14px;">${item.productName}</div>
            ${variantText ? `<div style="color: #6b7280; font-size: 12px; margin-top: 2px;">Phiên bản: ${variantText}</div>` : ''}
            ${item.sku ? `<div style="color: #9ca3af; font-size: 11px;">SKU: ${item.sku}</div>` : ''}
          </td>
          <td style="padding: 12px 8px; border-bottom: 1px solid #f1f5f9; text-align: center; color: #374151; font-size: 14px;">
            x${item.quantity}
          </td>
          <td style="padding: 12px 10px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #111827; font-size: 14px; white-space: nowrap;">
            ${formatVnd(lineTotal)}
          </td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background: #d70018; padding: 22px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px;">Đặt hàng thành công tại MobileStore!</h2>
        <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.92;">Mã đơn hàng: <strong>#${orderCode}</strong> • ${orderDateStr}</p>
      </div>

      <div style="padding: 22px 24px;">
        <p style="margin: 0 0 14px; color: #1f2937; font-size: 15px;">
          Xin chào <strong>${user.fullName || 'Quý khách'}</strong>,
        </p>
        <p style="margin: 0 0 18px; color: #4b5563; font-size: 14px; line-height: 1.5;">
          Cảm ơn bạn đã tin tưởng mua sắm tại <strong>MobileStore</strong>. Đơn hàng của bạn đã được hệ thống ghi nhận với thông tin chi tiết như sau:
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 20px; font-size: 13.5px; color: #334155; line-height: 1.65;">
          <div><strong>Người nhận:</strong> ${user.fullName || user.email}</div>
          <div><strong>Số điện thoại:</strong> ${order.phone || user.phoneNumber || '—'}</div>
          <div><strong>Địa chỉ giao hàng:</strong> ${order.shippingAddress || '—'}</div>
          <div><strong>Phương thức thanh toán:</strong> ${paymentLabel}</div>
        </div>

        <h3 style="margin: 0 0 10px; font-size: 15px; color: #111827;">Chi tiết sản phẩm</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <thead>
            <tr style="background: #f1f5f9; color: #475569; font-size: 12px; text-transform: uppercase;">
              <th style="padding: 10px; text-align: left;">Sản phẩm</th>
              <th style="padding: 10px 8px; text-align: center;">SL</th>
              <th style="padding: 10px; text-align: right;">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRowsHtml}
          </tbody>
        </table>

        <div style="border-top: 2px solid #f1f5f9; padding-top: 12px; font-size: 14px; color: #374151;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <span>Tạm tính:</span>
            <strong style="float: right;">${formatVnd(computedSubTotal)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <span>Phí vận chuyển:</span>
            <strong style="float: right;">${order.shippingFee > 0 ? formatVnd(order.shippingFee) : 'Miễn phí'}</strong>
          </div>
          ${
            order.rankDiscountAmount > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 6px; color: #2563eb;">
                  <span>Chiết khấu VIP hạng thành viên (${order.memberRankAtOrder || 'VIP'}):</span>
                  <strong style="float: right;">- ${formatVnd(order.rankDiscountAmount)}</strong>
                </div>`
              : ''
          }
          ${
            order.discountAmount > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 6px; color: #16a34a;">
                  <span>Mã giảm giá (${order.couponCode || 'Coupon'}):</span>
                  <strong style="float: right;">- ${formatVnd(order.discountAmount)}</strong>
                </div>`
              : ''
          }
          <div style="border-top: 1px dashed #cbd5e1; margin-top: 10px; padding-top: 10px; font-size: 16px; color: #d70018;">
            <strong>Tổng thanh toán:</strong>
            <strong style="float: right; font-size: 18px;">${formatVnd(order.totalAmount)}</strong>
          </div>
        </div>
      </div>

      <div style="background: #f9fafb; padding: 14px 24px; text-align: center; color: #6b7280; font-size: 12.5px; border-top: 1px solid #f1f5f9;">
        Bạn có thể theo dõi tiến độ giao hàng trong mục <strong>Đơn hàng của tôi</strong> trên website MobileStore.
      </div>
    </div>
  `;

  return sendEmail(user.email, `[MobileStore] Xác nhận đơn hàng #${orderCode} thành công`, html);
};

/**
 * Gửi email thông báo khi trạng thái đơn hàng hoặc thanh toán được cập nhật
 */
const sendOrderStatusUpdateEmail = async (user, order, customHeadline = null) => {
  if (!user || !user.email || !order) return false;

  const orderCode = formatOrderCode(order);
  const statusKey = (order.status || 'pending').toLowerCase();
  const info = ORDER_STATUS_INFO[statusKey] || ORDER_STATUS_INFO.pending;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background: ${info.color}; padding: 20px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 19px;">${customHeadline || `Cập nhật đơn hàng #${orderCode}`}</h2>
        <p style="margin: 6px 0 0; font-size: 13.5px; opacity: 0.95;">Trạng thái hiện tại: <strong>${info.label}</strong></p>
      </div>
      <div style="padding: 22px 24px; color: #374151; font-size: 14px; line-height: 1.6;">
        <p style="margin: 0 0 12px;">Xin chào <strong>${user.fullName || 'Quý khách'}</strong>,</p>
        <p style="margin: 0 0 16px;">${info.note}</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px;">
          <div><strong>Mã đơn hàng:</strong> #${orderCode}</div>
          <div><strong>Tổng thanh toán:</strong> <span style="color: #d70018; font-weight: bold;">${formatVnd(order.totalAmount)}</span></div>
          <div><strong>Trạng thái thanh toán:</strong> ${order.paymentStatus === 'Paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</div>
        </div>
      </div>
    </div>
  `;

  return sendEmail(user.email, `[MobileStore] Đơn hàng #${orderCode} — ${customHeadline || info.label}`, html);
};

module.exports = {
  sendEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
};
