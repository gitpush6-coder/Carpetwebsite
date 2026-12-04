// Load environment variables
import dotenv from 'dotenv';
dotenv.config();

// Ensure DB connection before any model usage
import { connectDB } from './src/config/db.js';
await connectDB();
import User from './src/models/User.js';
import Category from './src/models/Category.js';
import Product from './src/models/Product.js';
import Cart from './src/models/Cart.js';
import Order from './src/models/Order.js';
import { generateToken } from './src/utils/generateToken.js';
import { verifyRazorpaySignature, isRazorpayConfigured } from './src/config/razorpay.js';
import crypto from 'crypto';

setTimeout(async () => {
  const results = [];
  const log = (testNum, name, passed, details = '') => {
    results.push({ testNum, name, passed, details });
    console.log(`[TEST ${testNum}] ${name}: ${passed ? 'PASSED' : 'FAILED'} ${details ? '(' + details + ')' : ''}`);
  };

  const testSuffix = Date.now();
  let user = null;
  let userToken = null;
  let testCat = null;
  let testProd = null;
  let createdOrderId = null;

  try {
    // 1. Setup user
    user = await User.create({
      name: 'Order Verification Tester',
      email: `verify.tester.${testSuffix}@example.com`,
      password: 'OrderPassword123!',
      role: 'customer',
    });
    userToken = generateToken(user._id.toString(), 'customer');

    // 2. Setup product
    testCat = await Category.create({
      name: `Order Category ${testSuffix}`,
      slug: `order-category-${testSuffix}`,
    });

    testProd = await Product.create({
      name: `Nain Ivory Silk Carpet ${testSuffix}`,
      category: testCat._id,
      categorySlug: testCat.slug,
      price: 3200,
      stock: 5,
      image: 'https://images.unsplash.com/photo-1600121848594-d8644e57abab',
      description: 'Masterpiece carpet for testing order flow',
    });

    // Valid shipping payload
    const validShipping = {
      fullName: 'Lord Julian Sterling',
      phone: '+1 555 123 4567',
      street: '14 Kensington Palace Gardens',
      city: 'London',
      state: 'Greater London',
      postalCode: 'W8 4PX',
      country: 'United Kingdom',
    };

    // --- TEST 1: Checkout without authentication (401) ---
    const t1Res = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shippingAddress: validShipping, paymentMethod: 'COD' }),
    });
    const t1Json = await t1Res.json();
    const t1Passed = t1Res.status === 401 && t1Json.success === false;
    log(1, 'Checkout without authentication (401)', t1Passed, `HTTP ${t1Res.status} Unauthorized`);

    // --- TEST 2: Checkout with empty cart (400) ---
    const t2Res = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ shippingAddress: validShipping, paymentMethod: 'COD' }),
    });
    const t2Json = await t2Res.json();
    const t2Passed = t2Res.status === 400 && t2Json.success === false;
    log(2, 'Checkout with empty cart (400)', t2Passed, `HTTP ${t2Res.status} ${t2Json.message}`);

    // --- TEST 3: Invalid shipping address (missing phone or street) (400) ---
    // Add item to cart first
    await fetch('http://localhost:5000/api/cart', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ productId: testProd._id, quantity: 2 }),
    });

    const invalidShipping = { ...validShipping, phone: '' };
    const t3Res = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ shippingAddress: invalidShipping, paymentMethod: 'COD' }),
    });
    const t3Json = await t3Res.json();
    const t3Passed = t3Res.status === 400 && t3Json.success === false;
    log(3, 'Invalid shipping address rejected (400)', t3Passed, `HTTP ${t3Res.status} ${t3Json.message}`);

    // --- TEST 4: COD order creation (201) ---
    const t4Res = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ shippingAddress: validShipping, paymentMethod: 'COD' }),
    });
    const t4Json = await t4Res.json();
    const t4Passed =
      t4Res.status === 201 &&
      t4Json.success === true &&
      Boolean(t4Json.data?.order?._id);
    if (t4Passed) {
      createdOrderId = t4Json.data.order._id;
    }
    log(4, 'COD order creation', t4Passed, `HTTP ${t4Res.status} Created Order #${createdOrderId}`);

    // --- TEST 5: COD order remains unpaid (isPaid: false) ---
    const orderDoc = await Order.findById(createdOrderId);
    const t5Passed =
      orderDoc !== null &&
      orderDoc.isPaid === false &&
      orderDoc.paymentMethod === 'Cash on Delivery' &&
      orderDoc.status === 'Pending';
    log(5, 'COD order remains unpaid and pending', t5Passed, `isPaid: ${orderDoc?.isPaid}, Status: ${orderDoc?.status}`);

    // --- TEST 6: Cart clears after successful COD order ---
    const cartAfterOrder = await Cart.findOne({ user: user._id });
    const t6Passed =
      cartAfterOrder !== null &&
      Array.isArray(cartAfterOrder.items) &&
      cartAfterOrder.items.length === 0;
    log(6, 'Cart clears after successful COD order', t6Passed, `Cart items count: ${cartAfterOrder?.items?.length}`);

    // --- TEST 7: Inventory / stock deducted correctly ---
    const updatedProd = await Product.findById(testProd._id);
    // Initial stock was 5; 2 units ordered -> should be 3
    const t7Passed = updatedProd.stock === 3;
    log(7, 'Stock deducted for ordered items', t7Passed, `Stock reduced from 5 to ${updatedProd?.stock}`);

    // --- TEST 8: Server-side total calculation verification ---
    // 2 units * $3200 = $6400
    const t8Passed =
      orderDoc.itemsPrice === 6400 &&
      orderDoc.shippingPrice === 0 &&
      orderDoc.totalPrice === 6400;
    log(8, 'Verify server-side total calculations', t8Passed, `itemsPrice: $${orderDoc?.itemsPrice}, total: $${orderDoc?.totalPrice}`);

    // --- TEST 9: Reject checkout when stock is insufficient ---
    // Add 2 items back into cart
    await fetch('http://localhost:5000/api/cart', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ productId: testProd._id, quantity: 2 }),
    });
    // Manually reduce stock to 1 to simulate stock exhaustion
    await Product.findByIdAndUpdate(testProd._id, { stock: 1 });

    const stockDepletedRes = await fetch('http://localhost:5000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ shippingAddress: validShipping, paymentMethod: 'COD' }),
    });
    const stockDepletedJson = await stockDepletedRes.json();
    const t9Passed = stockDepletedRes.status === 400 && stockDepletedJson.success === false;
    log(9, 'Reject order on insufficient stock', t9Passed, `HTTP ${stockDepletedRes.status} ${stockDepletedJson.message}`);

    // --- TEST 10: Razorpay configuration check ---
    const rpConfigured = isRazorpayConfigured();
    if (!rpConfigured) {
      log(10, 'Razorpay configuration status', true, 'Detected: Unconfigured in .env (Graceful 503 handling)');

      // Test graceful 503 response
      const rpRes = await fetch('http://localhost:5000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({ shippingAddress: validShipping, paymentMethod: 'Razorpay' }),
      });
      const rpJson = await rpRes.json();
      const t10bPassed = rpRes.status === 503 && rpJson.success === false;
      log(10.1, 'Graceful 503 on unconfigured Razorpay gateway', t10bPassed, `HTTP ${rpRes.status} Clean notification`);
    } else {
      log(10, 'Razorpay configuration status', true, 'Configured in backend/.env');
    }

    // --- TEST 11: Cryptographic signature verification logic ---
    const testSecret = 'sample_test_secret_for_signature_check';
    process.env.RAZORPAY_KEY_SECRET = testSecret;

    const testOrderId = 'order_test_123456';
    const testPaymentId = 'pay_test_789012';
    const validSignature = crypto
      .createHmac('sha256', testSecret)
      .update(`${testOrderId}|${testPaymentId}`)
      .digest('hex');

    const signatureValidCheck = verifyRazorpaySignature(testOrderId, testPaymentId, validSignature);
    const signatureInvalidCheck = !verifyRazorpaySignature(testOrderId, testPaymentId, 'invalid_signature_string');
    const t11Passed = signatureValidCheck && signatureInvalidCheck;
    log(11, 'Cryptographic signature verification logic', t11Passed, 'Valid matches, forged signature rejected');

    // Clean up temporary test secret
    delete process.env.RAZORPAY_KEY_SECRET;

    // --- TEST 12: Regression check across Products, Categories, Cart, Auth & Health ---
    const health = await (await fetch('http://localhost:5000/api/health')).json();
    const prods = await (await fetch('http://localhost:5000/api/products')).json();
    const cats = await (await fetch('http://localhost:5000/api/categories')).json();
    const prof = await (await fetch('http://localhost:5000/api/auth/profile', {
      headers: { Authorization: `Bearer ${userToken}` },
    })).json();

    const t12Passed =
      health.status === 'ok' &&
      health.database?.status === 'connected' &&
      prods.success === true &&
      cats.success === true &&
      prof.success === true;
    log(12, 'Regression check across all existing APIs', t12Passed, 'Health, Products, Categories, Auth intact');

    // Clean up test records
    await Order.deleteMany({ user: user._id });
    await Cart.deleteMany({ user: user._id });
    await Product.deleteOne({ _id: testProd._id });
    await Category.deleteOne({ _id: testCat._id });
    await User.deleteOne({ _id: user._id });

    console.log('\n--- ALL STEP 11 CHECKOUT & PAYMENT TESTS SUMMARY ---');
    const passedCount = results.filter((r) => r.passed).length;
    console.log(`PASSED: ${passedCount}/${results.length}`);

    setTimeout(() => process.exit(passedCount === results.length ? 0 : 1), 500);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}, 1500);
