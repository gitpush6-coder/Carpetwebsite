import { Router } from 'express';
import {
  createOrder,
  getOrderById,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  cancelMyOrder,
  getCheckoutSummary,
  getPaymentOptions,
  verifyPayment,
} from '../controllers/orderController.js';
import { protect, authorizePermission } from '../middleware/authMiddleware.js';

const router = Router();

// All order endpoints require authentication
router.use(protect);

// Checkout summary preview
router.get('/checkout-summary', getCheckoutSummary);
router.get('/payment-options', getPaymentOptions);

// User order history
router.get('/myorders', getMyOrders);

// Order creation & admin list
router.route('/').post(createOrder).get(authorizePermission('orders:manage'), getAllOrders);

// Razorpay signature verification
router.route('/:id/verify-payment').post(verifyPayment);

// Cancel customer order (if Pending)
router.route('/:id/cancel').put(cancelMyOrder);

// Admin status update
router.route('/:id/status').put(authorizePermission('orders:manage'), updateOrderStatus);

// Single order details
router.route('/:id').get(getOrderById);

export default router;
