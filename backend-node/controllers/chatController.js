const jwt = require('jsonwebtoken');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const User = require('../models/User');
const {
  isValidObjectId,
  LOYALTY_TIERS,
  RANK_LEVEL_MAP,
  calculateLoyaltyInfo,
} = require('../utils/helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_VERY_SECURE_SECRET_KEY_FOR_JWT_12345';

const formatVnd = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0))}đ`;

const normalizeVi = (str = '') =>
  String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s.#+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const ORDER_STATUS_VI = {
  pending: 'Chờ xác nhận',
  processing: 'Đang chuẩn bị hàng',
  shipped: 'Đang giao hàng',
  delivered: 'Đã giao thành công',
  cancelled: 'Đã hủy',
};

const extractOptionalUser = async (req) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id || decoded.nameid || decoded.sub;
    if (!userId || !isValidObjectId(userId)) return null;

    const userDoc = await User.findById(userId).lean();
    if (!userDoc) return null;

    const recentOrders = await Order.find({ userId })
      .sort({ orderDate: -1 })
      .limit(5)
      .lean();

    const loyalty = calculateLoyaltyInfo(userDoc.totalSpent || 0);

    return {
      id: userDoc._id.toString(),
      fullName: userDoc.fullName,
      email: userDoc.email,
      rank: loyalty.rankCode,
      rankLabel: loyalty.rankLabel,
      totalSpent: loyalty.totalSpent,
      discountPercent: loyalty.discountPercent,
      remainingToNextRank: loyalty.remainingToNextRank,
      nextRankLabel: loyalty.nextRankLabel,
      recentOrders: recentOrders.map((o) => ({
        id: o._id.toString(),
        orderNumber: o.orderNumber,
        orderDate: o.orderDate,
        totalAmount: o.totalAmount,
        status: (o.status || 'pending').toLowerCase(),
        statusVi: ORDER_STATUS_VI[(o.status || 'pending').toLowerCase()] || o.status,
        paymentMethod: o.paymentMethod || 'COD',
        paymentStatus: o.paymentStatus || 'Unpaid',
        items: (o.items || []).map((it) => `${it.productName}${it.size ? ` ${it.size}` : ''}${it.color ? ` (${it.color})` : ''} x${it.quantity}`),
      })),
    };
  } catch {
    return null;
  }
};

const loadStoreSnapshot = async () => {
  const now = new Date();
  const [categoriesRaw, productsRaw, couponsRaw] = await Promise.all([
    Category.find().lean(),
    Product.find().lean(),
    Coupon.find({
      isActive: true,
      expirationDate: { $gte: now },
    })
      .sort({ discountAmount: -1 })
      .lean(),
  ]);

  const catMap = new Map();
  const categories = categoriesRaw.map((c) => {
    const id = c._id.toString();
    catMap.set(id, c.name);
    return {
      id,
      name: c.name,
      normName: normalizeVi(c.name),
      description: c.description || '',
    };
  });

  const products = productsRaw.map((p) => {
    const id = p._id.toString();
    const categoryId = p.categoryId ? p.categoryId.toString() : '';
    const categoryName = catMap.get(categoryId) || 'Sản phẩm';
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const prices = variants.map((v) => Number(v.price) || 0).filter((val) => val > 0);
    const startingPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    const totalStock = variants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0);

    let thumbnailUrl = '';
    for (const v of variants) {
      const mainImg = (v.images || []).find((img) => img.isMain) || (v.images || [])[0];
      if (mainImg?.imageUrl) {
        thumbnailUrl = mainImg.imageUrl;
        break;
      }
    }

    const colors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
    const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
    const specs = Array.isArray(p.specifications) ? p.specifications : [];

    const variantsSummary = variants.map((v) => ({
      color: v.color || 'Mặc định',
      size: v.size || '',
      price: Number(v.price) || 0,
      stock: Number(v.stockQuantity) || 0,
    }));

    const searchBlob = normalizeVi(
      [
        p.name,
        categoryName,
        p.description,
        colors.join(' '),
        sizes.join(' '),
        specs.map((s) => `${s.specName} ${s.specValue}`).join(' '),
      ].join(' ')
    );

    return {
      id,
      name: p.name,
      normName: normalizeVi(p.name),
      categoryId,
      categoryName,
      normCategory: normalizeVi(categoryName),
      description: p.description || '',
      startingPrice,
      maxPrice,
      totalStock,
      thumbnailUrl,
      colors,
      sizes,
      specs,
      variantsSummary,
      searchBlob,
    };
  });

  const coupons = couponsRaw
    .filter((c) => !c.usageLimit || c.timesUsed < c.usageLimit)
    .map((c) => ({
      id: c._id.toString(),
      code: c.code,
      discountAmount: Number(c.discountAmount) || 0,
      minimumOrderAmount: Number(c.minimumOrderAmount) || 0,
      requiredRank: c.requiredRank || 'All',
      remainingUses: c.usageLimit > 0 ? Math.max(0, c.usageLimit - (c.timesUsed || 0)) : null,
      expirationDate: c.expirationDate,
    }));

  return { categories, products, coupons };
};

const toClientProductCard = (p) => ({
  id: p.id,
  name: p.name,
  categoryId: p.categoryId,
  categoryName: p.categoryName,
  startingPrice: p.startingPrice,
  maxPrice: p.maxPrice,
  totalStock: p.totalStock,
  thumbnailUrl: p.thumbnailUrl,
  colors: p.colors.slice(0, 4),
  sizes: p.sizes.slice(0, 4),
});

const parseJsonLoose = (rawText = '') => {
  const trimmed = String(rawText).trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

const buildSystemPromptForLLM = (snapshot, userCtx) => {
  const catalogLines = snapshot.products
    .map((p) => {
      const variantTxt = p.variantsSummary
        .slice(0, 5)
        .map((v) => `${v.size ? `${v.size} ` : ''}${v.color}: ${formatVnd(v.price)} (kho:${v.stock})`)
        .join('; ');
      const specTxt = p.specs
        .slice(0, 6)
        .map((s) => `${s.specName}: ${s.specValue}`)
        .join(' | ');
      return `- [ID:${p.id}] ${p.name} (${p.categoryName}) | Giá từ: ${formatVnd(p.startingPrice)} | Tổng tồn kho: ${p.totalStock} | Phiên bản: ${variantTxt}${specTxt ? ` | Cấu hình: ${specTxt}` : ''}`;
    })
    .join('\n');

  const couponLines =
    snapshot.coupons.length > 0
      ? snapshot.coupons
          .map(
            (c) =>
              `- Mã ${c.code}: Giảm ${formatVnd(c.discountAmount)} cho đơn từ ${formatVnd(c.minimumOrderAmount)} (Hạng yêu cầu: ${c.requiredRank})`
          )
          .join('\n')
      : '- Hiện chưa có mã giảm giá nào đang mở.';

  const tierLines = LOYALTY_TIERS.map(
    (t) => `- ${t.label} (${t.code}, chi tiêu từ ${formatVnd(t.minSpent)}): ${t.perks}`
  ).join('\n');

  const userSection = userCtx
    ? `THÔNG TIN KHÁCH HÀNG ĐANG CHAT:
