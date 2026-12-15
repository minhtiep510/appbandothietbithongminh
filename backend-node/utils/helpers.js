const mongoose = require('mongoose');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const formatPagedResult = (items, totalCount, page, pageSize) => ({
  items,
  totalCount,
  totalPages: Math.ceil(totalCount / pageSize),
  currentPage: page,
  pageSize,
});

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Hệ thống 4 Hạng thành viên thống nhất toàn hệ thống
const LOYALTY_TIERS = [
  {
    code: 'Bronze',
    badge: 'S-BRONZE',
    label: 'Thành viên Đồng',
    minSpent: 0,
    discountPercent: 0,
    maxRankDiscount: 0,
    perks: 'Tích lũy chi tiêu & sử dụng mã giảm giá hạng Đồng',
  },
  {
    code: 'Silver',
    badge: 'S-SILVER',
    label: 'Hạng Bạc',
    minSpent: 5000000,
    discountPercent: 1,
    maxRankDiscount: 300000,
    perks: 'Giảm trực tiếp 1% mọi đơn (tối đa 300K) + Mở khóa Voucher Bạc',
  },
  {
    code: 'Gold',
    badge: 'S-GOLD',
    label: 'Hạng Vàng',
    minSpent: 15000000,
    discountPercent: 2,
    maxRankDiscount: 600000,
    perks: 'Giảm trực tiếp 2% mọi đơn (tối đa 600K) + Mở khóa Voucher Vàng',
  },
  {
    code: 'Diamond',
    badge: 'S-DIAMOND',
    label: 'Hạng Kim Cương',
    minSpent: 30000000,
    discountPercent: 3,
    maxRankDiscount: 1200000,
    perks: 'Giảm VIP 3% mọi đơn (tối đa 1.2 Triệu) + Mở khóa toàn bộ Voucher Kim Cương',
  },
];

const RANK_LEVEL_MAP = {
  All: 0,
  Bronze: 1,
  Silver: 2,
  Gold: 3,
  Diamond: 4,
};

const calculateLoyaltyInfo = (rawSpent = 0) => {
  const totalSpent = Math.max(0, Number(rawSpent) || 0);

  let currentIdx = 0;
  for (let i = LOYALTY_TIERS.length - 1; i >= 0; i--) {
    if (totalSpent >= LOYALTY_TIERS[i].minSpent) {
      currentIdx = i;
      break;
    }
  }

  const currentTier = LOYALTY_TIERS[currentIdx];
  const nextTier = LOYALTY_TIERS[currentIdx + 1] || null;

  let progressPercent = 100;
  let nextRankTarget = currentTier.minSpent || totalSpent;
  let remainingToNextRank = 0;

  if (nextTier) {
    nextRankTarget = nextTier.minSpent;
    remainingToNextRank = Math.max(0, nextTier.minSpent - totalSpent);
    const span = nextTier.minSpent - currentTier.minSpent;
    const gained = totalSpent - currentTier.minSpent;
    progressPercent = span > 0 ? Math.min(100, Math.max(0, Math.round((gained / span) * 100))) : 0;
  }

  return {
    totalSpent,
    rankCode: currentTier.code,
    rankBadge: currentTier.badge,
    rankLabel: currentTier.label,
    rankLevel: RANK_LEVEL_MAP[currentTier.code] || 1,
    discountPercent: currentTier.discountPercent,
    maxRankDiscount: currentTier.maxRankDiscount,
    perks: currentTier.perks,
    nextRankCode: nextTier ? nextTier.code : null,
    nextRankLabel: nextTier ? nextTier.label : null,
    nextRankTarget,
    remainingToNextRank,
    progressPercent,
    tiers: LOYALTY_TIERS,
  };
};

const computeRankDiscount = (subTotal, loyaltyInfo) => {
  if (!loyaltyInfo || !loyaltyInfo.discountPercent || subTotal <= 0) return 0;
  const raw = Math.round((Number(subTotal) * loyaltyInfo.discountPercent) / 100);
  return loyaltyInfo.maxRankDiscount > 0 ? Math.min(raw, loyaltyInfo.maxRankDiscount) : raw;
};

// Giữ tương thích ngược với các chỗ gọi cũ
const getCouponRankFromSpent = (totalSpent) => calculateLoyaltyInfo(totalSpent).rankCode;
const getProfileRankLabel = (totalSpent) => calculateLoyaltyInfo(totalSpent).rankLabel;

/**
 * Tính lại tổng chi tiêu tích lũy hợp lệ (đơn đã giao hoặc đã thanh toán và không bị hủy)
 * đồng thời cập nhật trường totalSpent & rank vào bảng User.
 */
const syncUserLoyalty = async (userId) => {
  if (!userId || !isValidObjectId(userId)) return calculateLoyaltyInfo(0);
  const Order = mongoose.model('Order');
  const User = mongoose.model('User');

  const validOrders = await Order.find({
    userId,
    status: { $not: /^cancelled$/i },
    $or: [{ status: { $regex: /^delivered$/i } }, { paymentStatus: { $regex: /^paid$/i } }],
  }).select('totalAmount');

  const totalSpent = validOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const info = calculateLoyaltyInfo(totalSpent);

  await User.findByIdAndUpdate(userId, {
    totalSpent: info.totalSpent,
    rank: info.rankCode,
  }).catch(() => {});

  return {
    ...info,
    qualifiedOrdersCount: validOrders.length,
  };
};

module.exports = {
  isValidObjectId,
  formatPagedResult,
  generateOtp,
  LOYALTY_TIERS,
  RANK_LEVEL_MAP,
  calculateLoyaltyInfo,
  computeRankDiscount,
  getCouponRankFromSpent,
  getProfileRankLabel,
  syncUserLoyalty,
};
