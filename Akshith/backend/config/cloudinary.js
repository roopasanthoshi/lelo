const { v2: cloudinary } = require("cloudinary");

// Configure Cloudinary using credentials from backend/.env
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Upload an in-memory image buffer to Cloudinary using signed server-side upload
const uploadBufferToCloudinary = (buffer, folder = "lelo-items") => {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    return Promise.reject(
      new Error(
        "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env."
      )
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        return resolve(result);
      }
    );

    stream.end(buffer);
  });
};

// Extract Cloudinary public_id only if the URL belongs to this app's Cloudinary cloud
const extractCloudinaryPublicId = (imageUrl) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName || typeof imageUrl !== "string") return null;

  try {
    const parsed = new URL(imageUrl);
    if (parsed.hostname !== "res.cloudinary.com") return null;

    const uploadPrefix = `/${cloudName}/image/upload/`;
    if (!parsed.pathname.startsWith(uploadPrefix)) return null;

    let remainder = parsed.pathname.slice(uploadPrefix.length);
    // Strip optional version segment like "v1734567890/"
    remainder = remainder.replace(/^v\d+\//, "");
    // Strip file extension (e.g. ".jpg", ".png", ".webp")
    const lastDot = remainder.lastIndexOf(".");
    if (lastDot !== -1) {
      remainder = remainder.slice(0, lastDot);
    }

    return remainder || null;
  } catch {
    return null;
  }
};

// Safely delete an uploaded image from Cloudinary (skips external URLs and local paths)
const deleteImageFromCloudinary = async (imageUrl) => {
  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) return false;

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    return true;
  } catch (error) {
    console.error("Cloudinary cleanup warning:", error.message);
    return false;
  }
};

module.exports = {
  cloudinary,
  uploadBufferToCloudinary,
  extractCloudinaryPublicId,
  deleteImageFromCloudinary,
};