- Họ tên: ${userCtx.fullName} | Hạng hiện tại: ${userCtx.rankLabel} (${userCtx.rank}) | Tổng tích lũy: ${formatVnd(userCtx.totalSpent)} (ưu đãi giảm tự động ${userCtx.discountPercent}%)
- Đơn hàng gần đây:
${
  userCtx.recentOrders.length > 0
    ? userCtx.recentOrders
        .map(
          (o) =>
            `  + Đơn #${o.orderNumber}: ${o.statusVi} | Thanh toán: ${o.paymentMethod} (${o.paymentStatus === 'Paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}) | Tổng: ${formatVnd(o.totalAmount)} | SP: ${o.items.join(', ')}`
        )
        .join('\n')
    : '  + Chưa có đơn hàng nào.'
}`
    : 'KHÁCH HÀNG ĐANG CHAT: Khách vãng lai (chưa đăng nhập). Nếu khách hỏi tra cứu đơn hàng cá nhân, hãy hướng dẫn khách đăng nhập để xem.';

  return `Bạn là Trợ lý AI Tư vấn Mua sắm chính thức của Apple Store / MobileStore.
Phong cách: Thân thiện, chuyên nghiệp, súc tích, tư vấn đúng trọng tâm bằng tiếng Việt, sử dụng định dạng **in đậm** và gạch đầu dòng dễ đọc.

QUY TẮC BẮT BUỘC:
1. CHỈ tư vấn sản phẩm, giá bán, tồn kho, cấu hình và mã giảm giá CÓ THẬT trong danh sách dữ liệu cửa hàng bên dưới. Không tự bịa sản phẩm hay giá không có trong kho.
2. Chính sách cửa hàng:
   - Bảo hành chính hãng 12 tháng, hỗ trợ 1 đổi 1 trong 30 ngày đầu nếu có lỗi nhà sản xuất.
   - Giao hàng toàn quốc. Hỗ trợ thanh toán COD (nhận hàng trả tiền) và Chuyển khoản VietQR MB Bank (tích hợp SePay tự động xác nhận thanh toán trong vài giây và gửi hóa đơn điện tử về Email).
   - Có tính năng "So sánh sản phẩm" trực tiếp (tối đa 4 máy cùng lúc).
3. LUÔN trả về kết quả ở định dạng JSON hợp lệ theo schema sau (không kèm text ngoài JSON):
{
  "reply": "Nội dung câu trả lời dành cho khách hàng (hỗ trợ **in đậm** và xuống dòng \\n)",
  "productIds": ["danh sách tối đa 4 ID sản phẩm liên quan nhất từ dữ liệu, hoặc [] nếu không nhắc tới sản phẩm cụ thể"],
  "suggestions": ["3 câu hỏi gợi ý ngắn gọn tiếp theo mà khách có thể muốn hỏi"]
}

DANH MỤC SẢN PHẨM TRONG KHO THỰC TẾ:
${catalogLines}

MÃ GIẢM GIÁ ĐANG HOẠT ĐỘNG:
${couponLines}

CHÍNH SÁCH HẠNG THÀNH VIÊN:
${tierLines}

