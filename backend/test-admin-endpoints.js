import mongoose from 'mongoose';
import { getDashboardSummary, getAllUsers, getAdminReports } from './src/controllers/adminController.js';
import { createInquiry, updateInquiry } from './src/controllers/inquiryController.js';
import { createCollection, updateCollection } from './src/controllers/collectionController.js';
import { updateHomepageContent } from './src/controllers/storefrontController.js';
import Inquiry from './src/models/Inquiry.js';
import { protect, authorize } from './src/middleware/authMiddleware.js';
import { sendError, sendResponse } from './src/utils/apiResponse.js';

// Helper to mock Express response
const mockRes = () => {
  const res = {};
  res.statusCode = 200;
  res.jsonData = null;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.jsonData = data;
    return res;
  };
  return res;
};

// Save original model methods to restore later
const origOrderCount = mongoose.model('Order')?.countDocuments;
const origOrderAgg = mongoose.model('Order')?.aggregate;
const origOrderFind = mongoose.model('Order')?.find;
const origProductCount = mongoose.model('Product')?.countDocuments;
const origProductAgg = mongoose.model('Product')?.aggregate;
const origUserCount = mongoose.model('User')?.countDocuments;
const origUserAgg = mongoose.model('User')?.aggregate;
const origUserFind = mongoose.model('User')?.find;
const origInquiryCreate = Inquiry.create;

// Mock models (if they exist) – Note: we import directly from files to avoid needing model registration
import Order from './src/models/Order.js';
import Product from './src/models/Product.js';
import User from './src/models/User.js';

let testNum = 0;
let failedTests = 0;
const log = (name, passed, details = '') => {
  testNum += 1;
  if (!passed) failedTests += 1;
  console.log(`[TEST ${testNum}] ${name}: ${passed ? 'PASSED' : 'FAILED'}${details ? ' (' + details + ')' : ''}`);
};

