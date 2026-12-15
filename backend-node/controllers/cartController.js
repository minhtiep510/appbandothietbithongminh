const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { isValidObjectId } = require('../utils/helpers');

exports.getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      cart = await Cart.create({ userId: req.user.id, items: [] });
    }

    const items = [];
    for (const item of cart.items) {
      const product = await Product.findById(item.productId);
      if (!product) continue;
      const variant = product.variants.id(item.productVariantId);
      if (!variant) continue;

      const mainImg = variant.images?.find((i) => i.isMain) || variant.images?.[0];
      const subTotal = variant.price * item.quantity;

      items.push({
        id: item._id.toString(),
        productVariantId: variant._id.toString(),
        productName: product.name,
        productImage: mainImg ? mainImg.imageUrl : '',
        sku: variant.sku,
        color: variant.color,
        size: variant.size,
        price: variant.price,
        quantity: item.quantity,
        subTotal,
      });
    }

    const totalPrice = items.reduce((sum, i) => sum + i.subTotal, 0);
    return res.json({
      id: cart._id.toString(),
      userId: cart.userId.toString(),
      items,
      totalPrice,
    });
  } catch (err) {
    next(err);
  }
};

exports.addToCart = async (req, res, next) => {
  try {
    const { productVariantId, quantity = 1 } = req.body;
    if (!isValidObjectId(productVariantId)) {
      return res.status(400).json({ message: 'Sản phẩm không tồn tại' });
    }

    const product = await Product.findOne({ 'variants._id': productVariantId });
    if (!product) return res.status(400).json({ message: 'Sản phẩm không tồn tại' });

    const variant = product.variants.id(productVariantId);
    const qty = Number(quantity) || 1;
    if (variant.stockQuantity < qty) {
      return res.status(400).json({ message: 'Số lượng tồn kho không đủ' });
    }

    let cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      cart = new Cart({ userId: req.user.id, items: [] });
    }

    const existing = cart.items.find((i) => i.productVariantId.toString() === productVariantId);
    if (existing) {
      if (existing.quantity + qty > variant.stockQuantity) {
        return res.status(400).json({ message: 'Số lượng vượt quá tồn kho' });
      }
      existing.quantity += qty;
    } else {
      cart.items.push({
        productId: product._id,
        productVariantId: variant._id,
        quantity: qty,
      });
    }

    await cart.save();
    return res.json({ message: 'Thêm vào giỏ hàng thành công' });
  } catch (err) {
    next(err);
  }
};

exports.updateCartItem = async (req, res, next) => {
  try {
    const cartItemId = req.params.id;
    const quantity = Number(req.body.quantity);

    const cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) return res.status(400).json({ message: 'Giỏ hàng trống' });

    const item = cart.items.id(cartItemId);
    if (!item) return res.status(400).json({ message: 'Sản phẩm không có trong giỏ' });

    if (quantity <= 0) {
      cart.items.pull({ _id: cartItemId });
    } else {
      const product = await Product.findById(item.productId);
      const variant = product?.variants.id(item.productVariantId);
      if (variant && variant.stockQuantity < quantity) {
        return res.status(400).json({ message: 'Số lượng vượt quá tồn kho' });
      }
      item.quantity = quantity;
    }

    await cart.save();
    return res.json({ message: 'Cập nhật giỏ hàng thành công' });
  } catch (err) {
    next(err);
  }
};

exports.removeFromCart = async (req, res, next) => {
  try {
    const cartItemId = req.params.id;
    const cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) return res.status(400).json({ message: 'Giỏ hàng trống' });

    const item = cart.items.id(cartItemId);
    if (!item) return res.status(400).json({ message: 'Sản phẩm không có trong giỏ' });

    cart.items.pull({ _id: cartItemId });
    await cart.save();
    return res.json({ message: 'Xóa sản phẩm khỏi giỏ hàng thành công' });
  } catch (err) {
    next(err);
  }
};

exports.clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.id });
    if (cart) {
      cart.items = [];
      await cart.save();
    }
    return res.json({ message: 'Làm trống giỏ hàng thành công' });
  } catch (err) {
    next(err);
  }
};
