const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const {
  formatPagedResult,
  isValidObjectId,
  syncUserLoyalty,
  computeRankDiscount,
  RANK_LEVEL_MAP,
  LOYALTY_TIERS,
} = require('../utils/helpers');
const { sendOrderConfirmationEmail, sendOrderStatusUpdateEmail } = require('../utils/emailService');

const getTierLabel = (code) => LOYALTY_TIERS.find((t) => t.code === code)?.label || code;

const mapOrderItems = (items = []) =>
  items.map((d) => ({
    productVariantId: d.productVariantId ? d.productVariantId.toString() : '',
    productId: d.productId ? d.productId.toString() : '',
    productName: d.productName || 'Unknown',
    color: d.color || '',
    size: d.size || '',
    quantity: d.quantity,
    price: d.unitPrice,
    productImage: d.productImage || '',
    sku: d.sku || '',
  }));

exports.getAll = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize, 10) || 10);
    const searchTerm = (req.query.searchTerm || '').trim();
    const status = (req.query.status || '').trim();

    const filter = {};
    if (status) {
      filter.status = new RegExp(`^${status}$`, 'i');
    }

    let orders = await Order.find(filter)
      .populate('userId', 'fullName phoneNumber')
      .sort({ orderDate: -1 });

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      orders = orders.filter(
        (o) =>
          o._id.toString().toLowerCase().includes(lower) ||
          String(o.orderNumber || '') === searchTerm ||
          (o.userId?.fullName || '').toLowerCase().includes(lower) ||
          (o.userId?.phoneNumber || '').toLowerCase().includes(lower)
      );
    }

    const totalCount = orders.length;
    const paged = orders.slice((page - 1) * pageSize, page * pageSize);

    const items = paged.map((o) => ({
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      customerName: o.userId?.fullName || 'N/A',
      phone: o.phone || o.userId?.phoneNumber || 'N/A',
      date: o.orderDate,
      totalAmount: o.totalAmount,
      discountAmount: o.discountAmount || 0,
      rankDiscountAmount: o.rankDiscountAmount || 0,
      memberRankAtOrder: o.memberRankAtOrder || 'Bronze',
      couponCode: o.couponCode || null,
      status: (o.status || 'pending').toLowerCase(),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
    }));

    return res.json(formatPagedResult(items, totalCount, page, pageSize));
  } catch (err) {
    next(err);
  }
};

exports.getMyOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize, 10) || 10);

    const filter = { userId: req.user.id };
    const totalCount = await Order.countDocuments(filter);
    const orders = await Order.find(filter)
      .populate('userId', 'fullName phoneNumber')
      .sort({ orderDate: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    const items = orders.map((o) => ({
      id: o._id.toString(),
      orderNumber: o.orderNumber,
      customerName: o.userId?.fullName || 'N/A',
      phone: o.phone || o.userId?.phoneNumber || 'N/A',
      orderDate: o.orderDate,
      totalAmount: o.totalAmount,
      discountAmount: o.discountAmount || 0,
      rankDiscountAmount: o.rankDiscountAmount || 0,
      memberRankAtOrder: o.memberRankAtOrder || 'Bronze',
      couponCode: o.couponCode || null,
      shippingAddress: o.shippingAddress,
      status: (o.status || 'pending').toLowerCase(),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      items: mapOrderItems(o.items),
    }));

    return res.json(formatPagedResult(items, totalCount, page, pageSize));
  } catch (err) {
    next(err);
  }
};

exports.getDetail = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    let order = null;
    if (isValidObjectId(idParam)) {
      order = await Order.findById(idParam).populate('userId', 'fullName phoneNumber');
    } else if (/^\d+$/.test(idParam)) {
      order = await Order.findOne({ orderNumber: Number(idParam) }).populate('userId', 'fullName phoneNumber');
    }

    if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });

    const isStaffOrAdmin = ['admin', 'staff'].includes((req.user.role || '').toLowerCase());
    if (!isStaffOrAdmin && order.userId?._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Bạn không có quyền xem đơn hàng này' });
    }

    return res.json({
      id: order._id.toString(),
      orderNumber: order.orderNumber,
      userId: order.userId?._id.toString(),
      customerName: order.userId?.fullName || 'N/A',
      phone: order.phone || order.userId?.phoneNumber || 'N/A',
      shippingAddress: order.shippingAddress,
      orderDate: order.orderDate,
      totalAmount: order.totalAmount,
      couponId: order.couponId ? order.couponId.toString() : null,
      couponCode: order.couponCode || null,
      discountAmount: order.discountAmount || 0,
      rankDiscountAmount: order.rankDiscountAmount || 0,
      memberRankAtOrder: order.memberRankAtOrder || 'Bronze',
      status: (order.status || 'pending').toLowerCase(),
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      items: mapOrderItems(order.items),
    });
  } catch (err) {
    next(err);
  }
};

