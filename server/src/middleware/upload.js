const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');
const { EXT } = require('../services/storage');

// Memory storage: the storage service decides local disk vs Cloudinary.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const okExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
    if (!EXT[file.mimetype] || !okExt) {
      return cb(new ApiError(400, 'Image must be a PNG, JPG, JPEG or WebP file'));
    }
    return cb(null, true);
  },
});

// Wraps multer so size/type errors return the standard JSON error shape.
const uploadImage = (field) => (req, res, next) => {
  upload.single(field)(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(400, 'Image must be 2MB or smaller'));
      return next(err.statusCode ? err : new ApiError(400, err.message));
    }
    return next();
  });
};
const uploadAvatar = uploadImage('avatar');
const uploadPortfolioImage = uploadImage('image');
module.exports = { uploadAvatar, uploadImage, uploadPortfolioImage };
