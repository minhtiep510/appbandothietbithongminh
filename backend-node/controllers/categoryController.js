const Category = require('../models/Category');
const { formatPagedResult, isValidObjectId } = require('../utils/helpers');

exports.getAll = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize, 10) || 10);
    const searchTerm = (req.query.searchTerm || '').trim();

    const filter = {};
    if (searchTerm) {
      filter.name = new RegExp(searchTerm, 'i');
    }

    const totalCount = await Category.countDocuments(filter);
    const categories = await Category.find(filter)
      .sort({ createdDate: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    return res.json(formatPagedResult(categories.map((c) => c.toJSON()), totalCount, page, pageSize));
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    return res.json(category.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: 'Tên danh mục không được trống' });

    const category = await Category.create({
      name: name.trim(),
      description: (description || '').trim(),
    });
    return res.json(category.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    const { name, description } = req.body;

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name: name?.trim(), description: (description || '').trim() },
      { new: true }
    );
    if (!category) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    return res.json(category.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: 'Danh mục không tồn tại' });
    return res.json('Deleted successfully');
  } catch (err) {
    next(err);
  }
};
