import { Router } from 'express';
import {
  getCart,
  addToCart,
  mergeGuestCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from '../controllers/cartController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

// All cart endpoints require user authentication
router.use(protect);

router.post('/merge', mergeGuestCart);

router.route('/').get(getCart).post(addToCart).delete(clearCart);

router.route('/:productId').put(updateCartItem).delete(removeCartItem);

export default router;
