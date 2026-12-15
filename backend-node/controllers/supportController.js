const jwt = require('jsonwebtoken');
const SupportConversation = require('../models/SupportConversation');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { isValidObjectId, calculateLoyaltyInfo } = require('../utils/helpers');
const { emitSupportUpdate } = require('../socket/supportSocket');

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_VERY_SECURE_SECRET_KEY_FOR_JWT_12345';

const extractOptionalAuthUser = async (req) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id || decoded.nameid || decoded.sub;
    if (!userId || !isValidObjectId(userId)) return null;
    const userDoc = await User.findById(userId).lean();
    if (!userDoc) return null;
    return userDoc;
  } catch {
    return null;
  }
};

const formatConversationDto = (doc, extraCustomerMeta = null) => {
  if (!doc) return null;
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
  return {
    id: (obj.id || obj._id || '').toString(),
    sessionToken: obj.sessionToken,
    userId: obj.userId ? obj.userId.toString() : null,
    customerName: obj.customerName || 'Khách hàng',
    customerEmail: obj.customerEmail || '',
    customerPhone: obj.customerPhone || '',
    mode: obj.mode || 'waiting_staff',
    assignedStaffId: obj.assignedStaffId ? obj.assignedStaffId.toString() : null,
    assignedStaffName: obj.assignedStaffName || '',
    unreadByStaff: obj.unreadByStaff || 0,
    unreadByCustomer: obj.unreadByCustomer || 0,
    lastMessageText: obj.lastMessageText || '',
    lastMessageAt: obj.lastMessageAt,
    messages: (obj.messages || []).map((m) => ({
      id: (m._id || m.id || Math.random()).toString(),
      senderRole: m.senderRole,
      senderName: m.senderName || '',
      content: m.content,
      createdAt: m.createdAt,
    })),
    ...(extraCustomerMeta ? { customerMeta: extraCustomerMeta } : {}),
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. CUSTOMER ENDPOINTS (Hỗ trợ cả Khách đăng nhập & Khách vãng lai)
// ─────────────────────────────────────────────────────────────────────────────

exports.requestHumanSupport = async (req, res, next) => {
  try {
    const { sessionToken, customerName, recentMessages = [] } = req.body;
    const authUser = await extractOptionalAuthUser(req);

    const effectiveSessionToken = authUser
      ? `user_${authUser._id.toString()}`
      : sessionToken.trim();

    let conv = await SupportConversation.findOne(
      authUser
        ? { $or: [{ userId: authUser._id }, { sessionToken: effectiveSessionToken }] }
        : { sessionToken: effectiveSessionToken }
    ).sort({ lastMessageAt: -1 });

    const resolvedName =
      authUser?.fullName ||
      (customerName && customerName.trim()) ||
      conv?.customerName ||
      `Khách vãng lai #${effectiveSessionToken.slice(-4).toUpperCase()}`;

    if (!conv) {
      const seedMsgs = recentMessages.slice(-6).map((m) => ({
        senderRole: m.role === 'user' || m.role === 'customer' ? 'customer' : 'ai',
        senderName: m.role === 'user' || m.role === 'customer' ? resolvedName : 'Trợ lý AI',
        content: m.content,
        createdAt: new Date(),
      }));

      seedMsgs.push({
        senderRole: 'system',
        senderName: 'Hệ thống',
        content: 'Đã chuyển cuộc trò chuyện sang Nhân viên tư vấn trực tiếp. Nhân viên sẽ phản hồi bạn ngay!',
        createdAt: new Date(),
      });

      conv = await SupportConversation.create({
        sessionToken: effectiveSessionToken,
        userId: authUser ? authUser._id : null,
        customerName: resolvedName,
        customerEmail: authUser?.email || '',
        customerPhone: authUser?.phoneNumber || '',
        mode: 'waiting_staff',
        unreadByStaff: 1,
        unreadByCustomer: 0,
        lastMessageText: 'Yêu cầu gặp nhân viên tư vấn',
        lastMessageAt: new Date(),
        messages: seedMsgs,
      });
    } else {
      if (authUser && !conv.userId) {
        conv.userId = authUser._id;
      }
      conv.sessionToken = effectiveSessionToken;
      conv.customerName = resolvedName;
      if (authUser?.email) conv.customerEmail = authUser.email;
      if (authUser?.phoneNumber) conv.customerPhone = authUser.phoneNumber;

      if (conv.mode === 'resolved') {
        // Nạp thêm vài tin nhắn AI mới nhất nếu khách vừa chat lại với AI trước khi bấm gọi nhân viên
        for (const m of recentMessages.slice(-4)) {
          conv.messages.push({
            senderRole: m.role === 'user' || m.role === 'customer' ? 'customer' : 'ai',
            senderName: m.role === 'user' || m.role === 'customer' ? resolvedName : 'Trợ lý AI',
            content: m.content,
            createdAt: new Date(),
          });
        }
        conv.mode = 'waiting_staff';
        conv.messages.push({
          senderRole: 'system',
          senderName: 'Hệ thống',
          content: 'Khách hàng đã mở lại yêu cầu hỗ trợ trực tiếp từ nhân viên.',
          createdAt: new Date(),
        });
        conv.unreadByStaff = (conv.unreadByStaff || 0) + 1;
        conv.lastMessageText = 'Yêu cầu gặp nhân viên tư vấn';
        conv.lastMessageAt = new Date();
      } else if (conv.mode !== 'staff_active') {
        conv.mode = 'waiting_staff';
      }

      await conv.save();
    }

    const dto = formatConversationDto(conv);
    emitSupportUpdate(dto);
    return res.json({ conversation: dto });
  } catch (err) {
    next(err);
  }
};

exports.getMySession = async (req, res, next) => {
  try {
    const { sessionToken, markRead = 'true' } = req.query;
    const authUser = await extractOptionalAuthUser(req);
    const effectiveSessionToken = authUser
      ? `user_${authUser._id.toString()}`
      : (sessionToken || '').trim();

    const conv = await SupportConversation.findOne(
      authUser
        ? { $or: [{ userId: authUser._id }, { sessionToken: effectiveSessionToken }] }
        : { sessionToken: effectiveSessionToken }
    ).sort({ lastMessageAt: -1 });

    if (!conv) {
      return res.json({ conversation: null });
    }

    if (markRead !== 'false' && conv.unreadByCustomer > 0) {
      conv.unreadByCustomer = 0;
      await conv.save();
    }

    return res.json({ conversation: formatConversationDto(conv) });
  } catch (err) {
    next(err);
  }
};

exports.sendCustomerMessage = async (req, res, next) => {
  try {
    const { sessionToken, message } = req.body;
    const authUser = await extractOptionalAuthUser(req);
    const effectiveSessionToken = authUser
      ? `user_${authUser._id.toString()}`
      : sessionToken.trim();

    let conv = await SupportConversation.findOne(
      authUser
        ? { $or: [{ userId: authUser._id }, { sessionToken: effectiveSessionToken }] }
        : { sessionToken: effectiveSessionToken }
    ).sort({ lastMessageAt: -1 });

    const senderName =
      authUser?.fullName ||
      conv?.customerName ||
      `Khách vãng lai #${effectiveSessionToken.slice(-4).toUpperCase()}`;

    if (!conv) {
      conv = await SupportConversation.create({
        sessionToken: effectiveSessionToken,
        userId: authUser ? authUser._id : null,
        customerName: senderName,
        customerEmail: authUser?.email || '',
        customerPhone: authUser?.phoneNumber || '',
        mode: 'waiting_staff',
        unreadByStaff: 1,
        unreadByCustomer: 0,
        lastMessageText: message.trim(),
        lastMessageAt: new Date(),
        messages: [
          {
            senderRole: 'customer',
            senderName,
            content: message.trim(),
            createdAt: new Date(),
          },
        ],
      });
    } else {
      if (conv.mode === 'resolved') {
        conv.mode = 'waiting_staff';
      }
      conv.customerName = senderName;
      conv.messages.push({
        senderRole: 'customer',
        senderName,
        content: message.trim(),
        createdAt: new Date(),
      });
      conv.unreadByStaff = (conv.unreadByStaff || 0) + 1;
      conv.lastMessageText = message.trim();
      conv.lastMessageAt = new Date();
      await conv.save();
    }

    const dto = formatConversationDto(conv);
    emitSupportUpdate(dto);
    return res.json({ conversation: dto });
  } catch (err) {
    next(err);
  }
};

exports.switchBackToAi = async (req, res, next) => {
  try {
    const { sessionToken } = req.body;
    const authUser = await extractOptionalAuthUser(req);
    const effectiveSessionToken = authUser
      ? `user_${authUser._id.toString()}`
      : sessionToken.trim();

    const conv = await SupportConversation.findOne(
      authUser
        ? { $or: [{ userId: authUser._id }, { sessionToken: effectiveSessionToken }] }
        : { sessionToken: effectiveSessionToken }
    ).sort({ lastMessageAt: -1 });

    if (conv && conv.mode !== 'resolved') {
      conv.mode = 'resolved';
      conv.unreadByStaff = 0;
      conv.messages.push({
        senderRole: 'system',
        senderName: 'Hệ thống',
        content: 'Khách hàng đã chuyển lại sang chế độ Trợ lý AI tự động.',
        createdAt: new Date(),
      });
      conv.lastMessageAt = new Date();
      await conv.save();
      emitSupportUpdate(formatConversationDto(conv));
    }

    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. STAFF & ADMIN ENDPOINTS (StaffOrAdmin Policy)
// ─────────────────────────────────────────────────────────────────────────────

exports.getStaffOverview = async (req, res, next) => {
  try {
    const [
      waitingChats,
      activeChats,
      unreadAgg,
      pendingOrders,
      processingOrders,
      shippedOrders,
      allProducts,
    ] = await Promise.all([
      SupportConversation.countDocuments({ mode: 'waiting_staff' }),
      SupportConversation.countDocuments({ mode: 'staff_active' }),
      SupportConversation.aggregate([
        { $match: { mode: { $in: ['waiting_staff', 'staff_active'] } } },
        { $group: { _id: null, totalUnread: { $sum: '$unreadByStaff' } } },
      ]),
      Order.countDocuments({ status: /^pending$/i }),
      Order.countDocuments({ status: /^processing$/i }),
      Order.countDocuments({ status: /^shipped$/i }),
      Product.find().select('name variants').lean(),
    ]);

    const unreadStaffMessages = unreadAgg[0]?.totalUnread || 0;

    // Trích xuất các biến thể sắp hết hàng (tồn kho <= 5) để nhân viên chủ động nắm bắt kho
    const lowStockVariants = [];
    for (const prod of allProducts) {
      for (const v of prod.variants || []) {
        const stock = Number(v.stockQuantity) || 0;
        if (stock <= 5) {
          lowStockVariants.push({
            productId: prod._id.toString(),
            productName: prod.name,
            sku: v.sku || '',
            variantLabel: [v.size, v.color].filter(Boolean).join(' - ') || 'Mặc định',
            stockQuantity: stock,
          });
        }
      }
    }
    lowStockVariants.sort((a, b) => a.stockQuantity - b.stockQuantity);

    return res.json({
      waitingChats,
      activeChats,
      unreadStaffMessages,
      badgeCount: Math.max(waitingChats, unreadStaffMessages),
      pendingOrders,
      processingOrders,
      shippedOrders,
      lowStockVariants: lowStockVariants.slice(0, 8),
    });
  } catch (err) {
    next(err);
  }
};

exports.listConversations = async (req, res, next) => {
  try {
    const { status = 'all', searchTerm = '' } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.mode = status;
    }
    if (searchTerm && searchTerm.trim()) {
      const rx = new RegExp(searchTerm.trim(), 'i');
      filter.$or = [
        { customerName: rx },
        { customerEmail: rx },
        { customerPhone: rx },
        { lastMessageText: rx },
      ];
    }

    const docs = await SupportConversation.find(filter)
      .select('-messages')
      .sort({ lastMessageAt: -1 })
      .limit(60)
      .lean();

    const modeWeight = { waiting_staff: 0, staff_active: 1, resolved: 2 };
    docs.sort((a, b) => {
      const wa = modeWeight[a.mode] ?? 3;
      const wb = modeWeight[b.mode] ?? 3;
      if (wa !== wb) return wa - wb;
      if ((b.unreadByStaff > 0) !== (a.unreadByStaff > 0)) {
        return (b.unreadByStaff > 0) - (a.unreadByStaff > 0);
      }
      return new Date(b.lastMessageAt) - new Date(a.lastMessageAt);
    });

    const items = docs.map((d) => ({
      id: d._id.toString(),
      sessionToken: d.sessionToken,
      userId: d.userId ? d.userId.toString() : null,
      customerName: d.customerName || 'Khách hàng',
      customerEmail: d.customerEmail || '',
      customerPhone: d.customerPhone || '',
      mode: d.mode,
      assignedStaffName: d.assignedStaffName || '',
      unreadByStaff: d.unreadByStaff || 0,
      lastMessageText: d.lastMessageText || '',
      lastMessageAt: d.lastMessageAt,
    }));

    return res.json({ items });
  } catch (err) {
    next(err);
  }
};

exports.getConversationDetail = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    const conv = await SupportConversation.findById(id);
    if (!conv) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    if (conv.unreadByStaff > 0) {
      conv.unreadByStaff = 0;
      await conv.save();
    }

    let customerMeta = null;
    if (conv.userId && isValidObjectId(conv.userId)) {
      const [uDoc, recentOrders] = await Promise.all([
        User.findById(conv.userId).lean(),
        Order.find({ userId: conv.userId })
          .sort({ orderDate: -1 })
          .limit(3)
          .select('orderNumber totalAmount status paymentStatus orderDate')
          .lean(),
      ]);
      if (uDoc) {
        const loyalty = calculateLoyaltyInfo(uDoc.totalSpent || 0);
        customerMeta = {
          rankLabel: loyalty.rankLabel,
          totalSpent: loyalty.totalSpent,
          recentOrders: recentOrders.map((o) => ({
            id: o._id.toString(),
            orderNumber: o.orderNumber,
            totalAmount: o.totalAmount,
            status: o.status,
            paymentStatus: o.paymentStatus,
            orderDate: o.orderDate,
          })),
        };
      }
    }

    return res.json({ conversation: formatConversationDto(conv, customerMeta) });
  } catch (err) {
    next(err);
  }
};

exports.staffReply = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    const conv = await SupportConversation.findById(id);
    if (!conv) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    const staffName = req.user?.fullName || 'Nhân viên CSKH';
    conv.mode = 'staff_active';
    conv.assignedStaffId = isValidObjectId(req.user?.id) ? req.user.id : null;
    conv.assignedStaffName = staffName;
    conv.unreadByStaff = 0;
    conv.unreadByCustomer = (conv.unreadByCustomer || 0) + 1;
    conv.lastMessageText = `${staffName}: ${message.trim()}`;
    conv.lastMessageAt = new Date();

    conv.messages.push({
      senderRole: 'staff',
      senderName: staffName,
      content: message.trim(),
      createdAt: new Date(),
    });

    await conv.save();
    const dto = formatConversationDto(conv);
    emitSupportUpdate(dto);
    return res.json({ conversation: dto });
  } catch (err) {
    next(err);
  }
};

exports.resolveConversation = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    const conv = await SupportConversation.findById(id);
    if (!conv) {
      return res.status(404).json({ message: 'Không tìm thấy cuộc hội thoại.' });
    }

    const staffName = req.user?.fullName || 'Nhân viên CSKH';
    conv.mode = 'resolved';
    conv.unreadByStaff = 0;
    conv.unreadByCustomer = (conv.unreadByCustomer || 0) + 1;
    conv.lastMessageText = 'Phiên hỗ trợ đã hoàn tất';
    conv.lastMessageAt = new Date();
    conv.messages.push({
      senderRole: 'system',
      senderName: 'Hệ thống',
      content: `${staffName} đã hoàn tất phiên hỗ trợ. Bạn có thể tiếp tục hỏi Trợ lý AI hoặc nhắn tin lại bất cứ lúc nào!`,
      createdAt: new Date(),
    });

    await conv.save();
    const dto = formatConversationDto(conv);
    emitSupportUpdate(dto);
    return res.json({ conversation: dto });
  } catch (err) {
    next(err);
  }
};
