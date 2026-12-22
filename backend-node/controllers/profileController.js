const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { syncUserLoyalty } = require('../utils/helpers');

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });

    const loyalty = await syncUserLoyalty(user._id);

    return res.json({
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      address: user.address,
      totalSpent: loyalty.totalSpent,
      rank: loyalty.rankLabel,
      rankCode: loyalty.rankCode,
      rankBadge: loyalty.rankBadge,
      discountPercent: loyalty.discountPercent,
      maxRankDiscount: loyalty.maxRankDiscount,
      perks: loyalty.perks,
      nextRankCode: loyalty.nextRankCode,
      nextRankLabel: loyalty.nextRankLabel,
      nextRankTarget: loyalty.nextRankTarget,
      remainingToNextRank: loyalty.remainingToNextRank,
      progressPercent: loyalty.progressPercent,
      qualifiedOrdersCount: loyalty.qualifiedOrdersCount,
      tiers: loyalty.tiers,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { fullName, phoneNumber, address } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });

    if (fullName !== undefined) user.fullName = fullName.trim();
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();
    if (address !== undefined) user.address = address.trim();

    await user.save();
    return res.json({ message: 'Cập nhật hồ sơ thành công.' });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });

    const isMatch = await bcrypt.compare(oldPassword || '', user.passwordHash);
    if (!isMatch || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        message: 'Mật khẩu hiện tại không chính xác hoặc mật khẩu mới không hợp lệ.',
      });
    }

    if (oldPassword === newPassword) {
      return res.status(400).json({
        message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: 'Đổi mật khẩu thành công.' });
  } catch (err) {
    next(err);
  }
};
