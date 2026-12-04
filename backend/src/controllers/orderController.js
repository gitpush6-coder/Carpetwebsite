import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import {
  isRazorpayConfigured,
  getRazorpayInstance,
  verifyRazorpaySignature,
} from '../config/razorpay.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

/**
 * Custom error class for client validation errors
 */
class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

const PAYMENT_CURRENCY = 'INR';

const deductInventory = async (orderItems) => {
  const deductedItems = [];

  try {
    for (const item of orderItems) {
      const product = await Product.findOneAndUpdate(
        {
          _id: item.product,
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );

      if (!product) {
        throw new ValidationError(
          `Insufficient inventory for '${item.name}'. Please review your cart.`,
          409
        );
      }

      deductedItems.push(item);
    }
  } catch (error) {
    for (const item of deductedItems.reverse()) {
      const restoredProduct = await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity },
      });
      if (!restoredProduct) {
        throw new Error(`Could not restore inventory for '${item.name}' after checkout failed.`);
      }
    }
    throw error;
  }
};

const restoreInventory = async (orderItems) => {
  for (const item of orderItems) {
    const product = await Product.findByIdAndUpdate(item.product, {
      $inc: { stock: item.quantity },
    });
    if (!product) {
      throw new Error(`Could not restore inventory for '${item.name}'.`);
    }
  }
};

const reserveOrderInventory = async (order) => {
  let inventoryDeducted = false;

  try {
    await deductInventory(order.orderItems);
    inventoryDeducted = true;
    order.stockDeducted = true;
    await order.save();
  } catch (error) {
    if (inventoryDeducted) {
      await restoreInventory(order.orderItems);
    }
    throw error;
  }
};

const removeOrderedItemsFromCart = async (userId, orderItems) => {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) return;

  const remainingOrderQuantities = new Map();
  for (const item of orderItems) {
    const productId = item.product.toString();
    remainingOrderQuantities.set(
      productId,
      (remainingOrderQuantities.get(productId) || 0) + item.quantity
    );
  }

  const remainingCartItems = [];
  for (const item of cart.items) {
    const productId = item.product.toString();
    const quantityToRemove = remainingOrderQuantities.get(productId) || 0;

    if (!quantityToRemove) {
      remainingCartItems.push(item);
    } else if (item.quantity > quantityToRemove) {
      item.quantity -= quantityToRemove;
      remainingOrderQuantities.set(productId, 0);
      remainingCartItems.push(item);
    } else {
      remainingOrderQuantities.set(productId, quantityToRemove - item.quantity);
    }
  }

  cart.items = remainingCartItems;
  await cart.save();
};

/**
 * Validate customer delivery shipping address object
 */
const validateShippingAddress = (address) => {
  if (!address || typeof address !== 'object') {
    return 'Shipping address is required.';
  }
  const requiredFields = [
    { key: 'fullName', label: 'Full name' },
    { key: 'phone', label: 'Phone number' },
    { key: 'street', label: 'Street address' },
    { key: 'city', label: 'City' },
    { key: 'state', label: 'State' },
    { key: 'postalCode', label: 'Postal code' },
    { key: 'country', label: 'Country' },
  ];

  for (const field of requiredFields) {
    if (!address[field.key] || typeof address[field.key] !== 'string' || !address[field.key].trim()) {
      return `${field.label} is required in shipping address.`;
    }
  }
  return null;
};

/**
 * Calculate totals and verify product stock from DB
 */
