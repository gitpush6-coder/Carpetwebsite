import { Router } from 'express';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';
import {
  getAdminHomepageContent,
  getHomepageContent,
  getStorefrontPageContent,
  updateHomepageContent,
  updateStorefrontPageContent,
} from '../controllers/storefrontController.js';

const router = Router();

router.get('/homepage', getHomepageContent);
router.get('/homepage/admin', protect, authorizePermission('content:manage'), getAdminHomepageContent);
router.put('/homepage', protect, authorizePermission('content:manage'), updateHomepageContent);
router.get('/:key/admin', protect, authorizePermission('content:manage'), getStorefrontPageContent);
router.put('/:key', protect, authorizePermission('content:manage'), updateStorefrontPageContent);
router.get('/:key', getStorefrontPageContent);

export default router;
