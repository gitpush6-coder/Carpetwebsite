import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Inquiry from '../models/Inquiry.js';
import mongoose from 'mongoose';
import { STAFF_ROLES, getAdminPermissions } from '../config/adminPermissions.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

/**
 * GET /api/admin/summary
 * Returns aggregated metrics for the admin dashboard.
 *
 * Metrics:
 *   - totalOrders: number of order documents (any status)
 *   - totalRevenue: sum of totalPrice for orders that are paid and not cancelled
 *   - totalProducts: number of product documents
 *   - totalCustomers: number of users with role "customer"
 */
export const getDashboardSummary = async (req, res) => {
  try {
    const now = new Date();
    const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const [orderCount, activeOrderCount, productCount, customerCount, pendingEnquiries, monthlySales, ordersByStatus, categorySales, lowStockProducts] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ status: { $in: ['Pending', 'Processing', 'Shipped'] } }),
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      Inquiry.countDocuments({ status: 'New' }),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: firstMonth },
            isPaid: true,
            status: { $ne: 'Cancelled' },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: { isPaid: true, status: { $ne: 'Cancelled' } } },
        { $unwind: '$orderItems' },
        { $lookup: { from: 'products', localField: 'orderItems.product', foreignField: '_id', as: 'product' } },
        { $unwind: '$product' },
        { $lookup: { from: Category.collection.name, localField: 'product.category', foreignField: '_id', as: 'category' } },
        { $unwind: '$category' },
        { $group: {
          _id: '$category.name',
          units: { $sum: '$orderItems.quantity' },
          revenue: { $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] } },
        } },
        { $sort: { revenue: -1, _id: 1 } },
        { $limit: 5 },
      ]),
      Product.find({ isActive: true, stock: { $lte: 5 } }).select('name slug image stock').sort({ stock: 1, name: 1 }).limit(5).lean(),
    ]);

    // Revenue: only orders that are paid and not cancelled.
    const revenueAgg = await Order.aggregate([
      {
        $match: {
          isPaid: true,
          status: { $ne: 'Cancelled' },
        },
      },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$totalPrice' },
        },
      },
    ]);
    const totalRevenue = revenueAgg[0]?.revenue ?? 0;
    const monthlySalesMap = new Map(monthlySales.map((item) => [item._id, item]));
    const salesByMonth = Array.from({ length: 6 }, (_, index) => {
      const month = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
      const result = monthlySalesMap.get(key);
      return {
        month: key,
        revenue: result?.revenue || 0,
        orders: result?.orders || 0,
      };
    });

    return sendResponse(res, 200, 'Admin dashboard summary', {
      totalOrders: orderCount,
      activeOrders: activeOrderCount,
      totalRevenue,
      totalProducts: productCount,
      totalCustomers: customerCount,
      pendingEnquiries,
      salesByMonth,
      categorySales,
      lowStockProducts,
      ordersByStatus: ordersByStatus.map(({ _id, count }) => ({
        status: _id || 'Unknown',
        count,
      })),
    });
  } catch (err) {
    console.error('Admin summary error:', err);
    return sendError(res, 500, 'Failed to compute dashboard summary');
  }
};

/**
 * GET /api/admin/users
 * Returns a list of all users without exposing passwords or sensitive fields.
 */
export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: 'customer' })
      .select('-password') // exclude password hash
      .lean();
    const orderTotals = await Order.aggregate([
      { $group: { _id: '$user', totalOrders: { $sum: 1 }, totalSpent: { $sum: { $cond: ['$isPaid', '$totalPrice', 0] } } } },
    ]);
    const totalsByUser = new Map(orderTotals.map((item) => [String(item._id), item]));
    const enriched = users.map((user) => ({ ...user, ...(totalsByUser.get(String(user._id)) || { totalOrders: 0, totalSpent: 0 }) }));
    return sendResponse(res, 200, 'Customer list', enriched);
  } catch (err) {
    console.error('Admin users error:', err);
    return sendError(res, 500, 'Failed to fetch user list');
  }
};