const ORDER_STATUS_STEP = {
  pending: 0,
  processing: 1,
  shipped: 2,
  delivered: 3,
};

const ORDER_STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  processing: 'Đang xử lý',
  shipped: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  cancelled: 'Đã hủy',
};

exports.updateStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    const newStatusRaw = typeof req.body === 'string' ? req.body : req.body?.status;
    if (!newStatusRaw) return res.status(400).json({ message: 'Trạng thái không hợp lệ' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });

    const oldStatus = (order.status || 'pending').toLowerCase();
    const newStatus = newStatusRaw.toLowerCase();

    if (newStatus !== oldStatus) {
      if (oldStatus === 'delivered' || oldStatus === 'cancelled') {
        return res.status(400).json({
          message: `Đơn hàng ở trạng thái "${ORDER_STATUS_LABELS[oldStatus]}" không thể thay đổi trạng thái nữa.`,
        });
      }

      if (
        newStatus !== 'cancelled' &&
        ORDER_STATUS_STEP[newStatus] !== undefined &&
        ORDER_STATUS_STEP[oldStatus] !== undefined &&
        ORDER_STATUS_STEP[newStatus] < ORDER_STATUS_STEP[oldStatus]
      ) {
        return res.status(400).json({
          message: `Không thể chuyển lùi trạng thái từ "${ORDER_STATUS_LABELS[oldStatus]}" quay lại "${ORDER_STATUS_LABELS[newStatus]}".`,
        });
      }
    }

    // Hoàn lại tồn kho nếu chuyển sang cancelled
    if (newStatus === 'cancelled' && oldStatus !== 'cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId, 'variants._id': item.productVariantId },
          { $inc: { 'variants.$.stockQuantity': item.quantity } }
        );
      }
    } else if (oldStatus === 'cancelled' && newStatus !== 'cancelled') {
      for (const item of order.items) {
        const product = await Product.findById(item.productId);
        const variant = product?.variants.id(item.productVariantId);
        if (!variant || variant.stockQuantity < item.quantity) {
          return res.status(400).json({ message: 'Không thể khôi phục đơn hàng do tồn kho không đủ.' });
        }
      }
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId, 'variants._id': item.productVariantId },
          { $inc: { 'variants.$.stockQuantity': -item.quantity } }
        );
      }
    }

    order.status = newStatusRaw;
    await order.save();

    if (order.userId) {
      await syncUserLoyalty(order.userId);
    }

    if (newStatus !== oldStatus && order.userId) {
      User.findById(order.userId)
        .select('fullName email')
        .then((customer) => {
          if (customer?.email) {
            return sendOrderStatusUpdateEmail(customer, order);
          }
        })
        .catch((e) => console.error('[OrderEmail] Lỗi gửi mail cập nhật trạng thái:', e.message));
    }

    return res.json(order);
  } catch (err) {
    next(err);
  }
};

exports.updatePaymentStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    const paymentStatus = typeof req.body === 'string' ? req.body : req.body?.paymentStatus;
    if (!paymentStatus) return res.status(400).json({ message: 'Trạng thái thanh toán không hợp lệ' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });

    order.paymentStatus = paymentStatus;
    await order.save();
    if (order.userId) {
      await syncUserLoyalty(order.userId);
    }
    return res.json(order);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });

    if ((order.status || '').toLowerCase() !== 'cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId, 'variants._id': item.productVariantId },
          { $inc: { 'variants.$.stockQuantity': item.quantity } }
        );
      }
    }

    const ownerUserId = order.userId;
    await Order.findByIdAndDelete(order._id);
    if (ownerUserId) {
      await syncUserLoyalty(ownerUserId);
    }
    return res.json('Deleted');
  } catch (err) {
    next(err);
  }
};

