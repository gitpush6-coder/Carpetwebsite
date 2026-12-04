import Razorpay from 'razorpay';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

/**
 * Check if Razorpay test mode credentials are provided
 */
export const isRazorpayConfigured = () => {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
  );
};

/**
 * Get configured Razorpay client instance
 */
export const getRazorpayInstance = () => {
  if (!isRazorpayConfigured()) {
    return null;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

/**
 * Verify Razorpay payment signature
 *
 * @param {string} orderId - Razorpay order ID (e.g. order_xxx)
 * @param {string} paymentId - Razorpay payment ID (e.g. pay_xxx)
 * @param {string} signature - Razorpay signature
 * @returns {boolean}
 */
export const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  if (
    !process.env.RAZORPAY_KEY_SECRET?.trim() ||
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string'
  ) {
    return false;
  }
  const text = `${orderId}|${paymentId}`;
  const generatedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(text)
    .digest('hex');

  const expected = Buffer.from(generatedSignature, 'hex');
  const received = Buffer.from(signature, 'hex');
  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(expected, received)
  );
};
