const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  imageUrl: { type: String, required: true },
  isMain: { type: Boolean, default: false },
});

const productVariantSchema = new mongoose.Schema({
  sku: { type: String, required: true, trim: true },
  color: { type: String, default: 'Mặc định', trim: true },
  size: { type: String, default: '', trim: true },
  condition: { type: String, default: 'Mới 100%', trim: true },
  price: { type: Number, required: true, min: 0 },
  stockQuantity: { type: Number, required: true, default: 0, min: 0 },
  images: [imageSchema],
});

const technicalSpecificationSchema = new mongoose.Schema({
  specName: { type: String, required: true, trim: true },
  specValue: { type: String, default: '', trim: true },
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    variants: [productVariantSchema],
    specifications: [technicalSpecificationSchema],
  },
  {
    timestamps: { createdAt: 'createdDate', updatedAt: 'updatedDate' },
  }
);

productSchema.set('toJSON', {
  virtuals: true,
  transform: (_, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Product', productSchema);
