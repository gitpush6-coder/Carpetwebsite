import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import User from './src/models/User.js';
import Category from './src/models/Category.js';
import Product from './src/models/Product.js';
import Order from './src/models/Order.js';
import { generateToken } from './src/utils/generateToken.js';

const results = [];
const log = (testNum, name, passed, details = '') => {
  results.push({ testNum, name, passed, details });
  console.log(`[TEST ${testNum}] ${name}: ${passed ? 'PASSED' : 'FAILED'} ${details ? '(' + details + ')' : ''}`);
};

async function runLiveIntegrationSuite() {
  console.log('=== STARTING STEP 12 ORDER MANAGEMENT LIVE INTEGRATION TEST SUITE ===');

  try {
    await connectDB();
  } catch (dbErr) {
    console.error('[Database Connection Failed]:', dbErr.message);
    console.log('Execution blocked by network/sandbox restrictions. Please run in an environment with MongoDB access.');
    process.exit(1);
  }

  const testSuffix = Date.now();
  let customer1 = null;
  let customer1Token = null;
  let customer2 = null;
  let customer2Token = null;
  let admin = null;
  let adminToken = null;

  let testCat = null;
  let testProd = null;
  let order1 = null;

  const BASE_URL = 'http://localhost:5000/api';

  try {
    // 1. Create Customer 1
    customer1 = await User.create({
      name: `Lord Sterling ${testSuffix}`,
      email: `sterling.${testSuffix}@atelier.com`,
      password: 'SterlingPassword123!',
      role: 'customer',
    });
    customer1Token = generateToken(customer1._id.toString(), 'customer');

    // 2. Create Customer 2
    customer2 = await User.create({
      name: `Baron Montague ${testSuffix}`,
      email: `montague.${testSuffix}@atelier.com`,
      password: 'MontaguePassword123!',
      role: 'customer',
    });
    customer2Token = generateToken(customer2._id.toString(), 'customer');

    // 3. Create Admin
    admin = await User.create({
      name: `Grand Curator ${testSuffix}`,
      email: `curator.${testSuffix}@atelier.com`,
      password: 'CuratorPassword123!',
      role: 'admin',
    });
    adminToken = generateToken(admin._id.toString(), 'admin');

    // 4. Create Category & Product
    testCat = await Category.create({
      name: `Step12 Loom ${testSuffix}`,
      slug: `step12-loom-${testSuffix}`,
    });

    testProd = await Product.create({
      name: `Imperial Qum Silk ${testSuffix}`,
      category: testCat._id,
      categorySlug: testCat.slug,
      price: 4500,
      stock: 10,
      image: 'https://images.unsplash.com/photo-1600121848594-d8644e57abab',
      description: 'Imperial Qum silk carpet for testing order management',
    });

    // 5. Create Order for Customer 1 directly in DB
    order1 = await Order.create({
      user: customer1._id,
      orderItems: [
        {
          product: testProd._id,
          name: testProd.name,
          image: testProd.image,
          price: testProd.price,
          quantity: 2,
        },
      ],
      shippingAddress: {
        fullName: 'Lord Sterling',
        phone: '+44 20 7946 0991',
        street: '1 Kensington Gardens',
        city: 'London',
        state: 'Greater London',
        postalCode: 'W8 4PX',
        country: 'United Kingdom',
      },
      paymentMethod: 'Cash on Delivery',
      itemsPrice: 9000,
      shippingPrice: 0,
      taxPrice: 0,
      totalPrice: 9000,
      status: 'Pending',
      isPaid: false,
    });

    // --- TEST 1: Customer views own order history (200) ---
    const t1Res = await fetch(`${BASE_URL}/orders/myorders`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const t1Json = await t1Res.json();
    const t1Passed = t1Res.status === 200 && Array.isArray(t1Json.data) && t1Json.data.some((o) => o._id === order1._id.toString());
    log(1, 'Customer views own order history (GET /api/orders/myorders)', t1Passed, `Found ${t1Json.data?.length} orders`);

    // --- TEST 2: Customer 2 views empty order history (200) ---
    const t2Res = await fetch(`${BASE_URL}/orders/myorders`, {
      headers: { Authorization: `Bearer ${customer2Token}` },
    });
    const t2Json = await t2Res.json();
    const t2Passed = t2Res.status === 200 && Array.isArray(t2Json.data) && t2Json.data.length === 0;
    log(2, 'Customer 2 has empty order history (user isolation)', t2Passed, `Count: ${t2Json.data?.length}`);

    // --- TEST 3: Customer views details of own order (200) ---
    const t3Res = await fetch(`${BASE_URL}/orders/${order1._id}`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const t3Json = await t3Res.json();
    const t3Passed = t3Res.status === 200 && t3Json.data?._id === order1._id.toString();
    log(3, 'Customer views details of own order (GET /api/orders/:id)', t3Passed, `Order #${order1._id}`);

    // --- TEST 4: Customer 2 cannot access Customer 1 order (403) ---
    const t4Res = await fetch(`${BASE_URL}/orders/${order1._id}`, {
      headers: { Authorization: `Bearer ${customer2Token}` },
    });
    const t4Json = await t4Res.json();
    const t4Passed = t4Res.status === 403 && t4Json.success === false;
    log(4, 'Reject customer viewing another customer order (403)', t4Passed, `HTTP ${t4Res.status} Forbidden`);

    // --- TEST 5: Admin views Customer 1 order details (200) ---
    const t5Res = await fetch(`${BASE_URL}/orders/${order1._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const t5Json = await t5Res.json();
    const t5Passed = t5Res.status === 200 && t5Json.data?._id === order1._id.toString();
    log(5, 'Admin can view any order details (200)', t5Passed, `HTTP ${t5Res.status} OK`);

    // --- TEST 6: Customer cannot list all orders (403) ---
    const t6Res = await fetch(`${BASE_URL}/orders`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const t6Json = await t6Res.json();
    const t6Passed = t6Res.status === 403 && t6Json.success === false;
    log(6, 'Reject customer listing all orders (403)', t6Passed, `HTTP ${t6Res.status} Forbidden`);

    // --- TEST 7: Admin lists all orders (200) ---
    const t7Res = await fetch(`${BASE_URL}/orders`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const t7Json = await t7Res.json();
    const t7Passed = t7Res.status === 200 && Array.isArray(t7Json.data) && t7Json.data.length >= 1;
    log(7, 'Admin lists all orders (GET /api/orders)', t7Passed, `Found ${t7Json.data?.length} orders`);

    // --- TEST 8: Customer cannot update order status (403) ---
    const t8Res = await fetch(`${BASE_URL}/orders/${order1._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customer1Token}`,
      },
      body: JSON.stringify({ status: 'Processing' }),
    });
    const t8Json = await t8Res.json();
    const t8Passed = t8Res.status === 403 && t8Json.success === false;
    log(8, 'Reject customer updating order status (403)', t8Passed, `HTTP ${t8Res.status} Forbidden`);

    // --- TEST 9: Admin rejects invalid status (400) ---
    const t9Res = await fetch(`${BASE_URL}/orders/${order1._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'InventedStatus' }),
    });
    const t9Json = await t9Res.json();
    const t9Passed = t9Res.status === 400 && t9Json.success === false;
    log(9, 'Reject invalid order status value (400)', t9Passed, `HTTP ${t9Res.status} Bad Request`);

    // --- TEST 10: Admin updates status to Processing (200) ---
    const t10Res = await fetch(`${BASE_URL}/orders/${order1._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Processing' }),
    });
    const t10Json = await t10Res.json();
    const t10Passed = t10Res.status === 200 && t10Json.data?.status === 'Processing';
    log(10, 'Admin updates status to Processing (200)', t10Passed, `Status: ${t10Json.data?.status}`);

    // --- TEST 11: Admin updates status to Shipped (200) ---
    const t11Res = await fetch(`${BASE_URL}/orders/${order1._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Shipped' }),
    });
    const t11Json = await t11Res.json();
    const t11Passed = t11Res.status === 200 && t11Json.data?.status === 'Shipped';
    log(11, 'Admin updates status to Shipped (200)', t11Passed, `Status: ${t11Json.data?.status}`);

    // --- TEST 12: Admin updates status to Delivered (200) ---
    const t12Res = await fetch(`${BASE_URL}/orders/${order1._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Delivered' }),
    });
    const t12Json = await t12Res.json();
    const t12Passed = t12Res.status === 200 && t12Json.data?.status === 'Delivered' && Boolean(t12Json.data?.deliveredAt);
    log(12, 'Admin updates status to Delivered (200, sets deliveredAt)', t12Passed, `Delivered: ${t12Json.data?.deliveredAt}`);

    // --- TEST 13: Reject invalid Order ID format (400) ---
    const t13Res = await fetch(`${BASE_URL}/orders/invalid-mongo-id`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const t13Json = await t13Res.json();
    const t13Passed = t13Res.status === 400 && t13Json.success === false;
    log(13, 'Reject invalid Order ID format (400)', t13Passed, `HTTP ${t13Res.status} ${t13Json.message}`);

    // --- TEST 14: Return 404 for non-existent Order ID ---
    const nonExistentId = new mongoose.Types.ObjectId();
    const t14Res = await fetch(`${BASE_URL}/orders/${nonExistentId}`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const t14Json = await t14Res.json();
    const t14Passed = t14Res.status === 404 && t14Json.success === false;
    log(14, 'Handle non-existent Order ID (404)', t14Passed, `HTTP ${t14Res.status} ${t14Json.message}`);

    // --- TEST 15: Unauthenticated access rejected (401) ---
    const t15Res = await fetch(`${BASE_URL}/orders/myorders`);
    const t15Json = await t15Res.json();
    const t15Passed = t15Res.status === 401 && t15Json.success === false;
    log(15, 'Reject unauthenticated access (401)', t15Passed, `HTTP ${t15Res.status} Unauthorized`);

  } finally {
    // Cleanup temporary test records
    try {
      if (order1) await Order.findByIdAndDelete(order1._id);
      if (testProd) await Product.findByIdAndDelete(testProd._id);
      if (testCat) await Category.findByIdAndDelete(testCat._id);
      if (customer1) await User.findByIdAndDelete(customer1._id);
      if (customer2) await User.findByIdAndDelete(customer2._id);
      if (admin) await User.findByIdAndDelete(admin._id);
    } catch (cleanupErr) {
      console.warn('Cleanup error:', cleanupErr.message);
    }
  }

  console.log('\n======================================================');
  const totalTests = results.length;
  const passedTests = results.filter((r) => r.passed).length;
  const failedTests = totalTests - passedTests;
  console.log(`TOTAL: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
  console.log('======================================================\n');
}

runLiveIntegrationSuite().catch(console.error);
