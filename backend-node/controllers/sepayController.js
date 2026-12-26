const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');
const Order = require('../models/Order');
const User = require('../models/User');
const { isValidObjectId, syncUserLoyalty } = require('../utils/helpers');
const { sendOrderStatusUpdateEmail } = require('../utils/emailService');
const { EXPIRE_MINUTES } = require('../utils/orderExpirationJob');

const markOrderAsPaid = async (order, sourceLabel = 'SEPAY') => {
  if (order.paymentStatus === 'Paid') return order;

  order.paymentStatus = 'Paid';
  if ((order.status || '').toLowerCase() === 'pending') {
    order.status = 'processing';
  }
  await order.save();

  if (order.userId) {
    await syncUserLoyalty(order.userId);
    User.findById(order.userId)
      .select('fullName email')
      .then((customer) => {
        if (customer?.email) {
          return sendOrderStatusUpdateEmail(
            customer,
            order,
            `Thanh toán thành công đơn hàng #DH-${String(order.orderNumber).padStart(4, '0')}`
          );
        }
      })
      .catch((e) => console.error('[SepayEmail] Lỗi gửi mail xác nhận thanh toán:', e.message));
  }

  console.log(`[${sourceLabel} THÀNH CÔNG]: Đơn hàng #${order.orderNumber} đã được tự động xác nhận thanh toán!`);
  return order;
};

const verifyWebhookApiKey = (req) => {
  const expectedKey = (process.env.SEPAY_WEBHOOK_API_KEY || '').trim();
  if (!expectedKey) return true; // Nếu chưa bật key trong .env thì giữ tương thích

  const authHeader = String(req.headers.authorization || req.headers['x-api-key'] || '').trim();
  if (!authHeader) return false;

  // SePay gửi chuẩn: "Authorization: Apikey <API_KEY>"
  const providedKey = authHeader.replace(/^(?:Apikey|Bearer)\s+/i, '').trim();
  if (!providedKey) return false;

  const expectedBuf = Buffer.from(expectedKey, 'utf8');
  const providedBuf = Buffer.from(providedKey, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

exports.handleWebhook = async (req, res, next) => {
  try {
    // 1. Xác thực API Key từ SePay để chống giả mạo Webhook thanh toán 0đ
    if (!verifyWebhookApiKey(req)) {
      console.warn('[SEPAY WEBHOOK BLOCKED]: Sai hoặc thiếu Authorization Apikey!');
      return res.status(401).json({ success: false, message: 'Unauthorized Webhook' });
    }

    const dto = req.body;
    if (!dto) {
      return res.status(400).json({ success: false, message: 'Payload trống' });
    }

    const transferAmount = Number(dto.transferAmount || 0);
    console.log(`[SEPAY WEBHOOK]: Số tiền = ${transferAmount}, Nội dung = ${dto.content}`);

    if (dto.transferType && dto.transferType.toLowerCase() !== 'in') {
      return res.json({ success: true, message: 'Bỏ qua giao dịch tiền ra' });
    }

    const content = `${dto.content || ''} ${dto.description || ''} ${dto.code || ''}`;
    const match = content.match(/DH[-_\s]?0*(\d+)/i);

    if (!match) {
      return res.json({ success: false, message: 'Không tìm thấy mã đơn hàng DH trong nội dung' });
    }

    const orderNumber = parseInt(match[1], 10);
    const order = await Order.findOne({ orderNumber });
    if (!order) {
      return res.json({ success: false, message: `Không tìm thấy đơn hàng #${orderNumber}` });
    }

    if (order.paymentStatus === 'Paid') {
      return res.json({ success: true, message: 'Đơn hàng đã được thanh toán trước đó' });
    }

    // 2. Bắt buộc số tiền chuyển thực tế >= tổng tiền đơn hàng
    const expectedAmount = Number(order.totalAmount || 0);
    if (transferAmount < expectedAmount) {
      console.warn(
        `[SEPAY WEBHOOK UNDERPAID]: Đơn #${order.orderNumber} cần ${expectedAmount}đ nhưng chỉ nhận ${transferAmount}đ — KHÔNG duyệt tự động.`
      );
      return res.json({
        success: false,
        message: `Số tiền thanh toán (${transferAmount}đ) nhỏ hơn tổng đơn hàng (${expectedAmount}đ).`,
      });
    }

    await markOrderAsPaid(order, 'SEPAY WEBHOOK');

    return res.json({
      success: true,
      message: `Đã cập nhật đơn hàng #${order.orderNumber} thành công`,
      orderId: order.orderNumber,
    });
  } catch (err) {
    next(err);
  }
};

// Tự động đối soát trực tiếp qua SePay API nếu có cấu hình SEPAY_API_TOKEN (không cần mở Tunnel!)
const verifyViaSepayApi = async (order) => {
  if (!process.env.SEPAY_API_TOKEN) {
    dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true });
  }
  const apiToken = (process.env.SEPAY_API_TOKEN || '').trim();
  if (!apiToken || !order || !order.orderNumber) return false;

  try {
    const response = await fetch('https://my.sepay.vn/userapi/transactions/list?limit=25', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) return false;

    const data = await response.json();
    const transactions = Array.isArray(data?.transactions) ? data.transactions : [];
    const codeRegex = new RegExp(`DH[-_\\s]?0*${order.orderNumber}(?!\\d)`, 'i');

    const matchedTx = transactions.find((tx) => {
      const amountIn = parseFloat(tx.amount_in || tx.transferAmount || 0);
      const txContent = `${tx.transaction_content || ''} ${tx.content || ''} ${tx.code || ''}`;
      return amountIn >= (order.totalAmount || 0) && codeRegex.test(txContent);
    });

    if (matchedTx) {
      await markOrderAsPaid(order, 'SEPAY API POLLING');
      return true;
    }
  } catch (err) {
    console.warn('[SepayAPI] Không thể truy vấn trực tiếp SePay API:', err.message);
  }
  return false;
};

exports.checkPaymentStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    let order = null;

    if (/^\d+$/.test(orderId)) {
      order = await Order.findOne({ orderNumber: Number(orderId) });
    } else if (isValidObjectId(orderId)) {
      order = await Order.findById(orderId);
    }

    if (!order) {
      return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    }

    if (order.paymentStatus !== 'Paid' && (order.status || '').toLowerCase() !== 'cancelled') {
      await verifyViaSepayApi(order);
    }

    const orderDateMs = order.orderDate ? new Date(order.orderDate).getTime() : Date.now();
    const expiresAt = new Date(orderDateMs + EXPIRE_MINUTES * 60 * 1000).toISOString();

    return res.json({
      orderId: order.orderNumber || order._id.toString(),
      isPaid: order.paymentStatus === 'Paid',
      isCancelled: (order.status || '').toLowerCase() === 'cancelled',
      paymentStatus: order.paymentStatus,
      status: order.status,
      expiresAt,
      expireMinutes: EXPIRE_MINUTES,
    });
  } catch (err) {
    next(err);
  }
};
