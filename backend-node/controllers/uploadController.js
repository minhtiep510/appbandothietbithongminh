const buildFullImageUrl = (req, filename) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/images/${filename}`;
};

exports.uploadImage = (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Không tìm thấy file ảnh tải lên.' });
  }
  const imageUrl = buildFullImageUrl(req, req.file.filename);
  return res.json({ url: imageUrl });
};

exports.uploadMultipleImages = (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: 'Không tìm thấy file ảnh tải lên.' });
  }
  const urls = req.files.map((file) => buildFullImageUrl(req, file.filename));
  return res.json({ urls });
};