exports.checkout = async (req, res, next) => {
  try {
    const { shippingAddress, phone, paymentMethod = 'COD', shippingFee = 0, couponCode, cartItemIds } = req.body;
    const cart = await Cart.findOne({ userId: req.user.id });

    if (!cart || !cart.items || cart.items.length === 0) {
      return res.status(400).json({ message: 'Giỏ hàng trống' });
    }

    // Chỉ lấy những sản phẩm khách hàng đã tích chọn trong giỏ (nếu có truyền cartItemIds)
    let itemsToCheckout = cart.items;
    if (Array.isArray(cartItemIds) && cartItemIds.length > 0) {
      const selectedSet = new Set(cartItemIds.map((id) => String(id)));
      itemsToCheckout = cart.items.filter(
        (item) =>
          selectedSet.has(item._id.toString()) ||
          (item.productVariantId && selectedSet.has(item.productVariantId.toString()))
      );
      if (itemsToCheckout.length === 0) {
        return res.status(400).json({ message: 'Không tìm thấy sản phẩm đã chọn trong giỏ hàng.' });
      }
    }

    // 1. Kiểm tra tồn kho & chuẩn bị chi tiết đơn hàng
    const orderItems = [];
    let subTotal = 0;

    for (const item of itemsToCheckout) {
      const product = await Product.findById(item.productId);
      const variant = product?.variants.id(item.productVariantId);
      if (!product || !variant) {
        return res.status(400).json({ message: 'Một sản phẩm trong giỏ không còn tồn tại.' });
      }
      if (variant.stockQuantity < item.quantity) {
        return res.status(400).json({
          message: `Sản phẩm ${variant.sku} không đủ số lượng (còn ${variant.stockQuantity})`,
        });
      }

      const mainImg = variant.images?.find((i) => i.isMain) || variant.images?.[0];
      orderItems.push({
        productId: product._id,
        productVariantId: variant._id,
        productName: product.name,
        color: variant.color,
        size: variant.size,
        sku: variant.sku,
        productImage: mainImg ? mainImg.imageUrl : '',
        quantity: item.quantity,
        unitPrice: variant.price,
      });
      subTotal += variant.price * item.quantity;
    }

    // 2. Cập nhật số điện thoại user nếu có
    if (phone) {
      await User.findByIdAndUpdate(req.user.id, { phoneNumber: phone });
    }

    // 3. Đồng bộ Hạng thành viên & xử lý chiết khấu VIP + Coupon
    const loyalty = await syncUserLoyalty(req.user.id);
    const rankDiscountAmount = computeRankDiscount(subTotal, loyalty);

    let discountAmount = 0;
    let couponId = null;
    let appliedCouponCode = null;
    let couponDoc = null;

    if (couponCode && couponCode.trim()) {
      couponDoc = await Coupon.findOne({ code: couponCode.trim().toUpperCase() });
      if (!couponDoc || !couponDoc.isActive) {
        return res.status(400).json({ message: 'Mã giảm giá không tồn tại hoặc đã bị khóa.' });
      }
      if (couponDoc.expirationDate < new Date()) {
        return res.status(400).json({ message: 'Mã giảm giá này đã hết hạn sử dụng.' });
      }
      if (couponDoc.usageLimit > 0 && couponDoc.timesUsed >= couponDoc.usageLimit) {
        return res.status(400).json({ message: 'Mã giảm giá đã hết lượt sử dụng.' });
      }
      // Mỗi tài khoản chỉ được dùng mỗi mã giảm giá 1 lần (trừ trường hợp đơn trước đã hủy)
      const alreadyUsedCoupon = await Order.exists({
        userId: req.user.id,
        status: { $ne: 'cancelled' },
        $or: [{ couponId: couponDoc._id }, { couponCode: couponDoc.code }],
      });
      if (alreadyUsedCoupon) {
        return res.status(400).json({
          message: 'Bạn đã sử dụng mã giảm giá này trước đó. Mỗi tài khoản chỉ được dùng 1 lần.',
        });
      }
      if (couponDoc.minimumOrderAmount > 0 && subTotal < couponDoc.minimumOrderAmount) {
        return res.status(400).json({
          message: `Đơn hàng tối thiểu phải từ ${couponDoc.minimumOrderAmount.toLocaleString('vi-VN')} đ để dùng mã này.`,
        });
      }
      if (couponDoc.requiredRank && couponDoc.requiredRank !== 'All') {
        const requiredLevel = RANK_LEVEL_MAP[couponDoc.requiredRank] || 1;
        const currentLevel = RANK_LEVEL_MAP[loyalty.rankCode] || 1;
        if (currentLevel < requiredLevel) {
          return res.status(400).json({
            message: `Mã giảm giá này chỉ dành cho ${getTierLabel(couponDoc.requiredRank)} trở lên (Hạng hiện tại: ${loyalty.rankLabel}).`,
          });
        }
      }

      couponId = couponDoc._id;
      appliedCouponCode = couponDoc.code;
      discountAmount = Math.min(couponDoc.discountAmount, Math.max(0, subTotal - rankDiscountAmount));
    }

    const totalAmount = Math.max(0, subTotal - rankDiscountAmount - discountAmount + Number(shippingFee || 0));

    // 4. Tạo đơn hàng
    const order = await Order.create({
      userId: req.user.id,
      orderDate: new Date(),
      totalAmount,
      couponId,
      couponCode: appliedCouponCode,
      discountAmount,
      rankDiscountAmount,
      memberRankAtOrder: loyalty.rankCode,
      shippingFee: Number(shippingFee || 0),
      status: 'pending',
      shippingAddress: shippingAddress || '',
      phone: phone || '',
      paymentMethod: paymentMethod || 'COD',
      paymentStatus: 'Unpaid',
      items: orderItems,
    });

    // 5. Trừ tồn kho & tăng lượt sử dụng coupon
    for (const item of orderItems) {
      await Product.updateOne(
        { _id: item.productId, 'variants._id': item.productVariantId },
        { $inc: { 'variants.$.stockQuantity': -item.quantity } }
      );
    }
    if (couponDoc) {
      couponDoc.timesUsed += 1;
      await couponDoc.save();
    }

    // 6. Chỉ xóa những sản phẩm đã đặt hàng khỏi giỏ (giữ lại sản phẩm chưa chọn mua)
    const checkedOutIdSet = new Set(itemsToCheckout.map((i) => i._id.toString()));
    cart.items = cart.items.filter((i) => !checkedOutIdSet.has(i._id.toString()));
    await cart.save();

    // 7. Gửi email hóa đơn xác nhận đơn hàng bất đồng bộ (không làm chậm phản hồi Checkout)
    User.findById(req.user.id)
      .select('fullName email phoneNumber')
      .then((customer) => {
        if (customer?.email) {
          return sendOrderConfirmationEmail(customer, order, subTotal);
        }
      })
      .catch((e) => console.error('[OrderEmail] Lỗi gửi mail xác nhận đặt hàng:', e.message));

    return res.json({
      message: 'Đặt hàng thành công',
      orderId: order.orderNumber,
      orderObjectId: order._id.toString(),
      rankDiscountAmount,
      memberRank: loyalty.rankLabel,
      memberRankCode: loyalty.rankCode,
    });
  } catch (err) {
    next(err);
  }
};

