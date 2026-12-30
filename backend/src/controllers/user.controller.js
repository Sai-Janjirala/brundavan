import * as userService from '../services/user.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await userService.listAddresses(req.user._id);
  return new ApiResponse(200, { addresses }, 'Addresses fetched successfully.').send(res);
});

export const addAddress = asyncHandler(async (req, res) => {
  const { address, addresses } = await userService.addAddress(req.user._id, req.body);
  return new ApiResponse(201, { address, addresses }, 'Address added successfully.').send(res);
});

export const updateAddress = asyncHandler(async (req, res) => {
  const { address, addresses } = await userService.updateAddress(
    req.user._id,
    req.params.addressId,
    req.body,
  );
  return new ApiResponse(200, { address, addresses }, 'Address updated successfully.').send(res);
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const addresses = await userService.deleteAddress(req.user._id, req.params.addressId);
  return new ApiResponse(200, { addresses }, 'Address removed successfully.').send(res);
});

export const adminListUsers = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.query);
  return new ApiResponse(200, data, 'Users fetched successfully.').send(res);
});

export const adminUpdateUserRole = asyncHandler(async (req, res) => {
  const user = await userService.updateUserRole(
    req.params.id,
    req.body.role,
    req.user._id,
  );
  return new ApiResponse(200, { user }, 'User role updated successfully.').send(res);
});

export default {
  listAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  adminListUsers,
  adminUpdateUserRole,
};
