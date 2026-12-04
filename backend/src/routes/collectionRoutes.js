import { Router } from 'express';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';
import {
  createCollection,
  deleteCollection,
  getAdminCollections,
  getPublicCollections,
  updateCollection,
} from '../controllers/collectionController.js';

const router = Router();

router.get('/', getPublicCollections);
router.get('/admin', protect, authorizePermission('catalog:manage'), getAdminCollections);
router.post('/', protect, authorizePermission('catalog:manage'), createCollection);
router.put('/:id', protect, authorizePermission('catalog:manage'), updateCollection);
router.delete('/:id', protect, authorizePermission('catalog:manage'), deleteCollection);

export default router;
