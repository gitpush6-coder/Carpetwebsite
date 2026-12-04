import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

/**
 * Format cart document and compute live pricing from current Product data
 * Filters out items whose products no longer exist in the database
 */
const formatCartResponse = (cart) => {
  if (!cart || !Array.isArray(cart.items)) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
    };
  }

  let subtotal = 0;
  let totalItemsCount = 0;

  const validItems = [];

  for (const item of cart.items) {
    if (!item.product) {
      // Product was deleted from catalog
      continue;
    }

    const product = item.product;
    const currentPrice = typeof product.price === 'number' ? product.price : 0;
    const quantity = item.quantity || 1;
    const itemTotal = currentPrice * quantity;

    subtotal += itemTotal;
    totalItemsCount += quantity;

    validItems.push({
      productId: product._id,
      name: product.name,
      image: product.image,
      dimensions: product.dimensions || '',
      category: product.categorySlug || '',
      origin: product.origin || '',
      price: currentPrice,
      originalPrice: product.originalPrice || null,
      stock: product.stock !== undefined ? product.stock : 1,
      quantity,
      itemTotal,
    });
  }

  return {
    items: validItems,
    itemCount: totalItemsCount,
    subtotal: Math.round(subtotal * 100) / 100,
  };
};

/**
 * @desc    Get current user's shopping cart
 * @route   GET /api/cart
 * @access  Private
 */
export const getCart = async (req, res, next) => {
  try {
    const userId = req.user._id;

    let cart = await Cart.findOne({ user: userId }).populate({
      path: 'items.product',
      select: 'name image price originalPrice stock dimensions categorySlug origin',
    });

    if (!cart) {
      cart = await Cart.create({ user: userId, items: [] });
    }

    const formatted = formatCartResponse(cart);
    return sendResponse(res, 200, 'Cart retrieved successfully', formatted);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add item to cart or increment quantity if exists
 * @route   POST /api/cart
 * @access  Private
 */
export const addToCart = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { productId, quantity = 1 } = req.body;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return sendError(res, 400, 'A valid productId is required');
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      return sendError(res, 400, 'Quantity must be at least 1');
    }

    // Verify product exists and check stock availability
    const product = await Product.findById(productId);
    if (!product) {
      return sendError(res, 404, 'Product not found in catalog');
    }

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = await Cart.create({ user: userId, items: [] });
    }

    const existingIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId.toString()
    );

    const currentQtyInCart = existingIndex > -1 ? cart.items[existingIndex].quantity : 0;
    const requestedTotalQty = currentQtyInCart + parsedQty;

    if (product.stock !== undefined && requestedTotalQty > product.stock) {
      return sendError(
        res,
        400,
        `Cannot add ${parsedQty} more. Only ${product.stock} units available in stock (${currentQtyInCart} already in cart).`
      );
    }

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity = requestedTotalQty;
    } else {
      cart.items.push({ product: productId, quantity: parsedQty });
    }

    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate({
      path: 'items.product',
      select: 'name image price originalPrice stock dimensions categorySlug origin',
    });

    const formatted = formatCartResponse(populatedCart);
    return sendResponse(res, 200, 'Item added to cart successfully', formatted);
  } catch (error) {
    next(error);
  }
};

/**
 * Merge a guest cart into the authenticated user's cart as one validated update.
 * The existing server cart is preserved and quantities are combined.
 */
