import * as productService from '../services/product.service.js';
import * as stockService from '../services/stock.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listPublicProducts = asyncHandler(async (req, res) => {
  const data = await productService.listPublicProducts(req.query);
  return new ApiResponse(200, data, 'Products fetched successfully.').send(res);
});

export const getPublicProduct = asyncHandler(async (req, res) => {
  const data = await productService.getPublicProductBySlug(req.params.slug);
  return new ApiResponse(200, data, 'Product fetched successfully.').send(res);
});

export const listAdminProducts = asyncHandler(async (req, res) => {
  const data = await productService.listAdminProducts(req.query);
  return new ApiResponse(200, data, 'Products fetched successfully.').send(res);
});

export const getAdminProduct = asyncHandler(async (req, res) => {
  const product = await productService.getAdminProduct(req.params.id);
  return new ApiResponse(200, { product }, 'Product fetched successfully.').send(res);
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body, req.user?._id || null);
  return new ApiResponse(201, { product }, 'Product created successfully.').send(res);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  return new ApiResponse(200, { product }, 'Product updated successfully.').send(res);
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const result = await productService.deleteProduct(req.params.id);
  return new ApiResponse(200, result, 'Product deleted successfully.').send(res);
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { product, log } = await stockService.adjustProductStock(
    req.params.id,
    req.body,
    req.user?._id || null,
  );
  return new ApiResponse(
    200,
    { product: productService.serializeProduct(product), log: log.toJSON() },
    'Stock updated successfully.',
  ).send(res);
});

export default {
  listPublicProducts,
  getPublicProduct,
  listAdminProducts,
  getAdminProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
};
