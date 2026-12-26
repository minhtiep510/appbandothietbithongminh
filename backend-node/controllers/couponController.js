const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const { isValidObjectId, syncUserLoyalty, RANK_LEVEL_MAP, LOYALTY_TIERS } = require('../utils/helpers');

const getTierLabel = (code) => LOYALTY_TIERS.find((t) => t.code === code)?.label || code;

exports.listCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdDate: -1 });
    return res.json(coupons.map((c) => c.toJSON()));
  } catch (err) {
    next(err);
  }
};

exports.getCouponById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Coupon không tồn tại' });
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon không tồn tại' });
    return res.json(coupon.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.createCoupon = async (req, res, next) => {
  try {
    const { code, discountAmount, minimumOrderAmount, requiredRank, usageLimit, expirationDate, isActive } = req.body;
    if (!code || !code.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập mã coupon' });
    }

    const normalizedCode = code.trim().toUpperCase();
    const exists = await Coupon.findOne({ code: normalizedCode });
    if (exists) {
      return res.status(400).json({ message: 'Mã coupon đã tồn tại' });
    }

    await Coupon.create({
      code: normalizedCode,
      discountAmount: Number(discountAmount) || 0,
      minimumOrderAmount: Number(minimumOrderAmount) || 0,
      requiredRank: requiredRank || 'All',
      usageLimit: Number(usageLimit) || 0,
      timesUsed: 0,
      expirationDate: new Date(expirationDate),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return res.json({ message: 'Tạo coupon thành công' });
  } catch (err) {
    next(err);
  }
};

exports.updateCoupon = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Coupon không tồn tại' });
    const { code, discountAmount, minimumOrderAmount, requiredRank, usageLimit, expirationDate, isActive } = req.body;

    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon không tồn tại' });

    if (code) coupon.code = code.trim().toUpperCase();
    if (discountAmount !== undefined) coupon.discountAmount = Number(discountAmount);
    if (minimumOrderAmount !== undefined) coupon.minimumOrderAmount = Number(minimumOrderAmount);
    if (requiredRank !== undefined) coupon.requiredRank = requiredRank || 'All';
    if (usageLimit !== undefined) coupon.usageLimit = Number(usageLimit);
    if (expirationDate !== undefined) coupon.expirationDate = new Date(expirationDate);
    if (isActive !== undefined) coupon.isActive = Boolean(isActive);

    await coupon.save();
    return res.json({ message: 'Cập nhật coupon thành công' });
  } catch (err) {
    next(err);
  }
};

exports.deleteCoupon = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Coupon không tồn tại' });
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon không tồn tại' });
    return res.json({ message: 'Xóa coupon thành công' });
  } catch (err) {
    next(err);
  }
};

exports.applyCoupon = async (req, res, next) => {
  try {
    const { code, orderAmount = 0 } = req.body;
    if (!code || !code.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập mã giảm giá' });
    }

    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
    if (!coupon) return res.status(400).json({ message: 'Mã giảm giá không tồn tại' });
    if (!coupon.isActive) return res.status(400).json({ message: 'Mã giảm giá này hiện đang bị tạm khóa' });
    if (coupon.expirationDate < new Date()) {
      return res.status(400).json({ message: 'Mã giảm giá đã hết hạn sử dụng' });
    }
    if (coupon.usageLimit > 0 && coupon.timesUsed >= coupon.usageLimit) {
      return res.status(400).json({ message: 'Mã giảm giá đã hết lượt sử dụng' });
    }

    // Mỗi tài khoản chỉ được sử dụng mỗi mã giảm giá 1 lần (không tính đơn đã hủy)
    const alreadyUsed = await Order.exists({
      userId: req.user.id,
      status: { $ne: 'cancelled' },
      $or: [{ couponId: coupon._id }, { couponCode: coupon.code }],
    });
    if (alreadyUsed) {
      return res.status(400).json({
        message: 'Bạn đã sử dụng mã giảm giá đã sử dụng.',
      });
    }
    if (coupon.minimumOrderAmount > 0 && Number(orderAmount) < coupon.minimumOrderAmount) {
      return res.status(400).json({
        message: `Đơn hàng tối thiểu phải từ ${coupon.minimumOrderAmount.toLocaleString('vi-VN')} đ để dùng mã này`,
      });
    }

    if (coupon.requiredRank && coupon.requiredRank !== 'All') {
      const loyalty = await syncUserLoyalty(req.user.id);
      const requiredLevel = RANK_LEVEL_MAP[coupon.requiredRank] || 1;
      const currentLevel = RANK_LEVEL_MAP[loyalty.rankCode] || 1;

      if (currentLevel < requiredLevel) {
        return res.status(400).json({
          message: `Mã này chỉ dành cho khách ${getTierLabel(coupon.requiredRank)} trở lên (Hạng hiện tại của bạn: ${loyalty.rankLabel})`,
        });
      }
    }

    return res.json({
      success: true,
      message: `Áp dụng mã ${coupon.code} thành công!`,
      discountAmount: coupon.discountAmount,
      code: coupon.code,
    });
  } catch (err) {
    next(err);
  }
};
