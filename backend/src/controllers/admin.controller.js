import { getDashboardStats } from '../services/analytics.service.js';
import { listInventoryLogs } from '../services/stock.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getDashboardStats(req.query.days);
  return new ApiResponse(200, { stats }, 'Dashboard statistics fetched successfully.').send(res);
});

export const getInventoryLogs = asyncHandler(async (req, res) => {
  const data = await listInventoryLogs(req.query);
  return new ApiResponse(200, data, 'Inventory logs fetched successfully.').send(res);
});

export default { getStats, getInventoryLogs };
