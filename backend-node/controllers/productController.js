const Product = require('../models/Product');
const Category = require('../models/Category');
const { formatPagedResult, isValidObjectId } = require('../utils/helpers');

exports.getTotalStock = async (req, res, next) => {
  try {
    const result = await Product.aggregate([
      { $unwind: '$variants' },
      { $group: { _id: null, totalStock: { $sum: '$variants.stockQuantity' } } },
    ]);
    const totalStock = result.length > 0 ? result[0].totalStock : 0;
    return res.json({ totalStock });
  } catch (err) {
    next(err);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize, 10) || 10);
    const { categoryId, searchTerm } = req.query;

    const filter = {};
    if (categoryId && isValidObjectId(categoryId)) {
      filter.categoryId = categoryId;
    }
    if (searchTerm && searchTerm.trim()) {
      filter.name = new RegExp(searchTerm.trim(), 'i');
    }

    const totalCount = await Product.countDocuments(filter);
    const products = await Product.find(filter)
      .populate('categoryId', 'name')
      .sort({ createdDate: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    const items = products.map((p) => {
      const variantsList = p.variants || [];
      const sortedPrices = variantsList.map((v) => v.price).sort((a, b) => a - b);
      const startingPrice = sortedPrices.length > 0 ? sortedPrices[0] : 0;
      const totalStock = variantsList.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0);

      let thumbnailUrl = null;
      for (const v of variantsList) {
        const mainImg = (v.images || []).find((i) => i.isMain);
        if (mainImg) {
          thumbnailUrl = mainImg.imageUrl;
          break;
        }
      }
      if (!thumbnailUrl && variantsList[0]?.images?.[0]) {
        thumbnailUrl = variantsList[0].images[0].imageUrl;
      }

      return {
        id: p._id.toString(),
        name: p.name,
        categoryId: p.categoryId ? p.categoryId._id.toString() : null,
        categoryName: p.categoryId ? p.categoryId.name : '',
        startingPrice,
        variantsCount: variantsList.length,
        totalStock,
        thumbnailUrl,
      };
    });

    return res.json(formatPagedResult(items, totalCount, page, pageSize));
  } catch (err) {
    next(err);
  }
};

