import { Router } from 'express';
import { listImages, uploadImage, deleteImage, getImage } from '../controllers/uploadController.js';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';
import { handleImageUpload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', protect, authorizePermission('catalog:manage'), listImages);
router.get('/:fileId', getImage);

// POST /api/upload - Admin only image upload
router.post('/', protect, authorizePermission('catalog:manage'), handleImageUpload, uploadImage);

// DELETE /api/upload - Admin only image deletion
router.delete('/', protect, authorizePermission('catalog:manage'), deleteImage);

export default router;
