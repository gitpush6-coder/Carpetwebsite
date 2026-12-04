import { Router } from 'express';
import { protect, authorizePermission, authorizeSuperAdmin } from '../middleware/authMiddleware.js';
import {
  getDashboardSummary,
  getAllUsers,
  getCustomerOrderHistory,
  getAdminReports,
  updateCustomer,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
} from '../controllers/adminController.js';

const router = Router();

// All admin endpoints require authentication and admin role
router.use(protect);

// GET /api/admin/summary – overview metrics for the admin dashboard
router.get('/summary', authorizePermission('dashboard:read'), getDashboardSummary);
router.get('/reports', authorizePermission('dashboard:read'), getAdminReports);

// GET /api/admin/users – list of all users (password excluded)
router.get('/users', authorizePermission('customers:read'), getAllUsers);
router.put('/users/:id', authorizePermission('customers:manage'), updateCustomer);
router.get('/users/:id/orders', authorizePermission('customers:read'), getCustomerOrderHistory);
router.get('/admin-users', authorizeSuperAdmin, getAdminUsers);
router.post('/admin-users', authorizeSuperAdmin, createAdminUser);
router.put('/admin-users/:id', authorizeSuperAdmin, updateAdminUser);

export default router;