exports.getDetail = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Sản phẩm không tồn tại' });
    const product = await Product.findById(req.params.id).populate('categoryId', 'name');
    if (!product) return res.status(404).json({ message: 'Sản phẩm không tồn tại' });

    return res.json({
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      categoryId: product.categoryId ? product.categoryId._id.toString() : null,
      categoryName: product.categoryId ? product.categoryId.name : null,
      variants: (product.variants || []).map((v) => ({
        id: v._id.toString(),
        sku: v.sku,
        price: v.price,
        stockQuantity: v.stockQuantity,
        color: v.color,
        size: v.size,
        condition: v.condition,
        images: (v.images || []).map((i) => ({
          id: i._id.toString(),
          imageUrl: i.imageUrl,
          isMain: i.isMain,
        })),
      })),
      specifications: (product.specifications || []).map((s) => ({
        id: s._id.toString(),
        key: s.specName,
        value: s.specValue,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, description, categoryId, variants, specifications } = req.body;
    if (!variants || !Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ message: 'Sản phẩm phải có ít nhất 1 biến thể.' });
    }
    if (!isValidObjectId(categoryId)) {
      return res.status(400).json({ message: 'Danh mục không tồn tại.' });
    }
    const category = await Category.findById(categoryId);
    if (!category) return res.status(400).json({ message: 'Danh mục không tồn tại.' });

    const mappedVariants = variants.map((v) => {
      let isFirst = true;
      const imgs = (v.images || [])
        .filter((img) => img && img.imageUrl)
        .map((img) => {
          const item = { imageUrl: img.imageUrl, isMain: Boolean(img.isMain || isFirst) };
          isFirst = false;
          return item;
        });

      return {
        sku: v.sku && v.sku.trim() ? v.sku.trim() : `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        color: v.color || 'Mặc định',
        size: v.size || '',
        condition: v.condition && v.condition.trim() ? v.condition.trim() : 'Mới 100%',
        price: Number(v.price) || 0,
        stockQuantity: Number(v.stockQuantity) || 0,
        images: imgs,
      };
    });

    const mappedSpecs = (specifications || [])
      .filter((s) => s && (s.specName || s.key))
      .map((s) => ({
        specName: (s.specName || s.key).trim(),
        specValue: (s.specValue || s.value || '').trim(),
      }));

    const product = await Product.create({
      name: name.trim(),
      description: (description || '').trim(),
      categoryId,
      variants: mappedVariants,
      specifications: mappedSpecs,
    });

    return res.json({
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      categoryId: product.categoryId.toString(),
      variantsCount: product.variants.length,
      message: 'Đã thêm sản phẩm và các biến thể thành công',
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Sản phẩm không tồn tại' });
    const { name, description, categoryId, specifications } = req.body;

    if (!isValidObjectId(categoryId)) return res.status(400).json({ message: 'Danh mục không hợp lệ' });
    const category = await Category.findById(categoryId);
    if (!category) return res.status(400).json({ message: 'Danh mục không tồn tại' });

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Sản phẩm không tồn tại' });

    product.name = name.trim();
    product.description = (description || '').trim();
    product.categoryId = categoryId;

    if (Array.isArray(specifications)) {
      product.specifications = specifications
        .filter((s) => s && (s.specName || s.key))
        .map((s) => ({
          specName: (s.specName || s.key).trim(),
          specValue: (s.specValue || s.value || '').trim(),
        }));
    }

    await product.save();
    return res.json({
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      categoryId: product.categoryId.toString(),
      message: 'Cập nhật sản phẩm thành công',
    });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Sản phẩm không tồn tại.' });
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Sản phẩm không tồn tại.' });
    return res.json('Đã xóa sản phẩm thành công');
  } catch (err) {
    next(err);
  }
};

exports.createVariant = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!isValidObjectId(productId)) return res.status(400).json({ message: 'Sản phẩm không tồn tại' });

    const product = await Product.findById(productId);
    if (!product) return res.status(400).json({ message: 'Sản phẩm không tồn tại' });

    const v = req.body;
    let isFirst = true;
    const imgs = (v.images || [])
      .filter((img) => img && img.imageUrl)
      .map((img) => {
        const item = { imageUrl: img.imageUrl, isMain: Boolean(img.isMain || isFirst) };
        isFirst = false;
        return item;
      });

    product.variants.push({
      sku: v.sku && v.sku.trim() ? v.sku.trim() : `SKU-${Date.now()}`,
      color: v.color || 'Mặc định',
      size: v.size || '',
      condition: v.condition || 'Mới 100%',
      price: Number(v.price) || 0,
      stockQuantity: Number(v.stockQuantity) || 0,
      images: imgs,
    });

    await product.save();
    return res.json({ message: 'Thêm biến thể thành công' });
  } catch (err) {
    next(err);
  }
};

exports.updateVariant = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(404).json({ message: 'Biến thể không tồn tại' });

    const product = await Product.findOne({ 'variants._id': id });
    if (!product) return res.status(404).json({ message: 'Biến thể không tồn tại' });

    const variant = product.variants.id(id);
    const v = req.body;

    if (v.sku !== undefined) variant.sku = v.sku;
    if (v.color !== undefined) variant.color = v.color;
    if (v.size !== undefined) variant.size = v.size;
    if (v.condition !== undefined) variant.condition = v.condition;
    if (v.price !== undefined) variant.price = Number(v.price);
    if (v.stockQuantity !== undefined) variant.stockQuantity = Number(v.stockQuantity);
    if (Array.isArray(v.images)) {
      let isFirst = true;
      variant.images = v.images
        .filter((img) => img && img.imageUrl)
        .map((img) => {
          const item = { imageUrl: img.imageUrl, isMain: Boolean(img.isMain || isFirst) };
          isFirst = false;
          return item;
        });
    }

    await product.save();
    return res.json({ message: 'Cập nhật biến thể thành công' });
  } catch (err) {
    next(err);
  }
};

exports.deleteVariant = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(404).json({ message: 'Biến thể không tồn tại' });

    const product = await Product.findOne({ 'variants._id': id });
    if (!product) return res.status(404).json({ message: 'Biến thể không tồn tại' });

    product.variants.pull({ _id: id });
    await product.save();
    return res.json('Xóa biến thể thành công');
  } catch (err) {
    next(err);
  }
};

// Nhóm các tên thông số tương đồng để đối chiếu cùng 1 hàng khi so sánh nhiều hãng khác nhau
const SPEC_CANONICAL_GROUPS = [
  { label: 'Màn hình', aliases: ['màn hình', 'màn hình chính', 'tấm nền'] },
  { label: 'Vi xử lý (Chip)', aliases: ['chip xử lý', 'vi xử lý', 'chip', 'cpu', 'chip âm thanh'] },
  { label: 'Card đồ họa (GPU)', aliases: ['gpu', 'card đồ họa'] },
  { label: 'RAM', aliases: ['ram', 'bộ nhớ ram'] },
  { label: 'Camera', aliases: ['camera', 'camera sau'] },
  { label: 'Pin & Sạc', aliases: ['pin & sạc', 'pin', 'thời lượng pin', 'dung lượng', 'công suất sạc'] },
  { label: 'Kết nối & Cổng sạc', aliases: ['kết nối', 'cổng kết nối', 'cổng sạc'] },
  { label: 'Kháng nước & Bụi', aliases: ['kháng nước', 'chống nước', 'kháng nước / bụi', 'kháng bụi & nước'] },
  { label: 'Thiết kế & Trọng lượng', aliases: ['trọng lượng', 'độ mỏng', 'chất liệu vỏ'] },
];

const normalizeSpecLabel = (rawName = '') => {
  const clean = rawName.trim();
  const lower = clean.toLowerCase();
  for (const grp of SPEC_CANONICAL_GROUPS) {
    if (grp.aliases.includes(lower)) return grp.label;
  }
  return clean;
};

exports.compareProducts = async (req, res, next) => {
  try {
    const rawIds = req.query.ids;
    const idList = Array.isArray(rawIds)
      ? rawIds.map((s) => String(s).trim()).filter(Boolean)
      : String(rawIds || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const uniqueIds = [...new Set(idList)].filter(isValidObjectId).slice(0, 4);
    if (uniqueIds.length === 0) {
      return res.status(400).json({ message: 'Không tìm thấy mã sản phẩm hợp lệ để so sánh.' });
    }

    const docs = await Product.find({ _id: { $in: uniqueIds } }).populate('categoryId', 'name');
    const docMap = new Map(docs.map((d) => [d._id.toString(), d]));

    // Giữ đúng thứ tự sản phẩm người dùng đã chọn
    const orderedDocs = uniqueIds.map((id) => docMap.get(id)).filter(Boolean);

    const products = orderedDocs.map((product) => {
      const variants = (product.variants || []).map((v) => ({
        id: v._id.toString(),
        sku: v.sku,
        price: v.price,
        stockQuantity: v.stockQuantity,
        color: v.color,
        size: v.size,
        condition: v.condition,
        images: (v.images || []).map((i) => ({
          id: i._id.toString(),
          imageUrl: i.imageUrl,
          isMain: i.isMain,
        })),
      }));

      const prices = variants.map((v) => v.price).sort((a, b) => a - b);
      const startingPrice = prices.length > 0 ? prices[0] : 0;
      const maxPrice = prices.length > 0 ? prices[prices.length - 1] : 0;
      const totalStock = variants.reduce((sum, v) => sum + (v.stockQuantity || 0), 0);

      let thumbnailUrl = null;
      for (const v of variants) {
        const mainImg = (v.images || []).find((i) => i.isMain);
        if (mainImg) {
          thumbnailUrl = mainImg.imageUrl;
          break;
        }
      }
      if (!thumbnailUrl && variants[0]?.images?.[0]) {
        thumbnailUrl = variants[0].images[0].imageUrl;
      }

      const colors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
      const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
      const conditions = [...new Set(variants.map((v) => v.condition).filter(Boolean))];

      const specifications = (product.specifications || []).map((s) => ({
        id: s._id.toString(),
        key: s.specName,
        canonicalKey: normalizeSpecLabel(s.specName),
        value: s.specValue,
      }));

      return {
        id: product._id.toString(),
        name: product.name,
        description: product.description,
        categoryId: product.categoryId ? product.categoryId._id.toString() : null,
        categoryName: product.categoryId ? product.categoryId.name : 'Khác',
        startingPrice,
        maxPrice,
        totalStock,
        inStock: totalStock > 0,
        thumbnailUrl,
        colors,
        sizes,
        conditions,
        variants,
        specifications,
      };
    });

    const specKeySet = new Set();
    for (const grp of SPEC_CANONICAL_GROUPS) {
      if (products.some((p) => p.specifications.some((s) => s.canonicalKey === grp.label))) {
        specKeySet.add(grp.label);
      }
    }
    for (const p of products) {
      for (const s of p.specifications) {
        specKeySet.add(s.canonicalKey);
      }
    }

    const specRows = Array.from(specKeySet).map((specLabel) => {
      const values = products.map((p) => {
        const matched = p.specifications.filter((s) => s.canonicalKey === specLabel);
        if (matched.length === 0) return '—';
        return matched.map((m) => m.value).filter(Boolean).join(' • ') || '—';
      });
      const distinctNonEmpty = new Set(values.map((v) => v.trim().toLowerCase()));
      return {
        label: specLabel,
        values,
        isDifferent: products.length > 1 && distinctNonEmpty.size > 1,
      };
    });

    const positivePrices = products.filter((p) => p.startingPrice > 0).map((p) => p.startingPrice);
    const lowestPrice = positivePrices.length > 0 ? Math.min(...positivePrices) : null;

    return res.json({
      count: products.length,
      lowestPrice,
      products,
      specRows,
    });
  } catch (err) {
    next(err);
  }
};
