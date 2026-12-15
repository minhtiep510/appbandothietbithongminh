const Banner = require('../models/Banner');
const { isValidObjectId } = require('../utils/helpers');

exports.getAll = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.isActive !== undefined && req.query.isActive !== '') {
      filter.isActive = req.query.isActive === 'true';
    }

    const banners = await Banner.find(filter).sort({ displayOrder: 1, createdDate: -1 });
    return res.json(banners.map((b) => b.toJSON()));
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Banner không tồn tại' });
    const banner = await Banner.findById(req.params.id);
    if (!banner) return res.status(404).json({ message: 'Banner không tồn tại' });
    return res.json(banner.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { title, imageUrl, linkUrl, isActive, displayOrder } = req.body;
    const banner = await Banner.create({
      title,
      imageUrl,
      linkUrl: linkUrl || '',
      isActive: isActive !== undefined ? isActive : true,
      displayOrder: Number(displayOrder) || 0,
    });
    return res.json(banner.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Banner không tồn tại' });
    const { title, imageUrl, linkUrl, isActive, displayOrder } = req.body;
    const banner = await Banner.findByIdAndUpdate(
      req.params.id,
      {
        title,
        imageUrl,
        linkUrl: linkUrl || '',
        isActive,
        displayOrder: Number(displayOrder) || 0,
      },
      { new: true }
    );
    if (!banner) return res.status(404).json({ message: 'Banner không tồn tại' });
    return res.json(banner.toJSON());
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Banner không tồn tại' });
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) return res.status(404).json({ message: 'Banner không tồn tại' });
    return res.json('Deleted successfully');
  } catch (err) {
    next(err);
  }
};