${userSection}`;
};

const callGeminiLLM = async (systemPrompt, history, message) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const preferredModel = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const modelsToTry = [...new Set([preferredModel, 'gemini-2.0-flash', 'gemini-1.5-flash'])];

  const contents = [
    ...history.slice(-10).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  for (const modelName of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        }),
      });
      clearTimeout(timer);

      if (!resp.ok) continue;
      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = parseJsonLoose(rawText);
      if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
        return {
          reply: parsed.reply.trim(),
          productIds: Array.isArray(parsed.productIds) ? parsed.productIds.map(String) : [],
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3) : [],
          provider: `gemini (${modelName})`,
        };
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
};

const callOpenAICompatibleLLM = async (systemPrompt, history, message) => {
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!groqKey && !openaiKey) return null;

  const isGroq = Boolean(groqKey);
  const apiKey = groqKey || openaiKey;
  const endpoint = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1/chat/completions').trim();
  const model = isGroq
    ? (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim()
    : (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.slice(-10).map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          })),
          { role: 'user', content: message },
        ],
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;

    const data = await resp.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    const parsed = parseJsonLoose(rawText);
    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return {
        reply: parsed.reply.trim(),
        productIds: Array.isArray(parsed.productIds) ? parsed.productIds.map(String) : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3) : [],
        provider: isGroq ? `groq (${model})` : `openai (${model})`,
      };
    }
  } catch {
    clearTimeout(timer);
  }
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// SMART LIVE-DATA STORE AI ENGINE (Local Vietnamese NLU + Live MongoDB RAG)
// Hoạt động ngay lập tức với dữ liệu thật 100% kể cả khi chưa điền API key ngoài
// ─────────────────────────────────────────────────────────────────────────────

const parsePriceAmount = (numStr, unitStr = '') => {
  const val = parseFloat(String(numStr).replace(',', '.'));
  if (!Number.isFinite(val) || val <= 0) return null;
  const u = normalizeVi(unitStr);
  if (u === 'k' || u === 'nghin' || u === 'ngan') return val * 1000;
  // Mặc định trên shop công nghệ: "25tr", "25 triệu", "25 củ" hoặc số < 200 đi kèm ngữ cảnh giá => triệu đồng
  if (u === 'tr' || u === 'trieu' || u === 'cu' || val < 300) return val * 1000000;
  return val;
};

const extractPriceConstraint = (normMsg) => {
  // Khoảng giá: "tu 15 den 25 trieu" / "15 - 25tr"
  const rangeMatch = normMsg.match(
    /(?:tu|khoang)?\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)?\s*(?:den|toi|-)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)/
  );
  if (rangeMatch) {
    const unit1 = rangeMatch[2] || rangeMatch[4];
    const min = parsePriceAmount(rangeMatch[1], unit1);
    const max = parsePriceAmount(rangeMatch[3], rangeMatch[4]);
    if (min && max) {
      return { min: Math.min(min, max), max: Math.max(min, max), label: `từ ${formatVnd(Math.min(min, max))} đến ${formatVnd(Math.max(min, max))}` };
    }
  }

  // Dưới / không quá / tối đa: "duoi 25 trieu", "< 20tr"
  const underMatch = normMsg.match(
    /(?:duoi|nho hon|thap hon|khong qua|toi da|<|<=)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)/
  );
  if (underMatch) {
    const max = parsePriceAmount(underMatch[1], underMatch[2]);
    if (max) return { min: 0, max, label: `dưới ${formatVnd(max)}` };
  }

  // Trên / từ: "tren 25 trieu", "hon 30tr"
  const overMatch = normMsg.match(
    /(?:tren|lon hon|cao hon|hon|>|>=)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)/
  );
  if (overMatch) {
    const min = parsePriceAmount(overMatch[1], overMatch[2]);
    if (min) return { min, max: Infinity, label: `trên ${formatVnd(min)}` };
  }

  // Tầm / khoảng / quanh: "tam 20 trieu", "khoang 15tr"
  const aroundMatch = normMsg.match(
    /(?:tam|khoang|quanh|loanh quanh|co)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|k|nghin|ngan)/
  );
  if (aroundMatch) {
    const target = parsePriceAmount(aroundMatch[1], aroundMatch[2]);
    if (target) {
      const min = Math.round(target * 0.8);
      const max = Math.round(target * 1.2);
      return { min, max, label: `tầm ${formatVnd(target)} (${formatVnd(min)} – ${formatVnd(max)})` };
    }
  }

  return null;
};

const CATEGORY_ALIASES = [
  { keywords: ['iphone', 'dien thoai', 'smartphone', 'dt'], matchCat: ['iphone', 'dien thoai'] },
  { keywords: ['macbook', 'mac', 'laptop', 'may tinh'], matchCat: ['mac', 'macbook'] },
  { keywords: ['ipad', 'may tinh bang', 'tablet'], matchCat: ['ipad'] },
  { keywords: ['watch', 'apple watch', 'dong ho'], matchCat: ['watch', 'dong ho'] },
  { keywords: ['airpods', 'tai nghe', 'headphone', 'earbuds'], matchCat: ['airpods', 'am thanh', 'tai nghe', 'phu kien'] },
  { keywords: ['phu kien', 'sac', 'cap', 'op lung', 'magsafe', 'du phong', 'adapter', 'anker'], matchCat: ['phu kien', 'sac', 'airtag'] },
];

const detectCategoryFilter = (normMsg, categories) => {
  for (const cat of categories) {
    if (cat.normName && normMsg.includes(cat.normName)) {
      return [cat.id];
    }
  }
  for (const alias of CATEGORY_ALIASES) {
    if (alias.keywords.some((kw) => new RegExp(`(^|\\s)${kw}(\\s|$)`).test(normMsg))) {
      const matched = categories
        .filter((c) => alias.matchCat.some((mc) => c.normName.includes(mc)))
        .map((c) => c.id);
      if (matched.length > 0) return matched;
    }
  }
  return null;
};

const STOP_WORDS = new Set([
  'toi', 'minh', 'ban', 'shop', 'cua', 'hang', 'cho', 'hoi', 'tu', 'van', 'muon', 'can', 'tim', 'mua',
  'san', 'pham', 'nao', 'co', 'khong', 'gia', 'bao', 'nhieu', 'tien', 'con', 'mau', 'gi', 'loai',
  'tot', 'nhat', 'ngon', 'dep', 're', 'dat', 'duoi', 'tren', 'tam', 'khoang', 'trieu', 'tr', 'cu',
  'va', 'voi', 'hay', 'hoac', 'so', 'sanh', 'khac', 'nhau', 'the', 'sao', 'chi', 'tiet', 'cau', 'hinh',
  'thong', 'dung', 'luong', 'chinh', 'xac', 'hien', 'tai', 'dang', 'la', 'mot', 'nhung', 'cac', 'nay', 'do',
]);

const scoreProductMatch = (product, normQuery) => {
  if (!normQuery) return 0;
  let score = 0;

  if (normQuery.includes(product.normName)) {
    score += 120 + product.normName.length;
  } else if (product.normName.includes(normQuery) && normQuery.length >= 4) {
    score += 90;
  }

  const tokens = normQuery
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  if (tokens.length === 0) return score;

  let matchedNameTokens = 0;
  for (const tok of tokens) {
    const wordRegex = new RegExp(`(^|\\s)${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);
    if (wordRegex.test(product.normName)) {
      score += 22;
      matchedNameTokens += 1;
    } else if (product.normName.includes(tok) && tok.length >= 3) {
      score += 14;
      matchedNameTokens += 1;
    } else if (wordRegex.test(product.normCategory)) {
      score += 10;
    } else if (product.searchBlob.includes(tok) && tok.length >= 3) {
      score += 6;
    }
  }

  if (matchedNameTokens >= 2) {
    score += matchedNameTokens * 12;
  }
  return score;
};

