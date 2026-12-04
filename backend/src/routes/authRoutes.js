import { Router } from 'express';
import { register, login, getProfile, updateProfile, changePassword } from '../controllers/authController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);

// Example test endpoint for role authorization testing
router.get('/admin-only', protect, authorize('admin'), (req, res) => {
  res.json({ success: true, message: 'Welcome Admin' });
});

export default router;