export const getAdminUsers = async (req, res) => {
  try {
    const users = await User.find({ role: { $in: STAFF_ROLES } }).select('-password').sort({ createdAt: 1 }).lean();
    return sendResponse(res, 200, 'Admin users', users.map((user) => ({ ...user, permissions: getAdminPermissions(user.role) })));
  } catch (error) { return sendError(res, 500, 'Unable to load admin users.'); }
};

export const createAdminUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'admin' } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return sendError(res, 400, 'Name must be between 2 and 80 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return sendError(res, 400, 'Provide a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) return sendError(res, 400, 'Password must be 8 to 128 characters.');
    if (!STAFF_ROLES.includes(role)) return sendError(res, 400, 'Unsupported staff role.');
    if (await User.exists({ email: normalizedEmail })) return sendError(res, 409, 'An account with this email already exists.');
    const user = await User.create({ name: name.trim(), email: normalizedEmail, password, role, isActive: true });
    const safeUser = user.toObject(); delete safeUser.password;
    return sendResponse(res, 201, 'Admin account created.', { ...safeUser, permissions: getAdminPermissions(role) });
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, 'An account with this email already exists.');
    return next(error);
  }
};

export const updateAdminUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return sendError(res, 400, 'Invalid admin user ID.');
    if (String(req.user._id) === id) return sendError(res, 400, 'Manage your own profile from My Profile.');
    const target = await User.findOne({ _id: id, role: { $in: STAFF_ROLES } }).select('_id role isActive');
    if (!target) return sendError(res, 404, 'Admin user not found.');
    const { name, role, isActive } = req.body || {};
    const updates = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return sendError(res, 400, 'Name must be between 2 and 80 characters.');
      updates.name = name.trim();
    }
    if (role !== undefined) {
      if (!STAFF_ROLES.includes(role)) return sendError(res, 400, 'Unsupported staff role.');
      updates.role = role;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return sendError(res, 400, 'isActive must be a boolean.');
      updates.isActive = isActive;
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide an admin user field to update.');
    const losesSuperAdmin = ['admin', 'superAdmin'].includes(target.role) &&
      (updates.role && !['admin', 'superAdmin'].includes(updates.role) || updates.isActive === false);
    if (losesSuperAdmin) {
      const activeSuperAdmins = await User.countDocuments({ role: { $in: ['admin', 'superAdmin'] }, isActive: true });
      if (activeSuperAdmins <= 1) return sendError(res, 409, 'The last active Super Admin cannot be demoted or deactivated.');
    }
    const updated = await User.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).select('-password').lean();
    return sendResponse(res, 200, 'Admin user updated.', { ...updated, permissions: getAdminPermissions(updated.role) });
  } catch (error) { return next(error); }
};

export const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return sendError(res, 400, 'Invalid customer ID format.');
    const updates = {};
    const { name, phone, address, isActive } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        return sendError(res, 400, 'Customer name must be between 2 and 80 characters.');
      }
      updates.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string' || phone.length > 40) return sendError(res, 400, 'Phone must be text up to 40 characters.');
      updates.phone = phone.trim();
    }
    if (address !== undefined) {
      if (!address || typeof address !== 'object' || Array.isArray(address)) return sendError(res, 400, 'Address must be an object.');
      const allowedAddressFields = ['street', 'city', 'state', 'postalCode', 'country'];
      const normalizedAddress = {};
      for (const [field, value] of Object.entries(address)) {
        if (!allowedAddressFields.includes(field)) return sendError(res, 400, `Address field "${field}" cannot be changed.`);
        if (typeof value !== 'string' || value.length > 120) return sendError(res, 400, `${field} must be text up to 120 characters.`);
        normalizedAddress[field] = value.trim();
      }
      updates.address = normalizedAddress;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return sendError(res, 400, 'isActive must be a boolean.');
      updates.isActive = isActive;
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide customer fields to update.');

    const customer = await User.findOneAndUpdate(
      { _id: id, role: 'customer' },
      { $set: updates },
      { new: true, runValidators: true, projection: '-password' }
    ).lean();
    if (!customer) return sendError(res, 404, 'Customer not found.');
    return sendResponse(res, 200, 'Customer profile updated.', customer);
  } catch (error) {
    next(error);
  }
};

