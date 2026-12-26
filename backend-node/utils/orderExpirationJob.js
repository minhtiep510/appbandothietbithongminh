const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');

const EXPIRE_MINUTES = Math.max(1, Number(process.env.VIETQR_EXPIRE_MINUTES) || 15);
const CHECK_INTERVAL_MS = 60 * 1000; // Quét mỗi 1 phút

const cancelExpiredVietQrOrders = async () => {
  try {
    const cutoff = new Date(Date.now() - EXPIRE_MINUTES * 60 * 1000);
    const candidates = await Order.find({
      paymentMethod: { $in: ['VietQR', 'BankTransfer'] },
      paymentStatus: 'Unpaid',
      status: 'pending',
      orderDate: { $lte: cutoff },
    }).select('_id orderNumber');

    for (const candidate of candidates) {
      // Cập nhật nguyên tử để tránh xung đột nếu SePay Webhook vừa xác nhận Paid đúng tích tắc đó
      const cancelledOrder = await Order.findOneAndUpdate(
        {
          _id: candidate._id,
          status: 'pending',
          paymentStatus: 'Unpaid',
        },
        { $set: { status: 'cancelled' } },
        { new: true }
      );

      if (!cancelledOrder) continue;

      // Hoàn lại tồn kho cho từng biến thể
      for (const item of cancelledOrder.items || []) {
        await Product.updateOne(
          { _id: item.productId, 'variants._id': item.productVariantId },
          { $inc: { 'variants.$.stockQuantity': item.quantity } }
        );
      }

      // Hoàn lại 1 lượt sử dụng Coupon nếu đơn có áp dụng mã
      if (cancelledOrder.couponId) {
        await Coupon.updateOne(
          { _id: cancelledOrder.couponId, timesUsed: { $gt: 0 } },
          { $inc: { timesUsed: -1 } }
        );
      }

      console.log(
        `[AutoCancel] Đã tự động hủy đơn VietQR #DH${cancelledOrder.orderNumber || cancelledOrder._id} do quá ${EXPIRE_MINUTES} phút chưa thanh toán và hoàn lại tồn kho.`
      );
    }
  } catch (err) {
    console.error('[AutoCancel] Lỗi khi quét đơn VietQR quá hạn:', err.message);
  }
};

const startOrderExpirationJob = () => {
  // Chạy lần đầu sau 10 giây kể từ khi server khởi động
  const initialTimer = setTimeout(cancelExpiredVietQrOrders, 10 * 1000);
  if (typeof initialTimer.unref === 'function') initialTimer.unref();

  const interval = setInterval(cancelExpiredVietQrOrders, CHECK_INTERVAL_MS);
  if (typeof interval.unref === 'function') interval.unref();

  console.log(`[AutoCancel] Đã bật tự động hủy đơn VietQR chưa thanh toán sau ${EXPIRE_MINUTES} phút.`);
};

module.exports = {
  EXPIRE_MINUTES,
  cancelExpiredVietQrOrders,
  startOrderExpirationJob,
};