const prepareOrderItemsAndTotals = async (cartItems) => {
  let itemsPrice = 0;
  const orderItems = [];

  for (const item of cartItems) {
    if (!item.product) {
      throw new ValidationError('A carpet in your cart is no longer available.', 400);
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ValidationError('Cart quantities must be positive whole numbers.', 400);
    }

    const product = await Product.findById(item.product._id || item.product);
    if (!product) {
      throw new ValidationError(`Product '${item.product.name || 'Unknown'}' is no longer available in catalog.`, 400);
    }

    if (product.stock !== undefined && item.quantity > product.stock) {
      throw new ValidationError(
        `Insufficient inventory for '${product.name}'. Only ${product.stock} available, but ${item.quantity} requested.`,
        400
      );
    }

    const currentPrice = Number(product.price);
    if (!Number.isFinite(currentPrice) || currentPrice < 0) {
      throw new ValidationError(`The price for '${product.name}' is invalid.`, 400);
    }
    const itemTotal = currentPrice * item.quantity;
    itemsPrice += itemTotal;

    orderItems.push({
      product: product._id,
      name: product.name,
      image: product.image,
      price: currentPrice,
      quantity: item.quantity,
      dimensions: product.dimensions || '',
    });
  }

  if (orderItems.length === 0) {
    throw new ValidationError('Your cart has no valid items.', 400);
  }

  // Complimentary luxury shipping
  const shippingPrice = 0;
  // Included atelier certificates & tax
  const taxPrice = 0;
  const totalPrice = itemsPrice + shippingPrice + taxPrice;

  return {
    orderItems,
    itemsPrice: Math.round(itemsPrice * 100) / 100,
    shippingPrice,
    taxPrice,
    totalPrice: Math.round(totalPrice * 100) / 100,
  };
};

/**
 * @desc    Get checkout summary preview for current user's cart
 * @route   GET /api/orders/checkout-summary
 * @access  Private
 */
export const getCheckoutSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const cart = await Cart.findOne({ user: userId }).populate('items.product');
    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return sendError(res, 400, 'Your cart is empty. Please select carpets before checkout.');
    }

    const totals = await prepareOrderItemsAndTotals(cart.items);

    return sendResponse(res, 200, 'Checkout summary calculated successfully', {
      orderItems: totals.orderItems,
      itemsPrice: totals.itemsPrice,
      shippingPrice: totals.shippingPrice,
      taxPrice: totals.taxPrice,
      totalPrice: totals.totalPrice,
      shippingNote: 'Complimentary Insured White-Glove Transit',
    });
  } catch (error) {
    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }
    return next(error);
  }
};

/**
 * @desc    Return supported online payment configuration without exposing secrets
 * @route   GET /api/orders/payment-options
 * @access  Private
 */
export const getPaymentOptions = async (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const razorpayMode = keyId.startsWith('rzp_test_')
    ? 'TEST'
    : keyId.startsWith('rzp_live_')
      ? 'LIVE'
      : keyId
        ? 'UNVERIFIED'
        : null;

  return sendResponse(res, 200, 'Payment options retrieved successfully', {
    currency: PAYMENT_CURRENCY,
    razorpayAvailable: isRazorpayConfigured(),
    razorpayMode,
    upiAvailable: false,
    upiUnavailableReason: razorpayAvailable
      ? 'UPI availability depends on the methods enabled in your Razorpay account.'
      : 'UPI and online checkout are unavailable until Razorpay credentials are configured.',
  });
};

/**
 * @desc    Create new order (supports COD and Razorpay initialization)
 * @route   POST /api/orders
 * @access  Private
 */