exports.cancelOrder = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    let order = null;
    if (isValidObjectId(idParam)) {
      order = await Order.findOne({ _id: idParam, userId: req.user.id });
    } else if (/^\d+$/.test(idParam)) {
      order = await Order.findOne({ orderNumber: Number(idParam), userId: req.user.id });
    }

    if (!order) return res.status(400).json({ message: 'Không tìm thấy đơn hàng.' });
    if ((order.status || '').toLowerCase() !== 'pending') {
      return res.status(400).json({ message: "Chỉ có thể hủy đơn hàng khi đang ở trạng thái 'Đang xử lý'." });
    }

    order.status = 'cancelled';
    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.productId, 'variants._id': item.productVariantId },
        { $inc: { 'variants.$.stockQuantity': item.quantity } }
      );
    }

    // Hoàn lại 1 lượt sử dụng Coupon nếu đơn đã áp mã bị hủy
    if (order.couponId) {
      await Coupon.updateOne(
        { _id: order.couponId, timesUsed: { $gt: 0 } },
        { $inc: { timesUsed: -1 } }
      );
    }

    await order.save();
    if (order.userId) {
      await syncUserLoyalty(order.userId);
    }
    return res.json({ message: 'Hủy đơn hàng thành công' });
  } catch (err) {
    next(err);
  }
};