export const mergeGuestCart = async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length > 100) {
      return sendError(res, 400, 'Cart items must be an array of at most 100 entries.');
    }

    const incomingQuantities = new Map();
    for (const item of items) {
      if (!item?.productId || !mongoose.Types.ObjectId.isValid(item.productId)) {
        return sendError(res, 400, 'Every cart item must include a valid productId.');
      }

      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return sendError(res, 400, 'Every cart quantity must be a positive whole number.');
      }

      const productId = String(item.productId);
      incomingQuantities.set(
        productId,
        (incomingQuantities.get(productId) || 0) + quantity
      );
    }

    const productIds = [...incomingQuantities.keys()];
    const products = productIds.length
      ? await Product.find({ _id: { $in: productIds } })
      : [];
    const productsById = new Map(products.map((product) => [product._id.toString(), product]));
    let cart = await Cart.findOne({ user: req.user._id });
    const mergedQuantities = new Map();

    for (const item of cart?.items || []) {
      const productId = item.product.toString();
      mergedQuantities.set(
        productId,
        (mergedQuantities.get(productId) || 0) + item.quantity
      );
    }

    for (const [productId, quantity] of incomingQuantities) {
      const product = productsById.get(productId);
      if (!product) {
        return sendError(res, 404, 'A guest cart item is no longer available.');
      }

      const existingQuantity = mergedQuantities.get(productId) || 0;

      if (existingQuantity + quantity > product.stock) {
        return sendError(
          res,
          400,
          `Only ${product.stock} units of '${product.name}' are available.`
        );
      }
      mergedQuantities.set(productId, existingQuantity + quantity);
    }

    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    cart.items = [...mergedQuantities].map(([product, quantity]) => ({
      product,
      quantity,
    }));

    await cart.save();
    const populatedCart = await Cart.findById(cart._id).populate({
      path: 'items.product',
      select: 'name image price originalPrice stock dimensions categorySlug origin',
    });

    return sendResponse(
      res,
      200,
      'Guest cart merged successfully',
      formatCartResponse(populatedCart)
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update specific item quantity in cart
 * @route   PUT /api/cart/:productId
 * @access  Private
 */
export const updateCartItem = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { productId } = req.params;
    const { quantity } = req.body;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return sendError(res, 400, 'Invalid productId format');
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty)) {
      return sendError(res, 400, 'Quantity must be a valid number');
    }

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return sendError(res, 404, 'Cart not found');
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId.toString()
    );

    if (itemIndex === -1) {
      return sendError(res, 404, 'Item not found in cart');
    }

    // If quantity <= 0, remove item from cart
    if (parsedQty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      // Validate available stock
      const product = await Product.findById(productId);
      if (!product) {
        return sendError(res, 404, 'Product is no longer available in the catalog');
      }
      if (product.stock !== undefined && parsedQty > product.stock) {
        return sendError(
          res,
          400,
          `Cannot set quantity to ${parsedQty}. Only ${product.stock} units available in stock.`
        );
      }
      cart.items[itemIndex].quantity = parsedQty;
    }

    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate({
      path: 'items.product',
      select: 'name image price originalPrice stock dimensions categorySlug origin',
    });

    const formatted = formatCartResponse(populatedCart);
    return sendResponse(res, 200, 'Cart item updated successfully', formatted);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Remove an item from cart
 * @route   DELETE /api/cart/:productId
 * @access  Private
 */
export const removeCartItem = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { productId } = req.params;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return sendError(res, 400, 'Invalid productId format');
    }

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return sendError(res, 404, 'Cart not found');
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId.toString()
    );

    if (cart.items.length === initialLength) {
      return sendError(res, 404, 'Item not found in cart');
    }

    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate({
      path: 'items.product',
      select: 'name image price originalPrice stock dimensions categorySlug origin',
    });

    const formatted = formatCartResponse(populatedCart);
    return sendResponse(res, 200, 'Item removed from cart', formatted);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear all items in current user's cart
 * @route   DELETE /api/cart
 * @access  Private
 */
export const clearCart = async (req, res, next) => {
  try {
    const userId = req.user._id;

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = await Cart.create({ user: userId, items: [] });
    } else {
      cart.items = [];
      await cart.save();
    }

    return sendResponse(res, 200, 'Cart cleared successfully', {
      items: [],
      itemCount: 0,
      subtotal: 0,
    });
  } catch (error) {
    next(error);
  }
};
