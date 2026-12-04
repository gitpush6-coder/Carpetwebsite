import mongoose from 'mongoose';
import {
  getOrderById,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  cancelMyOrder,
} from './src/controllers/orderController.js';
import { protect, authorize } from './src/middleware/authMiddleware.js';
import Order from './src/models/Order.js';
import Product from './src/models/Product.js';
import User from './src/models/User.js';

// Helper to mock express req, res, next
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

const results = [];
const log = (num, name, passed, details = '') => {
  results.push({ num, name, passed, details });
  console.log(`[TEST ${num}] ${name}: ${passed ? 'PASSED' : 'FAILED'} ${details ? '(' + details + ')' : ''}`);
};

async function runTests() {
  console.log('--- STARTING STEP 12 ORDER MANAGEMENT CONTROLLER & MIDDLEWARE UNIT TESTS ---');

  const customer1Id = new mongoose.Types.ObjectId();
  const customer2Id = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();

  const customer1 = { _id: customer1Id, name: 'Customer One', email: 'c1@test.com', role: 'customer', isActive: true };
  const customer2 = { _id: customer2Id, name: 'Customer Two', email: 'c2@test.com', role: 'customer', isActive: true };
  const adminUser = { _id: adminId, name: 'Admin Sovereign', email: 'admin@test.com', role: 'admin', isActive: true };

  const validOrderId = new mongoose.Types.ObjectId();
  const invalidOrderId = 'invalid-mongo-id-123';
  const missingOrderId = new mongoose.Types.ObjectId();

  // Mock sample order
  const sampleOrder = {
    _id: validOrderId,
    user: { _id: customer1Id, name: 'Customer One', email: 'c1@test.com' },
    orderItems: [
      { product: new mongoose.Types.ObjectId(), name: 'Isfahan Silk Loom', price: 5400, quantity: 1 },
    ],
    shippingAddress: { fullName: 'Customer One', street: '123 High St', city: 'London' },
    paymentMethod: 'Cash on Delivery',
    totalPrice: 5400,
    status: 'Pending',
    isPaid: false,
    save: async function () { return this; },
  };

  // ==================== 1. VALIDATION: Order ID Format ====================
  {
    const req = { params: { id: invalidOrderId }, user: customer1 };
    const res = mockRes();
    await getOrderById(req, res, () => {});
    const passed = res.statusCode === 400 && res.jsonData?.success === false;
    log(1, 'Reject invalid Order ID format (400)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
  }

  // ==================== 2. NOT FOUND: Missing Order ====================
  {
    const origFindById = Order.findById;
    Order.findById = (id) => ({
      populate: async () => null,
    });

    const req = { params: { id: missingOrderId.toString() }, user: customer1 };
    const res = mockRes();
    await getOrderById(req, res, () => {});
    const passed = res.statusCode === 404 && res.jsonData?.message === 'Order not found';
    log(2, 'Handle missing order lookup (404)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
    Order.findById = origFindById;
  }

  // ==================== 3. ACCESS CONTROL: Customer viewing own order ====================
  {
    const origFindById = Order.findById;
    Order.findById = (id) => ({
      populate: async () => sampleOrder,
    });

    const req = { params: { id: validOrderId.toString() }, user: customer1 };
    const res = mockRes();
    await getOrderById(req, res, () => {});
    const passed = res.statusCode === 200 && res.jsonData?.success === true && res.jsonData?.data?._id === validOrderId;
    log(3, 'Customer can view own order details (200)', passed, `Status: ${res.statusCode}, Order: #${res.jsonData?.data?._id}`);
    Order.findById = origFindById;
  }

  // ==================== 4. ACCESS CONTROL: Cross-customer order isolation ====================
  {
    const origFindById = Order.findById;
    Order.findById = (id) => ({
      populate: async () => sampleOrder, // belongs to customer1
    });

    const req = { params: { id: validOrderId.toString() }, user: customer2 }; // customer2 accessing customer1 order
    const res = mockRes();
    await getOrderById(req, res, () => {});
    const passed = res.statusCode === 403 && res.jsonData?.success === false;
    log(4, 'Reject customer accessing another customer order (403)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
    Order.findById = origFindById;
  }

  // ==================== 5. ADMIN ACCESS: Admin viewing any order ====================
  {
    const origFindById = Order.findById;
    Order.findById = (id) => ({
      populate: async () => sampleOrder, // belongs to customer1
    });

    const req = { params: { id: validOrderId.toString() }, user: adminUser }; // admin accessing customer1 order
    const res = mockRes();
    await getOrderById(req, res, () => {});
    const passed = res.statusCode === 200 && res.jsonData?.success === true;
    log(5, 'Admin can view any customer order details (200)', passed, `Status: ${res.statusCode}`);
    Order.findById = origFindById;
  }

  // ==================== 6. CUSTOMER HISTORY: getMyOrders ====================
  {
    const origFind = Order.find;
    Order.find = (filter) => {
      if (filter.user?.toString() === customer1Id.toString()) {
        return {
          sort: async () => [sampleOrder],
        };
      }
      return { sort: async () => [] };
    };

    const req = { query: {}, user: customer1 };
    const res = mockRes();
    await getMyOrders(req, res, () => {});
    const passed = res.statusCode === 200 && Array.isArray(res.jsonData?.data) && res.jsonData.data.length === 1;
    log(6, 'Customer can view order history (200)', passed, `Returned ${res.jsonData?.data?.length} orders`);
    Order.find = origFind;
  }

  // ==================== 7. ADMIN ORDER LIST: getAllOrders ====================
  {
    const origFind = Order.find;
    Order.find = () => ({
      populate: () => ({
        sort: async () => [sampleOrder, { ...sampleOrder, _id: new mongoose.Types.ObjectId(), user: customer2 }],
      }),
    });

    const req = { query: {}, user: adminUser };
    const res = mockRes();
    await getAllOrders(req, res, () => {});
    const passed = res.statusCode === 200 && Array.isArray(res.jsonData?.data) && res.jsonData.data.length === 2;
    log(7, 'Admin can retrieve all orders from all users (200)', passed, `Retrieved ${res.jsonData?.data?.length} orders`);
    Order.find = origFind;
  }

  // ==================== 8. AUTHORIZATION MIDDLEWARE: Role protection ====================
  {
    const adminMiddleware = authorize('admin');
    let calledNext = false;
    const reqCustomer = { user: customer1 };
    const resCustomer = mockRes();
    adminMiddleware(reqCustomer, resCustomer, () => { calledNext = true; });

    const customerBlocked = resCustomer.statusCode === 403 && !calledNext;

    calledNext = false;
    const reqAdmin = { user: adminUser };
    const resAdmin = mockRes();
    adminMiddleware(reqAdmin, resAdmin, () => { calledNext = true; });

    const adminAllowed = calledNext && resAdmin.statusCode === 200;

    log(8, 'Authorize middleware protects admin routes', customerBlocked && adminAllowed, 'Customer blocked (403), Admin allowed');
  }

  // ==================== 9. STATUS UPDATE: Reject invalid status ====================
  {
    const req = { params: { id: validOrderId.toString() }, body: { status: 'Fabricating' }, user: adminUser };
    const res = mockRes();
    await updateOrderStatus(req, res, () => {});
    const passed = res.statusCode === 400 && res.jsonData?.message?.includes('Status must be one of');
    log(9, 'Reject invalid status values (400)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
  }

  // ==================== 10. STATUS UPDATE: Update to Processing ====================
  {
    const testOrder = { ...sampleOrder, status: 'Pending', save: async function () { return this; } };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, body: { status: 'Processing' }, user: adminUser };
    const res = mockRes();
    await updateOrderStatus(req, res, () => {});
    const passed = res.statusCode === 200 && testOrder.status === 'Processing';
    log(10, 'Admin updates status to Processing (200)', passed, `Updated status: ${testOrder.status}`);
    Order.findById = origFindById;
  }

  // ==================== 11. STATUS UPDATE: Update to Shipped ====================
  {
    const testOrder = { ...sampleOrder, status: 'Processing', save: async function () { return this; } };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, body: { status: 'Shipped' }, user: adminUser };
    const res = mockRes();
    await updateOrderStatus(req, res, () => {});
    const passed = res.statusCode === 200 && testOrder.status === 'Shipped';
    log(11, 'Admin updates status to Shipped (200)', passed, `Updated status: ${testOrder.status}`);
    Order.findById = origFindById;
  }

  // ==================== 12. STATUS UPDATE: Update to Delivered sets timestamp & COD paid ====================
  {
    const testOrder = { ...sampleOrder, status: 'Shipped', paymentMethod: 'Cash on Delivery', isPaid: false, save: async function () { return this; } };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, body: { status: 'Delivered' }, user: adminUser };
    const res = mockRes();
    await updateOrderStatus(req, res, () => {});
    const passed = res.statusCode === 200 && testOrder.status === 'Delivered' && testOrder.deliveredAt instanceof Date && testOrder.isPaid === true;
    log(12, 'Admin updates status to Delivered (200, sets deliveredAt & COD isPaid)', passed, `Delivered: ${testOrder.deliveredAt ? 'yes' : 'no'}, isPaid: ${testOrder.isPaid}`);
    Order.findById = origFindById;
  }

  // ==================== 13. STATUS UPDATE: Update to Cancelled restores stock ====================
  {
    let stockRestored = false;
    const origFindByIdAndUpdate = Product.findByIdAndUpdate;
    Product.findByIdAndUpdate = async (prodId, update) => {
      if (update?.$inc?.stock === 1) {
        stockRestored = true;
      }
      return {};
    };

    const testOrder = {
      ...sampleOrder,
      status: 'Pending',
      stockDeducted: true,
      orderItems: [{ product: new mongoose.Types.ObjectId(), quantity: 1 }],
      save: async function () { return this; },
    };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, body: { status: 'Cancelled' }, user: adminUser };
    const res = mockRes();
    await updateOrderStatus(req, res, () => {});
    const passed = res.statusCode === 200 && testOrder.status === 'Cancelled' && stockRestored;
    log(13, 'Admin cancels pending order (200, restores catalog stock)', passed, `Status: ${testOrder.status}, Stock restored: ${stockRestored}`);
    Order.findById = origFindById;
    Product.findByIdAndUpdate = origFindByIdAndUpdate;
  }

  // ==================== 14. CUSTOMER CANCEL: Cancel own Pending order ====================
  {
    let stockRestored = false;
    const origFindByIdAndUpdate = Product.findByIdAndUpdate;
    Product.findByIdAndUpdate = async () => { stockRestored = true; return {}; };

    const testOrder = {
      ...sampleOrder,
      user: customer1Id,
      status: 'Pending',
      stockDeducted: true,
      orderItems: [{ product: new mongoose.Types.ObjectId(), quantity: 1 }],
      save: async function () { return this; },
    };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, user: customer1 };
    const res = mockRes();
    await cancelMyOrder(req, res, () => {});
    const passed = res.statusCode === 200 && testOrder.status === 'Cancelled' && stockRestored;
    log(14, 'Customer cancels own Pending order (200, restores stock)', passed, `Status: ${testOrder.status}, Stock restored: ${stockRestored}`);
    Order.findById = origFindById;
    Product.findByIdAndUpdate = origFindByIdAndUpdate;
  }

  // ==================== 15. CUSTOMER CANCEL: Reject non-pending order ====================
  {
    const testOrder = { ...sampleOrder, user: customer1Id, status: 'Shipped', save: async function () { return this; } };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, user: customer1 };
    const res = mockRes();
    await cancelMyOrder(req, res, () => {});
    const passed = res.statusCode === 400 && res.jsonData?.message?.includes('Cannot cancel an order with status');
    log(15, 'Reject cancellation of non-pending order (400)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
    Order.findById = origFindById;
  }

  // ==================== 16. CUSTOMER CANCEL: Block cancelling other customer order ====================
  {
    const testOrder = { ...sampleOrder, user: customer1Id, status: 'Pending', save: async function () { return this; } };
    const origFindById = Order.findById;
    Order.findById = async () => testOrder;

    const req = { params: { id: validOrderId.toString() }, user: customer2 }; // customer 2
    const res = mockRes();
    await cancelMyOrder(req, res, () => {});
    const passed = res.statusCode === 403 && res.jsonData?.message?.includes('Not authorized');
    log(16, 'Block customer from cancelling another customer order (403)', passed, `Status: ${res.statusCode}, Msg: ${res.jsonData?.message}`);
    Order.findById = origFindById;
  }

  console.log('\n======================================================');
  const totalTests = results.length;
  const passedTests = results.filter((r) => r.passed).length;
  const failedTests = totalTests - passedTests;
  console.log(`TOTAL: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
  console.log('======================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
