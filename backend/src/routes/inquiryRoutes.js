import { Router } from 'express';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';
import {
  createInquiry,
  deleteInquiry,
  getInquiries,
  updateInquiry,
} from '../controllers/inquiryController.js';

const router = Router();

router.post('/', createInquiry);
router.use(protect, authorizePermission('enquiries:manage'));
router.get('/', getInquiries);
router.patch('/:id', updateInquiry);
router.delete('/:id', deleteInquiry);

export default router;
