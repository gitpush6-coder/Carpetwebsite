import { Router } from 'express';
import {
  getCategories,
  getCategoryByIdOrSlug,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';

const router = Router();

// Public: Get all categories; Admin: Create category
router
  .route('/')
  .get(getCategories)
  .post(protect, authorizePermission('catalog:manage'), createCategory);

// Public: Get category by ID or slug (e.g. /api/categories/:id or /api/categories/persian-heritage)
router.route('/:identifier').get(getCategoryByIdOrSlug);

// Admin: Update and Delete category by ID
router
  .route('/:id')
  .put(protect, authorizePermission('catalog:manage'), updateCategory)
  .delete(protect, authorizePermission('catalog:manage'), deleteCategory);

export default router;
