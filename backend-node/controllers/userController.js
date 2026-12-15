const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { formatPagedResult, isValidObjectId, syncUserLoyalty } = require('../utils/helpers');

const normalizeRole = (role) => {
  const r = (role || '').trim().toLowerCase();
  if (r === 'admin') return 'Admin';
  if (r === 'staff') return 'Staff';
  return 'User';
};

const enrichUserWithLoyalty = async (userDoc) => {
  const json = userDoc.toJSON();
  const loyalty = await syncUserLoyalty(userDoc._id);
  return {
    ...json,
    totalSpent: loyalty.totalSpent,
    rank: loyalty.rankCode,
    rankCode: loyalty.rankCode,
    rankLabel: loyalty.rankLabel,
    rankBadge: loyalty.rankBadge,
    discountPercent: loyalty.discountPercent,
    qualifiedOrdersCount: loyalty.qualifiedOrdersCount,
  };
};

exports.getUserCount = async (req, res, next) => {
  try {
    const count = await User.countDocuments();
    return res.json({ count });
  } catch (err) {
    next(err);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize, 10) || 10);
    const searchTerm = (req.query.searchTerm || '').trim();

    const filter = {};
    if (searchTerm) {
      const regex = new RegExp(searchTerm, 'i');
      filter.$or = [{ fullName: regex }, { email: regex }, { phoneNumber: regex }];
    }

    const totalCount = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdDate: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    const items = await Promise.all(users.map((u) => enrichUserWithLoyalty(u)));
    return res.json(formatPagedResult(items, totalCount, page, pageSize));
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const enriched = await enrichUserWithLoyalty(user);
    return res.json(enriched);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { fullName, email, phoneNumber, address, role, password } = req.body;
    if (!fullName || !fullName.trim()) return res.status(400).json({ message: 'Họ tên không được trống' });
    if (!email || !email.trim()) return res.status(400).json({ message: 'Email không được trống' });

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) return res.status(400).json({ message: 'Email đã tồn tại trong hệ thống' });

    if (phoneNumber && !/^\d{9,15}$/.test(phoneNumber.trim())) {
      return res.status(400).json({ message: 'Số điện thoại không hợp lệ' });
    }

    const passwordHash = await bcrypt.hash(password || '123456', 10);
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phoneNumber: phoneNumber ? phoneNumber.trim() : '',
      address: address ? address.trim() : '',
      role: normalizeRole(role),
      emailConfirmed: true,
      passwordHash,
    });

    return res.status(201).json(user.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
    const { fullName, email, phoneNumber, address, role } = req.body;

    if (!fullName || !fullName.trim()) return res.status(400).json({ message: 'Họ tên không được trống' });
    if (!email || !email.trim()) return res.status(400).json({ message: 'Email không được trống' });

    if (phoneNumber && !/^\d{9,15}$/.test(phoneNumber.trim())) {
      return res.status(400).json({ message: 'Số điện thoại không hợp lệ' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const normalizedEmail = email.trim().toLowerCase();
    const emailExists = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
    if (emailExists) return res.status(400).json({ message: 'Email đã được sử dụng bởi người dùng khác' });

    user.fullName = fullName.trim();
    user.email = normalizedEmail;
    user.phoneNumber = phoneNumber ? phoneNumber.trim() : '';
    user.address = address ? address.trim() : '';
    if (role) user.role = normalizeRole(role);

    await user.save();
    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};
