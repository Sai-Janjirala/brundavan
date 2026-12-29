import crypto from 'node:crypto';

import { getCloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const ALLOWED_FOLDERS = new Set(['products', 'categories']);

function mockImageUrl(folder) {
  const token = crypto.randomBytes(4).toString('hex');
  const label = folder === 'categories' ? 'Brundavan Collection' : 'Brundavan Saree';
  return `https://placehold.co/900x1200/f3e8dc/5b2c1d?text=${encodeURIComponent(label)}&v=${token}`;
}

export async function uploadImageToStorage({ buffer, folder = 'products' }) {
  const safeFolder = String(folder || 'products').trim().toLowerCase();
  if (!ALLOWED_FOLDERS.has(safeFolder)) {
    throw ApiError.badRequest("Upload folder must be either 'products' or 'categories'.");
  }
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.badRequest('Image file is required.');
  }

  if (config.imageStorage === 'mock' || !isCloudinaryConfigured()) {
    return {
      url: mockImageUrl(safeFolder),
      publicId: `mock/${safeFolder}/${crypto.randomBytes(6).toString('hex')}`,
      provider: 'mock',
    };
  }

  const cloudinary = getCloudinary();
  const uploadFolder = `${config.cloudinary.folder}/${safeFolder}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: uploadFolder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error || !result) {
          console.error(
            '[storage] Cloudinary upload failed:',
            error?.message || error?.http_code || 'unknown error',
          );
          return reject(ApiError.badGateway('Image upload failed. Please try again.'));
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
          width: result.width,
          height: result.height,
        });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  if (typeof publicId !== 'string' || !publicId.trim()) return false;
  if (publicId.startsWith('mock/') || config.imageStorage === 'mock') return false;
  if (!isCloudinaryConfigured()) return false;

  try {
    const cloudinary = getCloudinary();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true,
    });
    return true;
  } catch (error) {
    console.warn('[storage] Cloudinary delete failed:', publicId, error?.message || error);
    return false;
  }
}