const summarizeProductBullet = (p, includeSpecs = false) => {
  const priceRange =
    p.maxPrice > p.startingPrice
      ? `${formatVnd(p.startingPrice)} – ${formatVnd(p.maxPrice)}`
      : formatVnd(p.startingPrice);
  const stockTxt = p.totalStock > 0 ? `Còn ${p.totalStock} máy` : 'Tạm hết hàng';
  const colorTxt = p.colors.length > 0 ? ` | Màu: ${p.colors.slice(0, 4).join(', ')}` : '';
  const sizeTxt = p.sizes.length > 0 ? ` | Bản: ${p.sizes.join(', ')}` : '';
  const specTxt =
    includeSpecs && p.specs.length > 0
      ? `\n  • Cấu hình nổi bật: ${p.specs
          .slice(0, 4)
          .map((s) => `${s.specName}: ${s.specValue}`)
          .join(' • ')}`
      : '';
  return `• **${p.name}** — Giá: **${priceRange}** (${stockTxt}${sizeTxt}${colorTxt})${specTxt}`;
};

const runSmartStoreAI = (snapshot, userCtx, history, rawMessage) => {
  const normMsg = normalizeVi(rawMessage);
  const { categories, products, coupons } = snapshot;

  // 0. YÊU CẦU GẶP NHÂN VIÊN TƯ VẤN TRỰC TIẾP
  if (/\b(gap nhan vien|nhan vien tu van|chat voi nhan vien|nguoi that|cskh|tong dai|ho tro truc tiep)\b/.test(normMsg)) {
    return {
      reply:
        '🎧 Bạn có thể bấm ngay nút **"Gặp nhân viên"** ở góc trên khung chat (hoặc nút bên dưới) để kết nối trực tiếp với **Nhân viên CSKH** nhé! Toàn bộ nội dung bạn vừa trao đổi sẽ được gửi kèm để nhân viên hỗ trợ bạn nhanh nhất.',
      products: [],
      suggestions: ['Điện thoại dưới 25 triệu', 'Mã giảm giá hôm nay'],
      suggestHumanHandover: true,
      provider: 'smart-store-ai',
    };
  }

  // Tìm sản phẩm vừa trao đổi gần nhất trong lịch sử để hỗ trợ câu hỏi nối tiếp ("còn màu gì?", "cấu hình sao?")
  let recentContextProducts = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (Array.isArray(h.productIds) && h.productIds.length > 0) {
      recentContextProducts = h.productIds
        .map((id) => products.find((p) => p.id === String(id)))
        .filter(Boolean);
      if (recentContextProducts.length > 0) break;
    }
    const hNorm = normalizeVi(h.content || '');
    const matchedFromHistory = products
      .map((p) => ({ p, s: scoreProductMatch(p, hNorm) }))
      .filter((x) => x.s >= 45)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p);
    if (matchedFromHistory.length > 0) {
      recentContextProducts = matchedFromHistory.slice(0, 2);
      break;
    }
  }

  // 1. TRA CỨU ĐƠN HÀNG CÁ NHÂN
  const orderNumMatch = rawMessage.match(/#(\d+)/) || normMsg.match(/don\s+(?:hang\s+)?so\s+(\d+)/);
  if (
    orderNumMatch ||
    /\b(don hang|kiem tra don|lich su mua|trang thai don|don cua toi|theo doi don)\b/.test(normMsg)
  ) {
    if (!userCtx) {
      return {
        reply:
          'Để bảo mật thông tin, bạn vui lòng **Đăng nhập tài khoản** trước nhé! Sau khi đăng nhập, mình có thể kiểm tra ngay trạng thái đơn hàng, phương thức thanh toán và tiến trình giao hàng giúp bạn.',
        products: [],
        suggestions: ['Mã giảm giá hôm nay', 'Điện thoại dưới 25 triệu', 'Chính sách thanh toán VietQR'],
        provider: 'smart-store-ai',
      };
    }

    if (userCtx.recentOrders.length === 0) {
      return {
        reply: `Chào **${userCtx.fullName}**, hiện tại tài khoản của bạn chưa có đơn hàng nào. Mình gợi ý một số sản phẩm đang bán chạy nhất để bạn tham khảo nhé!`,
        products: products.filter((p) => p.totalStock > 0).slice(0, 3).map(toClientProductCard),
        suggestions: ['Mã giảm giá cho hạng của tôi', 'iPhone nổi bật còn hàng', 'Phụ kiện chính hãng'],
        provider: 'smart-store-ai',
      };
    }

    if (orderNumMatch) {
      const targetNo = Number(orderNumMatch[1]);
      const foundOrder = userCtx.recentOrders.find((o) => Number(o.orderNumber) === targetNo);
      if (foundOrder) {
        return {
          reply: `Thông tin **Đơn hàng #${foundOrder.orderNumber}** của bạn:\n• Trạng thái: **${foundOrder.statusVi}**\n• Thanh toán: **${foundOrder.paymentMethod}** (${foundOrder.paymentStatus === 'Paid' ? 'Đã thanh toán' : 'Chưa thanh toán'})\n• Tổng thanh toán: **${formatVnd(foundOrder.totalAmount)}**\n• Sản phẩm: ${foundOrder.items.join(', ')}`,
          products: [],
          suggestions: ['Xem tất cả đơn gần đây', 'Mã giảm giá hôm nay', 'Chính sách bảo hành'],
          provider: 'smart-store-ai',
        };
      }
    }

    const orderLines = userCtx.recentOrders
      .slice(0, 4)
      .map(
        (o) =>
          `• **Đơn #${o.orderNumber}** — **${o.statusVi}** | ${formatVnd(o.totalAmount)} | ${o.paymentMethod} (${o.paymentStatus === 'Paid' ? 'Đã TT' : 'Chưa TT'})\n  SP: ${o.items.join(', ')}`
      )
      .join('\n');

    return {
      reply: `Chào **${userCtx.fullName}**, đây là các đơn hàng gần nhất của bạn:\n${orderLines}\n\nBạn có thể vào mục **Tài khoản → Đơn mua** để xem hóa đơn chi tiết hoặc hỏi mình về một mã đơn cụ thể (ví dụ: *Đơn #${userCtx.recentOrders[0].orderNumber}*).`,
      products: [],
      suggestions: [
        `Chi tiết đơn #${userCtx.recentOrders[0].orderNumber}`,
        'Mã giảm giá dành cho tôi',
        'Sản phẩm mới nổi bật',
      ],
      provider: 'smart-store-ai',
    };
  }

  // 2. MÃ GIẢM GIÁ / VOUCHER / HẠNG THÀNH VIÊN
  if (
    /\b(ma giam gia|voucher|coupon|khuyen mai|uu dai|giam gia|hang thanh vien|smember|tich diem|len hang)\b/.test(
      normMsg
    )
  ) {
    const userRankLevel = userCtx ? RANK_LEVEL_MAP[userCtx.rank] || 1 : 1;
    let header = userCtx
      ? `Chào **${userCtx.fullName}**! Hạng thành viên hiện tại của bạn là **${userCtx.rankLabel}** (tổng tích lũy **${formatVnd(userCtx.totalSpent)}**${userCtx.discountPercent > 0 ? `, được giảm tự động **${userCtx.discountPercent}%** trên mọi đơn hàng` : ''}).`
      : 'Dưới đây là các **Mã giảm giá (Voucher)** đang áp dụng trực tiếp tại cửa hàng:';

    if (userCtx && userCtx.nextRankLabel && userCtx.remainingToNextRank > 0) {
      header += `\nBạn chỉ cần tích lũy thêm **${formatVnd(userCtx.remainingToNextRank)}** để thăng hạng **${userCtx.nextRankLabel}**!`;
    }

    if (coupons.length === 0) {
      return {
        reply: `${header}\n\nHiện tại chưa có mã voucher nhập tay mới, nhưng ưu đãi chiết khấu tự động theo hạng thành viên vẫn được áp dụng khi thanh toán!`,
        products: [],
        suggestions: ['Sản phẩm dưới 25 triệu', 'Chính sách thanh toán VietQR', 'Tư vấn iPhone đáng mua'],
        provider: 'smart-store-ai',
      };
    }

    const couponLines = coupons
      .slice(0, 6)
      .map((c) => {
        const reqLevel = RANK_LEVEL_MAP[c.requiredRank] || 0;
        const canUse = !userCtx ? c.requiredRank === 'All' || c.requiredRank === 'Bronze' : userRankLevel >= reqLevel;
        const rankNote = c.requiredRank === 'All' ? 'Mọi khách hàng' : `Từ hạng ${c.requiredRank}`;
        const statusBadge = userCtx ? (canUse ? ' ✅ Dùng được ngay' : ` 🔒 Cần hạng ${c.requiredRank}`) : '';
        return `• Mã **${c.code}**: Giảm **${formatVnd(c.discountAmount)}** cho đơn từ ${formatVnd(c.minimumOrderAmount)} (${rankNote})${statusBadge}`;
      })
      .join('\n');

    return {
      reply: `${header}\n\n🎁 **Danh sách Voucher đang hoạt động:**\n${couponLines}\n\nBạn chỉ cần sao chép mã và nhập tại bước **Thanh toán (Checkout)** để được trừ tiền ngay!`,
      products: [],
      suggestions: ['Điện thoại dưới 25 triệu', 'Sản phẩm Apple nổi bật', 'Kiểm tra đơn hàng của tôi'],
      provider: 'smart-store-ai',
    };
  }

  // 3. CHÍNH SÁCH BẢO HÀNH, ĐỔI TRẢ, THANH TOÁN VIETQR / SEPAY, GIAO HÀNG
  if (
    /\b(bao hanh|doi tra|thanh toan|vietqr|sepay|chuyen khoan|cod|giao hang|van chuyen|phi ship|tra gop|chinh sach)\b/.test(
      normMsg
    )
  ) {
    return {
      reply:
        '🛡️ **Chính sách Mua sắm & Hỗ trợ tại Apple Store:**\n' +
        '• **Bảo hành & Đổi trả:** Hàng chính hãng VN/A mới 100%, bảo hành **12 tháng** tại trung tâm ủy quyền; hỗ trợ **1 đổi 1 trong 30 ngày đầu** nếu phát sinh lỗi phần cứng từ nhà sản xuất.\n' +
        '• **Thanh toán linh hoạt:**\n' +
        '  1. **Thanh toán khi nhận hàng (COD):** Kiểm tra nguyên seal trước khi thanh toán.\n' +
        '  2. **Chuyển khoản VietQR tự động (SePay):** Quét mã QR MB Bank đúng số tiền & nội dung đơn hàng, hệ thống tự động xác nhận **Đã thanh toán** chỉ sau vài giây và gửi hóa đơn điện tử về Email của bạn.\n' +
        '• **Giao hàng:** Giao nhanh nội thành 2h và chuyển phát toàn quốc từ 1–3 ngày.',
      products: [],
      suggestions: ['Mã giảm giá hôm nay', 'Tư vấn iPhone bán chạy', 'Kiểm tra đơn hàng của tôi'],
      provider: 'smart-store-ai',
    };
  }

  // 4. SO SÁNH SẢN PHẨM ("so sánh X và Y", "nên mua X hay Y")
  if (/\b(so sanh|khac gi|khac nhau|nen mua .+ hay|chon .+ hay)\b/.test(normMsg)) {
    let parts = normMsg.split(/\b(?:va|voi|hay|vs)\b/).map((s) => s.trim()).filter(Boolean);
    let compared = [];

    if (parts.length >= 2) {
      for (const part of parts) {
        const best = products
          .map((p) => ({ p, s: scoreProductMatch(p, part) }))
          .filter((x) => x.s >= 25 && !compared.some((c) => c.id === x.p.id))
          .sort((a, b) => b.s - a.s)[0];
        if (best) compared.push(best.p);
      }
    }

    if (compared.length < 2) {
      const topMatches = products
        .map((p) => ({ p, s: scoreProductMatch(p, normMsg) }))
        .filter((x) => x.s >= 20)
        .sort((a, b) => b.s - a.s)
        .map((x) => x.p);
      for (const item of topMatches) {
        if (!compared.some((c) => c.id === item.id)) compared.push(item);
        if (compared.length >= 2) break;
      }
    }

    if (compared.length < 2 && recentContextProducts.length >= 2) {
      compared = recentContextProducts.slice(0, 2);
    }

    if (compared.length >= 2) {
      const [p1, p2] = compared;
      const diffPrice = Math.abs(p1.startingPrice - p2.startingPrice);
      const cheaper = p1.startingPrice <= p2.startingPrice ? p1 : p2;

      const detailLines = [p1, p2]
        .map((p) => summarizeProductBullet(p, true))
        .join('\n\n');

      return {
        reply:
          `⚖️ **So sánh nhanh giữa ${p1.name} và ${p2.name}:**\n\n${detailLines}\n\n` +
          `💡 **Nhận xét:** **${cheaper.name}** có mức giá khởi điểm tiết kiệm hơn **${formatVnd(diffPrice)}**. Bạn có thể bấm nút **"So sánh"** ngay trên thẻ sản phẩm bên dưới để mở bảng đối chiếu thông số chi tiết từng dòng nhé!`,
        products: [p1, p2].map(toClientProductCard),
        suggestions: [
          `${p1.name} còn màu gì?`,
          `${p2.name} còn hàng không?`,
          'Mã giảm giá áp dụng được',
        ],
        provider: 'smart-store-ai',
      };
    }
  }

  // 5. LỌC THEO TẦM GIÁ / NGÂN SÁCH / RẺ NHẤT / CAO CẤP NHẤT
  const priceConstraint = extractPriceConstraint(normMsg);
  const catFilterIds = detectCategoryFilter(normMsg, categories);
  const wantsCheapest = /\b(re nhat|gia mem|tiet kiem|gia thap|sinh vien)\b/.test(normMsg);
  const wantsMostExpensive = /\b(dat nhat|cao cap nhat|xin nhat|flagship|vip nhat)\b/.test(normMsg);

  if (priceConstraint || wantsCheapest || wantsMostExpensive) {
    let pool = products.filter((p) => p.startingPrice > 0);
    if (catFilterIds) {
      const catFiltered = pool.filter((p) => catFilterIds.includes(p.categoryId));
      if (catFiltered.length > 0) pool = catFiltered;
    }

    if (priceConstraint) {
      pool = pool.filter(
        (p) => p.startingPrice >= priceConstraint.min && p.startingPrice <= priceConstraint.max
      );
    }

    if (wantsCheapest) {
      pool.sort((a, b) => a.startingPrice - b.startingPrice);
    } else if (wantsMostExpensive) {
      pool.sort((a, b) => b.startingPrice - a.startingPrice);
    } else {
      // Ưu tiên còn hàng và gần trần ngân sách hợp lý
      pool.sort((a, b) => (b.totalStock > 0) - (a.totalStock > 0) || b.startingPrice - a.startingPrice);
    }

    if (pool.length === 0) {
      const fallbackPool = (catFilterIds
        ? products.filter((p) => catFilterIds.includes(p.categoryId))
        : products
      )
        .filter((p) => p.startingPrice > 0)
        .sort((a, b) => a.startingPrice - b.startingPrice)
        .slice(0, 3);

      return {
        reply: `Hiện trong kho chưa có mẫu nào khớp chính xác mức giá **${priceConstraint?.label || 'bạn tìm'}**. Tuy nhiên, bạn có thể tham khảo các mẫu có mức giá gần nhất đang sẵn hàng dưới đây nhé:\n\n${fallbackPool.map((p) => summarizeProductBullet(p, false)).join('\n')}`,
        products: fallbackPool.map(toClientProductCard),
        suggestions: ['Xem mã giảm giá để giảm thêm', 'Sản phẩm dưới 30 triệu', 'Phụ kiện dưới 2 triệu'],
        provider: 'smart-store-ai',
      };
    }

    const topPicks = pool.slice(0, 4);
    const titleLabel = priceConstraint
      ? `trong tầm giá **${priceConstraint.label}**`
      : wantsCheapest
        ? 'có **mức giá tốt nhất**'
        : '**cao cấp nổi bật nhất**';

    return {
      reply: `Dựa trên dữ liệu kho thực tế, mình gợi ý **${topPicks.length} sản phẩm** ${titleLabel} phù hợp nhất cho bạn:\n\n${topPicks.map((p) => summarizeProductBullet(p, false)).join('\n')}`,
      products: topPicks.map(toClientProductCard),
      suggestions:
        topPicks.length >= 2
          ? [
              `So sánh ${topPicks[0].name} và ${topPicks[1].name}`,
              `Cấu hình ${topPicks[0].name}`,
              'Có mã giảm giá nào không?',
            ]
          : [`Chi tiết ${topPicks[0].name}`, 'Mã giảm giá hôm nay', 'Chính sách bảo hành'],
      provider: 'smart-store-ai',
    };
  }

  // 6. TÌM KIẾM SẢN PHẨM CỤ THỂ / CẤU HÌNH / MÀU SẮC / TỒN KHO / CÂU HỎI NỐI TIẾP
  const scoredProducts = products
    .map((p) => ({ p, score: scoreProductMatch(p, normMsg) }))
    .filter((x) => x.score >= 16)
    .sort((a, b) => b.score - a.score);

  const isFollowUpQuestion =
    scoredProducts.length === 0 &&
    recentContextProducts.length > 0 &&
    /\b(mau|dung luong|ban|gb|tb|cau hinh|chip|ram|pin|man hinh|camera|con hang|kho|gia|bao nhieu|chi tiet)\b/.test(
      normMsg
    );

  if (scoredProducts.length > 0 || isFollowUpQuestion) {
    const matchedList = isFollowUpQuestion
      ? recentContextProducts
      : scoredProducts.slice(0, 4).map((x) => x.p);

    const primary = matchedList[0];
    const isSingleDeepMatch =
      isFollowUpQuestion ||
      scoredProducts.length === 1 ||
      (scoredProducts.length > 1 && scoredProducts[0].score >= scoredProducts[1].score + 28);

    if (isSingleDeepMatch && primary) {
      const variantLines =
        primary.variantsSummary.length > 0
          ? primary.variantsSummary
              .slice(0, 6)
              .map(
                (v) =>
                  `  • Bản **${[v.size, v.color].filter(Boolean).join(' - ')}**: **${formatVnd(v.price)}** (${v.stock > 0 ? `Sẵn hàng: ${v.stock}` : 'Tạm hết'})`
              )
              .join('\n')
          : `  • Giá từ: **${formatVnd(primary.startingPrice)}**`;

      const specLines =
        primary.specs.length > 0
          ? `\n\n⚙️ **Thông số kỹ thuật:**\n${primary.specs
              .slice(0, 6)
              .map((s) => `  • ${s.specName}: **${s.specValue}**`)
              .join('\n')}`
          : '';

      return {
        reply:
          `📱 **${primary.name}** (${primary.categoryName})\n` +
          `${primary.description ? `${primary.description}\n\n` : '\n'}` +
          `💰 **Các phiên bản & tồn kho hiện tại:**\n${variantLines}${specLines}`,
        products: [primary, ...matchedList.slice(1, 3)].map(toClientProductCard),
        suggestions: [
          `Sản phẩm cùng phân khúc với ${primary.name}`,
          'Mã giảm giá áp dụng được',
          'Chính sách thanh toán VietQR',
        ],
        provider: 'smart-store-ai',
      };
    }

    return {
      reply: `Mình tìm thấy **${matchedList.length} sản phẩm** phù hợp với yêu cầu của bạn:\n\n${matchedList.map((p) => summarizeProductBullet(p, true)).join('\n\n')}`,
      products: matchedList.map(toClientProductCard),
      suggestions:
        matchedList.length >= 2
          ? [
              `So sánh ${matchedList[0].name} và ${matchedList[1].name}`,
              `Chi tiết ${matchedList[0].name}`,
              'Mã giảm giá hôm nay',
            ]
          : [`Chi tiết ${matchedList[0].name}`, 'Mã giảm giá hôm nay'],
      provider: 'smart-store-ai',
    };
  }

  // 7. HỎI THEO DANH MỤC (ví dụ: "tư vấn MacBook", "có những mẫu iPad nào")
  if (catFilterIds) {
    const catProducts = products
      .filter((p) => catFilterIds.includes(p.categoryId))
      .sort((a, b) => (b.totalStock > 0) - (a.totalStock > 0) || b.startingPrice - a.startingPrice)
      .slice(0, 4);

    if (catProducts.length > 0) {
      const catLabel = catProducts[0].categoryName;
      return {
        reply: `Hiện tại danh mục **${catLabel}** tại cửa hàng đang có các mẫu nổi bật sau:\n\n${catProducts.map((p) => summarizeProductBullet(p, false)).join('\n')}\n\nBạn muốn mình tư vấn sâu hơn về cấu hình hay lọc theo tầm ngân sách cụ thể nào không?`,
        products: catProducts.map(toClientProductCard),
        suggestions:
          catProducts.length >= 2
            ? [
                `So sánh ${catProducts[0].name} và ${catProducts[1].name}`,
                `Chi tiết ${catProducts[0].name}`,
                'Mã giảm giá hôm nay',
              ]
            : [`Chi tiết ${catProducts[0].name}`, 'Mã giảm giá hôm nay'],
        provider: 'smart-store-ai',
      };
    }
  }

  // 8. CHÀO HỎI / GỢI Ý TỔNG QUAN CỬA HÀNG
  const inStockProducts = products.filter((p) => p.totalStock > 0);
  const featured = inStockProducts.slice(0, 3);
  const catNames = categories.map((c) => c.name).join(', ');
  const greetingName = userCtx ? ` **${userCtx.fullName}**` : '';

  return {
    reply:
      `Xin chào${greetingName}! 👋 Mình là **Trợ lý AI Tư vấn Mua sắm** của Apple Store.\n` +
      `Hiện cửa hàng đang sẵn hàng **${inStockProducts.length} dòng sản phẩm** thuộc các danh mục: **${catNames}**.\n\n` +
      `Mình có thể hỗ trợ bạn ngay lập tức:\n` +
      `• **Tìm máy theo ngân sách** (VD: *"Điện thoại dưới 25 triệu"*, *"MacBook tầm 30 triệu"*)\n` +
      `• **Kiểm tra giá, màu sắc, tồn kho & cấu hình chi tiết**\n` +
      `• **So sánh trực tiếp** giữa 2 sản phẩm bất kỳ\n` +
      `• **Săn mã giảm giá** & **Tra cứu trạng thái đơn hàng** của bạn`,
    products: featured.map(toClientProductCard),
    suggestions: [
      'Điện thoại dưới 25 triệu',
      'Mã giảm giá hôm nay',
      userCtx ? 'Kiểm tra đơn hàng của tôi' : 'Chính sách thanh toán VietQR',
    ],
    provider: 'smart-store-ai',
  };
};

