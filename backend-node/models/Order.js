const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productVariantId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productName: { type: String, default: 'Unknown' },
  color: { type: String, default: '' },
  size: { type: String, default: '' },
  sku: { type: String, default: '' },
  productImage: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: Number, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orderDate: { type: Date, default: Date.now },
    totalAmount: { type: Number, required: true, min: 0 },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponCode: { type: String, default: null },
    discountAmount: { type: Number, default: 0 },
    rankDiscountAmount: { type: Number, default: 0 },
    memberRankAtOrder: { type: String, default: 'Bronze' },
    shippingFee: { type: Number, default: 0 },
    status: { type: String, default: 'pending' }, // pending, processing, shipped, delivered, cancelled
    shippingAddress: { type: String, default: '' },
    phone: { type: String, default: '' },
    paymentMethod: { type: String, default: 'COD' }, // COD, VietQR, BankTransfer
    paymentStatus: { type: String, default: 'Unpaid' }, // Unpaid, Paid
    items: [orderItemSchema],
  },
  {
    timestamps: { createdAt: 'createdDate', updatedAt: 'updatedDate' },
  }
);

orderSchema.pre('save', async function (next) {
  if (this.isNew && !this.orderNumber) {
    const lastOrder = await this.constructor.findOne().sort({ orderNumber: -1 }).select('orderNumber').lean();
    this.orderNumber = lastOrder && lastOrder.orderNumber ? lastOrder.orderNumber + 1 : 1;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
