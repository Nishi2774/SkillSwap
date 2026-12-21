const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Avatar storage abstraction.
 * - Default (dev): local disk under server/uploads/avatars, served at /uploads.
 * - Production: Cloudinary signed REST upload when CLOUDINARY_CLOUD_NAME,
 *   CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are all set, so photos
 *   survive server restarts/redeploys. No SDK dependency required.
 */
const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'avatars');
const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');

const cloudinaryConfig = (env = process.env) => {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = env;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
};
const isCloudEnabled = (env = process.env) => Boolean(cloudinaryConfig(env));

// Cloudinary signature: sha1 of alphabetically-sorted params + api_secret.
const signParams = (params, apiSecret) => {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');
};

async function saveToCloudinary(file, userId, config, fetchImpl = fetch, folder = 'avatars') {
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `skillswap/${folder}/${userId}-${timestamp}`;
  const signature = signParams({ public_id: publicId, timestamp }, config.apiSecret);
  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || 'avatar');
  form.append('api_key', config.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('public_id', publicId);
  form.append('signature', signature);
  const res = await fetchImpl(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
    method: 'POST', body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || 'Cloud image upload failed. Please try again.');
  }
  return data.secure_url;
}

async function deleteFromCloudinary(url, config, fetchImpl = fetch) {
  // Extract public_id from .../upload/v123/skillswap/avatars/<id>.<ext>
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i);
  if (!match) return;
  const publicId = match[1];
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signParams({ public_id: publicId, timestamp }, config.apiSecret);
  const form = new FormData();
  form.append('public_id', publicId);
  form.append('api_key', config.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  await fetchImpl(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`, {
    method: 'POST', body: form,
  }).catch(() => {});
}

/** Save an uploaded image (multer memory storage) into a folder. Returns its URL. */
async function saveImage(file, ownerId, folder = 'avatars', { env = process.env, fetchImpl = fetch, dir } = {}) {
  const config = cloudinaryConfig(env);
  if (config) return saveToCloudinary(file, ownerId, config, fetchImpl, folder);
  const targetDir = dir || path.join(uploadsRoot, folder);
  await fs.promises.mkdir(targetDir, { recursive: true });
  const filename = `${ownerId}-${Date.now()}${EXT[file.mimetype] || '.jpg'}`;
  await fs.promises.writeFile(path.join(targetDir, filename), file.buffer);
  return `/uploads/${folder}/${filename}`;
}

/** Best-effort delete of a previously stored image (either backend). */
async function deleteImage(url, { env = process.env, fetchImpl = fetch } = {}) {
  if (!url) return;
  if (url.startsWith('/uploads/')) {
    await fs.promises.unlink(path.join(__dirname, '..', '..', url)).catch(() => {});
    return;
  }
  const config = cloudinaryConfig(env);
  if (config && url.includes('res.cloudinary.com')) await deleteFromCloudinary(url, config, fetchImpl);
}

const saveAvatar = (file, userId, opts) => saveImage(file, userId, 'avatars', opts);
const deleteAvatar = (url, opts) => deleteImage(url, opts);

module.exports = { saveAvatar, deleteAvatar, saveImage, deleteImage, isCloudEnabled, cloudinaryConfig, signParams, uploadDir, EXT };