export const createOrder = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { shippingAddress } = req.body;
    const requestedMethod = String(req.body.paymentMethod || 'COD').toUpperCase();
    const idempotencyKey = req.get('Idempotency-Key');
    const normalizedPaymentMethod =
      requestedMethod === 'RAZORPAY'
        ? 'Razorpay'
        : ['COD', 'CASH ON DELIVERY'].includes(requestedMethod)
          ? 'Cash on Delivery'
          : null;

    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey || '')) {
      return sendError(res, 400, 'A valid Idempotency-Key header is required.');
    }

    if (!normalizedPaymentMethod) {
      return sendError(res, 400, 'Choose a supported payment method.');
    }

    if (normalizedPaymentMethod === 'Razorpay' && !isRazorpayConfigured()) {
      return sendError(
        res,
        503,
        'Online payment is unavailable because the payment gateway is not configured.'
      );
    }

    const existingOrder = await Order.findOne({
      user: userId,
      checkoutRequestId: idempotencyKey,
    });

    if (existingOrder) {
      if (existingOrder.paymentMethod !== normalizedPaymentMethod) {
        return sendError(
          res,
          409,
          'This checkout request was already used with a different payment method.'
        );
      }
      if (existingOrder.status === 'Cancelled') {
        return sendError(res, 409, 'This checkout order was cancelled. Start a new checkout.');
      }

      if (!existingOrder.isPaid && !existingOrder.stockDeducted) {
        try {
          await reserveOrderInventory(existingOrder);
        } catch (error) {
          if (error.statusCode) {
            return sendError(res, error.statusCode, error.message);
          }
          return next(error);
        }
      }

      if (normalizedPaymentMethod === 'Cash on Delivery') {
        await removeOrderedItemsFromCart(userId, existingOrder.orderItems);
        return sendResponse(res, 200, 'Existing order retrieved successfully', {
          order: existingOrder,
          paymentStatus: 'unpaid',
        });
      }

      if (existingOrder.isPaid) {
        return sendResponse(res, 200, 'Existing paid order retrieved successfully', {
          order: existingOrder,
          paymentStatus: 'paid',
        });
      }

      const gatewayOrderId = existingOrder.paymentResult?.razorpay_order_id;
      if (!gatewayOrderId) {
        return sendError(
          res,
          409,
          'Payment initialization is still processing. Please retry in a moment.'
        );
      }

      return sendResponse(res, 200, 'Existing payment attempt retrieved successfully', {
        order: existingOrder,
        razorpay: {
          orderId: gatewayOrderId,
          amount: Math.round(existingOrder.totalPrice * 100),
          currency: existingOrder.currency,
          keyId: process.env.RAZORPAY_KEY_ID,
        },
      });
    }

    // 1. Validate shipping address
    const addressError = validateShippingAddress(shippingAddress);
    if (addressError) {
      return sendError(res, 400, addressError);
    }

    // 2. Validate user cart
    const cart = await Cart.findOne({ user: userId }).populate('items.product');
    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return sendError(res, 400, 'Your cart is empty. Cannot checkout an empty cart.');
    }

    // 3. Calculate verified server-side totals and validate product availability
    let calculatedTotals;
    try {
      calculatedTotals = await prepareOrderItemsAndTotals(cart.items);
    } catch (prepErr) {
      return sendError(res, prepErr.statusCode || 400, prepErr.message);
    }

    const { orderItems, itemsPrice, shippingPrice, taxPrice, totalPrice } = calculatedTotals;

    // 4. Create the base order record
    const order = await Order.create({
      user: userId,
      checkoutRequestId: idempotencyKey,
      currency: PAYMENT_CURRENCY,
      orderItems,
      shippingAddress: {
        fullName: shippingAddress.fullName.trim(),
        phone: shippingAddress.phone.trim(),
        street: shippingAddress.street.trim(),
        city: shippingAddress.city.trim(),
        state: shippingAddress.state.trim(),
        postalCode: shippingAddress.postalCode.trim(),
        country: shippingAddress.country.trim(),
      },
      paymentMethod: normalizedPaymentMethod,
      itemsPrice,
      shippingPrice,
      taxPrice,
      totalPrice,
      isPaid: false,
      status: 'Pending',
    });

    try {
      await reserveOrderInventory(order);
    } catch (inventoryError) {
      await Order.findByIdAndDelete(order._id);
      if (inventoryError.statusCode) {
        return sendError(res, inventoryError.statusCode, inventoryError.message);
      }
      return next(inventoryError);
    }

    // 5. Handle Cash on Delivery
    if (normalizedPaymentMethod === 'Cash on Delivery') {
      await removeOrderedItemsFromCart(userId, orderItems);

      return sendResponse(res, 201, 'Order placed successfully with Cash on Delivery', {
        order,
        paymentStatus: 'unpaid',
      });
    }

    // 6. Handle Razorpay Payment flow
    if (normalizedPaymentMethod === 'Razorpay') {
      const razorpay = getRazorpayInstance();
      const options = {
        amount: Math.round(totalPrice * 100),
        currency: PAYMENT_CURRENCY,
        receipt: `receipt_${order._id.toString().slice(-8)}`,
        notes: {
          orderId: order._id.toString(),
          userId: userId.toString(),
        },
      };

      try {
        const razorpayOrder = await razorpay.orders.create(options);
        if (
          razorpayOrder.amount !== options.amount ||
          razorpayOrder.currency !== PAYMENT_CURRENCY
        ) {
          throw new Error('The payment gateway returned an unexpected amount or currency.');
        }

        // Store razorpay_order_id in order paymentResult
        order.paymentResult = {
          razorpay_order_id: razorpayOrder.id,
          status: 'created',
        };
        await order.save();

        return sendResponse(res, 201, 'Razorpay order initialized', {
          order,
          razorpay: {
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
            mode: process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_')
              ? 'TEST'
              : process.env.RAZORPAY_KEY_ID.startsWith('rzp_live_')
                ? 'LIVE'
                : 'UNVERIFIED',
          },
        });
      } catch (rpError) {
        await restoreInventory(orderItems);
        await Order.findByIdAndDelete(order._id);
        return sendError(
          res,
          502,
          'Unable to initialize the online payment. Your cart has not been cleared; please retry.'
        );
      }
    }
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify Razorpay payment signature and complete order
 * @route   POST /api/orders/:id/verify-payment
 * @access  Private
 */
