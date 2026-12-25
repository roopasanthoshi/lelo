const multer = require("multer");

// Keep uploaded item images in memory before uploading to Cloudinary
const storage = multer.memoryStorage();

// Allow only common image file types
const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG, WEBP, and GIF image files are allowed."));
  }
};

// Limit uploaded image size to 2 MB
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
});

// Helper wrapper so Multer errors return clean JSON messages
const handleImageUpload = (req, res, next) => {
  const singleUpload = upload.single("image");
  singleUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message: err.message || "Image upload failed.",
      });
    }
    next();
  });
};

module.exports = handleImageUpload;
