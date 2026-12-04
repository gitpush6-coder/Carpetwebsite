import { Router } from 'express';
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';

const router = Router();

// Public routes for browsing carpets; Admin-only route for creating products
router
  .route('/')
  .get(getProducts)
  .post(protect, authorizePermission('catalog:manage'), createProduct);

// Public route for viewing product details; Admin-only routes for updates and deletion
router
  .route('/:id')
  .get(getProductById)
  .put(protect, authorizePermission('catalog:manage'), updateProduct)
  .delete(protect, authorizePermission('catalog:manage'), deleteProduct);

export default router;