exports.askAssistant = async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;

    const [snapshot, userCtx] = await Promise.all([
      loadStoreSnapshot(),
      extractOptionalUser(req),
    ]);

    const systemPrompt = buildSystemPromptForLLM(snapshot, userCtx);

    // Ưu tiên gọi Cloud LLM (Gemini / Groq / OpenAI) nếu đã cấu hình API Key trong .env
    let llmResult = await callGeminiLLM(systemPrompt, history, message);
    if (!llmResult) {
      llmResult = await callOpenAICompatibleLLM(systemPrompt, history, message);
    }

    if (llmResult) {
      const productMap = new Map(snapshot.products.map((p) => [p.id, p]));
      const recommendedProducts = (llmResult.productIds || [])
        .map((id) => productMap.get(String(id)))
        .filter(Boolean)
        .slice(0, 4)
        .map(toClientProductCard);

      return res.json({
        reply: llmResult.reply,
        products: recommendedProducts,
        suggestions:
          llmResult.suggestions && llmResult.suggestions.length > 0
            ? llmResult.suggestions
            : ['Điện thoại dưới 25 triệu', 'Mã giảm giá hôm nay', 'Chính sách bảo hành'],
        provider: llmResult.provider,
      });
    }

    // Fallback thông minh: Engine AI nội bộ chạy trực tiếp trên dữ liệu MongoDB thời gian thực
    const localResult = runSmartStoreAI(snapshot, userCtx, history, message);
    return res.json(localResult);
  } catch (err) {
    next(err);
  }
};