export const verifyPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid order ID');
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return sendError(res, 400, 'Missing required payment verification parameters.');
    }

    const order = await Order.findById(id);
    if (!order) {
      return sendError(res, 404, 'Order not found');
    }

    if (order.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return sendError(res, 403, 'Unauthorized access to this order.');
    }

    if (order.paymentMethod !== 'Razorpay') {
      return sendError(res, 400, 'This order does not use online payment.');
    }

    if (order.status === 'Cancelled') {
      return sendError(res, 409, 'This order has been cancelled.');
    }

    if (order.isPaid) {
      await removeOrderedItemsFromCart(order.user, order.orderItems);
      return sendResponse(res, 200, 'Order is already marked as paid', {
        order,
        paymentStatus: 'paid',
      });
    }

    if (!isRazorpayConfigured()) {
      return sendError(res, 503, 'Online payment verification is unavailable.');
    }

    const storedGatewayOrderId = order.paymentResult?.razorpay_order_id;
    if (!storedGatewayOrderId || razorpay_order_id !== storedGatewayOrderId) {
      return sendError(res, 400, 'Payment does not match this order.');
    }

    const isValid = verifyRazorpaySignature(
      storedGatewayOrderId,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isValid) {
      return sendError(res, 400, 'Payment verification failed: invalid signature.');
    }

    let payment;
    try {
      payment = await getRazorpayInstance().payments.fetch(razorpay_payment_id);
    } catch (error) {
      console.error('Unable to verify payment with the gateway:', error.message);
      return sendError(res, 502, 'The payment provider could not confirm this payment. Please retry.');
    }

    const expectedAmount = Math.round(order.totalPrice * 100);
    if (
      payment.order_id !== storedGatewayOrderId ||
      payment.amount !== expectedAmount ||
      payment.currency !== order.currency
    ) {
      return sendError(res, 400, 'The confirmed payment amount or currency does not match this order.');
    }

    if (payment.status !== 'captured') {
      return sendError(res, 409, 'The payment has not been captured. Please retry or choose another method.');
    }

    order.isPaid = true;
    order.paidAt = new Date();
    order.status = 'Processing';
    order.stockDeducted = false;
    order.paymentResult = {
      id: razorpay_payment_id,
      status: payment.status,
      razorpay_order_id,
      razorpay_signature,
      update_time: new Date().toISOString(),
    };

    await order.save();
    await removeOrderedItemsFromCart(order.user, order.orderItems);

    return sendResponse(res, 200, 'Payment verified and order finalized successfully', {
      order,
      paymentStatus: 'paid',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get order by ID
 * @route   GET /api/orders/:id
 * @access  Private
 */
export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid order ID format');
    }

    const order = await Order.findById(id).populate('user', 'name email');
    if (!order) {
      return sendError(res, 404, 'Order not found');
    }

    // Ensure only the order creator or an admin can view the order
    const orderUserId = order.user?._id
      ? order.user._id.toString()
      : order.user
      ? order.user.toString()
      : null;

    if (orderUserId !== req.user._id.toString() && req.user.role !== 'admin') {
      return sendError(res, 403, 'Not authorized to view this order');
    }

    return sendResponse(res, 200, 'Order details retrieved successfully', order);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged in user orders
 * @route   GET /api/orders/myorders
 * @access  Private
 */
export const getMyOrders = async (req, res, next) => {
  try {
    const { status, page, limit } = req.query;
    const filter = { user: req.user._id };

    const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    if (status && validStatuses.includes(status)) {
      filter.status = status;
    }

    if (page || limit) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
      const skip = (pageNum - 1) * limitNum;

      const total = await Order.countDocuments(filter);
      const orders = await Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

      return sendResponse(res, 200, 'User orders retrieved successfully', orders, {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      });
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    return sendResponse(res, 200, 'User orders retrieved successfully', orders);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all orders (Admin only)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
export const getAllOrders = async (req, res, next) => {
  try {
    const { status, page, limit } = req.query;
    const filter = {};

    const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    if (status && validStatuses.includes(status)) {
      filter.status = status;
    }

    if (page || limit) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
      const skip = (pageNum - 1) * limitNum;

      const total = await Order.countDocuments(filter);
      const orders = await Order.find(filter)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum);

      return sendResponse(res, 200, 'All orders retrieved successfully', orders, {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      });
    }

    const orders = await Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 });
    return sendResponse(res, 200, 'All orders retrieved successfully', orders);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid order ID format');
    }

    const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    if (!status || !validStatuses.includes(status)) {
      return sendError(res, 400, `Status must be one of: ${validStatuses.join(', ')}`);
    }

    const order = await Order.findById(id);
    if (!order) {
      return sendError(res, 404, 'Order not found');
    }

    // Only pending orders can be cancelled because later states may already be fulfilled.
    if (status === 'Cancelled' && order.status !== 'Cancelled') {
      if (order.status !== 'Pending') {
        return sendError(res, 400, 'Only pending orders can be cancelled.');
      }
      if (order.stockDeducted) {
        await restoreInventory(order.orderItems);
        order.stockDeducted = false;
      }
    }

    order.status = status;
    if (status === 'Delivered') {
      order.deliveredAt = new Date();
      order.stockDeducted = false;
      // For Cash on Delivery, mark as paid upon delivery
      if (order.paymentMethod === 'Cash on Delivery' || order.paymentMethod === 'COD') {
        order.isPaid = true;
        order.paidAt = order.paidAt || new Date();
      }
    }

    await order.save();

    return sendResponse(res, 200, 'Order status updated successfully', order);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Cancel order (Customer can cancel their own Pending order)
 * @route   PUT /api/orders/:id/cancel
 * @access  Private
 */
export const cancelMyOrder = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid order ID format');
    }

    const order = await Order.findById(id);
    if (!order) {
      return sendError(res, 404, 'Order not found');
    }

    const orderUserId = order.user?._id
      ? order.user._id.toString()
      : order.user
      ? order.user.toString()
      : null;

    if (orderUserId !== req.user._id.toString() && req.user.role !== 'admin') {
      return sendError(res, 403, 'Not authorized to cancel this order');
    }

    if (order.status !== 'Pending') {
      return sendError(
        res,
        400,
        `Cannot cancel an order with status '${order.status}'. Only 'Pending' orders can be cancelled.`
      );
    }

    if (order.stockDeducted) {
      await restoreInventory(order.orderItems);
      order.stockDeducted = false;
    }

    if (order.paymentMethod === 'Razorpay' && order.paymentResult) {
      order.paymentResult.status = 'cancelled';
    }

    order.status = 'Cancelled';
    await order.save();

    return sendResponse(res, 200, 'Order cancelled successfully', order);
  } catch (error) {
    next(error);
  }
};
