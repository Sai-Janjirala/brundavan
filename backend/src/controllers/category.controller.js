import * as categoryService from '../services/category.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listPublicCategories = asyncHandler(async (_req, res) => {
  const categories = await categoryService.listPublicCategories();
  return new ApiResponse(200, { categories }, 'Categories fetched successfully.').send(res);
});

export const getPublicCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.getPublicCategoryBySlug(req.params.slug);
  return new ApiResponse(200, { category }, 'Category fetched successfully.').send(res);
});

export const listAdminCategories = asyncHandler(async (_req, res) => {
  const categories = await categoryService.listAdminCategories();
  return new ApiResponse(200, { categories }, 'Categories fetched successfully.').send(res);
});

export const getAdminCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  return new ApiResponse(200, { category }, 'Category fetched successfully.').send(res);
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  return new ApiResponse(201, { category }, 'Category created successfully.').send(res);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  return new ApiResponse(200, { category }, 'Category updated successfully.').send(res);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const result = await categoryService.deleteCategory(req.params.id);
  return new ApiResponse(200, result, 'Category deleted successfully.').send(res);
});

export default {
  listPublicCategories,
  getPublicCategory,
  listAdminCategories,
  getAdminCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
