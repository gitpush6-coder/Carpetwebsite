import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import orderRoutes from './orderRoutes.js';
import uploadRoutes from './uploadRoutes.js';
import cartRoutes from './cartRoutes.js';
import inquiryRoutes from './inquiryRoutes.js';
import collectionRoutes from './collectionRoutes.js';
import storefrontRoutes from './storefrontRoutes.js';

const router = Router();

/**
 * @route   GET /api/health
 * @desc    Get real server and database status
 * @access  Public
 */
router.get('/health', (req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const dbStateCode = mongoose.connection.readyState;
  const dbStatus = dbStates[dbStateCode] || 'unknown';

  res.status(200).json({
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      readyState: dbStateCode,
      name: mongoose.connection.name || null,
    },
    environment: process.env.NODE_ENV || 'development',
  });
});

// Modular sub-routes
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/orders', orderRoutes);
router.use('/admin', (await import('./adminRoutes.js')).default);
router.use('/upload', uploadRoutes);
router.use('/cart', cartRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/collections', collectionRoutes);
router.use('/storefront', storefrontRoutes);

export default router;