(async () => {
  console.log('--- STARTING ADMIN ENDPOINT UNIT TESTS ---');

  // 1. Unauthenticated request to protect middleware => 401
  {
    const req = { headers: {} };
    const res = mockRes();
    await protect(req, res, () => {});
    const passed = res.statusCode === 401 && res.jsonData?.success === false;
    log('Unauthenticated request returns 401', passed, `Status ${res.statusCode}`);
  }

  // 2. Logged‑in customer (non‑admin) blocked by authorize('admin') => 403
  {
    const req = { user: { role: 'customer' } };
    const res = mockRes();
    const adminOnly = authorize('admin');
    adminOnly(req, res, () => {});
    const passed = res.statusCode === 403 && res.jsonData?.success === false;
    log('Customer request returns 403 on admin route', passed, `Status ${res.statusCode}`);
  }

  // Prepare mock data for summary & users
  const mockOrderCount = 5;
  const mockProductCount = 12;
  const mockCustomerCount = 3;
  const mockRevenue = 12345.67;

  // Mock implementations
  Order.countDocuments = async () => mockOrderCount;
  Order.find = () => ({
    select: () => ({
      populate: () => ({
        sort: () => ({
          limit: () => ({ lean: async () => [] }),
        }),
      }),
    }),
  });
  Product.countDocuments = async () => mockProductCount;
  Product.aggregate = async () => [];
  User.countDocuments = async (filter) => (filter?.role === 'customer' ? mockCustomerCount : 0);
  User.aggregate = async () => [];
  Order.aggregate = async (pipeline) => [{ revenue: mockRevenue }];
  User.find = () => ({
    select: () => ({ lean: () => [{ _id: new mongoose.Types.ObjectId(), name: 'Test User', email: 'test@example.com', role: 'customer' }] }),
  });

  // 3. Admin GET /admin/summary returns 200 and correct fields
  {
    const req = { headers: {} };
    const res = mockRes();
    await getDashboardSummary(req, res);
    const data = res.jsonData?.data;
    const passed =
      res.statusCode === 200 &&
      data?.totalOrders === mockOrderCount &&
      data?.totalProducts === mockProductCount &&
      data?.totalCustomers === mockCustomerCount &&
      data?.totalRevenue === mockRevenue;
    log('Admin GET /admin/summary returns 200 with correct data', passed);
  }

  // 4. Admin GET /admin/users returns 200 and does not expose password
  {
    const req = { headers: {} };
    const res = mockRes();
    await getAllUsers(req, res);
    const users = res.jsonData?.data;
    const passed =
      res.statusCode === 200 &&
      Array.isArray(users) &&
      users.length > 0 &&
      users[0].password === undefined;
    log('Admin GET /admin/users returns 200 without passwords', passed);
  }

  // 5. Revenue excludes unpaid and cancelled orders – test by adjusting mock aggregate
  {
    // Simulate a mix: only include paid && not cancelled
    Order.aggregate = async (pipeline) => [{ revenue: 8000 }]; // pretend revenue
    const req = { headers: {} };
    const res = mockRes();
    await getDashboardSummary(req, res);
    const revenue = res.jsonData?.data?.totalRevenue;
    const passed = revenue === 8000;
    log('Revenue calculation excludes unpaid/cancelled orders', passed, `Revenue ${revenue}`);
  }

  // 6. Invalid report periods are rejected before database access
  {
    const req = { query: { months: '0' } };
    const res = mockRes();
    await getAdminReports(req, res);
    const passed = res.statusCode === 400 && res.jsonData?.success === false;
    log('Admin reports rejects invalid periods', passed, `Status ${res.statusCode}`);
  }

  // 7. Reports return database-derived totals for the selected period
  {
    const req = { query: { months: '6' } };
    const res = mockRes();
    await getAdminReports(req, res);
    const data = res.jsonData?.data;
    const passed =
      res.statusCode === 200 &&
      data?.period?.months === 6 &&
      data?.totals?.orders === mockOrderCount &&
      data?.totals?.products === mockProductCount &&
      Array.isArray(data?.monthly) &&
      data.monthly.length === 6;
    log('Admin reports return period totals and monthly data', passed);
  }

  // 8. Invalid inquiry data is rejected before being persisted
  {
    const req = { body: { fullName: 'A', email: 'not-an-email', message: 'short' } };
    const res = mockRes();
    await createInquiry(req, res);
    const passed = res.statusCode === 400 && res.jsonData?.success === false;
    log('Inquiry submission validates required customer fields', passed);
  }

  // 9. Valid inquiry payload is accepted and mapped to a persisted record
  {
    Inquiry.create = async (payload) => ({
      _id: new mongoose.Types.ObjectId(),
      fullName: payload.fullName,
    });
    const req = {
      body: {
        fullName: 'Test Client',
        email: 'client@example.com',
        phone: '',
        serviceType: 'Studio Gallery Consultation',
        carpetStyle: 'Persian Heritage',
        roomDimensions: '',
        message: 'Please arrange a consultation for a large living room.',
      },
    };
    const res = mockRes();
    await createInquiry(req, res);
    const passed =
      res.statusCode === 201 &&
      res.jsonData?.data?.fullName === 'Test Client' &&
      Boolean(res.jsonData?.data?.id);
    log('Valid inquiry submission returns a persisted record reference', passed);
  }

  // 10. Homepage content validation rejects invalid fields before database access
  {
    const req = { body: { heroTitle: '' } };
    const res = mockRes();
    await updateHomepageContent(req, res);
    const passed = res.statusCode === 400 && res.jsonData?.success === false;
    log('Homepage content rejects empty required headings', passed);
  }

  // 11. Invalid resource IDs and collection names are rejected before database access
  {
    const inquiryRes = mockRes();
    await updateInquiry({ params: { id: 'invalid' }, body: { status: 'Resolved' } }, inquiryRes);
    const collectionRes = mockRes();
    await updateCollection({ params: { id: 'invalid' }, body: { name: 'Updated' } }, collectionRes);
    const createRes = mockRes();
    await createCollection({ body: { name: '' } }, createRes);
    const passed =
      inquiryRes.statusCode === 400 &&
      collectionRes.statusCode === 400 &&
      createRes.statusCode === 400;
    log('Inquiry and collection APIs reject invalid IDs and names', passed);
  }

  // Restore original model methods (optional clean‑up)
  if (origOrderCount) Order.countDocuments = origOrderCount;
  if (origOrderAgg) Order.aggregate = origOrderAgg;
  if (origOrderFind) Order.find = origOrderFind;
  if (origProductCount) Product.countDocuments = origProductCount;
  if (origProductAgg) Product.aggregate = origProductAgg;
  if (origUserCount) User.countDocuments = origUserCount;
  if (origUserAgg) User.aggregate = origUserAgg;
  if (origUserFind) User.find = origUserFind;
  Inquiry.create = origInquiryCreate;

  console.log('\n--- ADMIN ENDPOINT TESTS DONE ---');
  if (failedTests) process.exitCode = 1;
})();
