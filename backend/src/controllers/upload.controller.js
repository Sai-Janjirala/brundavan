import { uploadImageToStorage } from '../services/storage.service.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('Please choose an image file to upload.');
  }

  const folder = String(req.body?.folder || req.query?.folder || 'products').trim().toLowerCase();
  const image = await uploadImageToStorage({ buffer: req.file.buffer, folder });

  return new ApiResponse(201, { image }, 'Image uploaded successfully.').send(res);
});

export default { uploadImage };