export const getCustomerOrderHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid customer ID format');
    }

    const customer = await User.findOne({ _id: id, role: 'customer' }).select('_id');
    if (!customer) {
      return sendError(res, 404, 'Customer not found');
    }

    const orders = await Order.find({ user: customer._id })
      .sort({ createdAt: -1 })
      .lean();
    return sendResponse(res, 200, 'Customer order history', orders);
  } catch (error) {
    next(error);
  }
};

export const getAdminReports = async (req, res) => {
  const months = Number(req.query.months || 6);
  if (!Number.isInteger(months) || months < 1 || months > 24) {
    return sendError(res, 400, 'Report period must be between 1 and 24 months.');
  }

  try {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
    const ordersInPeriod = { createdAt: { $gte: from } };
    const paidOrdersInPeriod = {
      ...ordersInPeriod,
      isPaid: true,
      status: { $ne: 'Cancelled' },
    };

    const [
      orderCount,
      customerCount,
      salesByMonth,
      ordersByStatus,
      topProducts,
      inventoryByCategory,
      customersByMonth,
    ] = await Promise.all([
      Order.countDocuments(ordersInPeriod),
      User.countDocuments({ role: 'customer' }),
      Order.aggregate([
        { $match: paidOrdersInPeriod },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: ordersInPeriod },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: paidOrdersInPeriod },
        { $unwind: '$orderItems' },
        {
          $group: {
            _id: '$orderItems.product',
            name: { $first: '$orderItems.name' },
            unitsSold: { $sum: '$orderItems.quantity' },
            revenue: {
              $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] },
            },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
      ]),
      Product.aggregate([
        {
          $lookup: {
            from: Category.collection.name,
            localField: 'category',
            foreignField: '_id',
            as: 'categoryData',
          },
        },
        { $unwind: { path: '$categoryData', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$categoryData.name', 'Uncategorized'] },
            products: { $sum: 1 },
            stock: { $sum: { $ifNull: ['$stock', 0] } },
            stockValue: {
              $sum: {
                $multiply: [{ $ifNull: ['$price', 0] }, { $ifNull: ['$stock', 0] }],
              },
            },
          },
        },
        { $sort: { products: -1, _id: 1 } },
      ]),
      User.aggregate([
        {
          $match: {
            role: 'customer',
            createdAt: { $gte: from },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            customers: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const salesMap = new Map(salesByMonth.map((item) => [item._id, item]));
    const customerMap = new Map(customersByMonth.map((item) => [item._id, item]));
    const monthly = Array.from({ length: months }, (_, index) => {
      const month = new Date(from.getFullYear(), from.getMonth() + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
      return {
        month: key,
        revenue: salesMap.get(key)?.revenue || 0,
        orders: salesMap.get(key)?.orders || 0,
        customers: customerMap.get(key)?.customers || 0,
      };
    });

    return sendResponse(res, 200, 'Admin reports', {
      period: { months, from, through: now },
      totals: {
        orders: orderCount,
        customers: customerCount,
        products: await Product.countDocuments(),
        paidRevenue: monthly.reduce((sum, item) => sum + item.revenue, 0),
      },
      monthly,
      ordersByStatus: ordersByStatus.map(({ _id, count }) => ({ status: _id || 'Unknown', count })),
      topProducts,
      inventoryByCategory,
    });
  } catch (error) {
    console.error('Admin reports error:', error);
    return sendError(res, 500, 'Failed to generate admin reports.');
  }
};
