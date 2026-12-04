import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

/**
 * @desc    Fetch all products with optional pagination, search, category & price filters, and sorting
 * @route   GET /api/products
 * @access  Public
 */
export const getProducts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 12,
      search,
      category,
      minPrice,
      maxPrice,
      sort,
      featured,
      activeOnly,
    } = req.query;

    const query = {};

    if (activeOnly === 'true') query.isActive = true;

    if (featured === 'true') {
      query.isFeatured = true;
    } else if (featured === 'false') {
      query.isFeatured = false;
    }

    // 1. Search filter across product name, description, material, and origin
    if (search && typeof search === 'string' && search.trim()) {
      const sanitizedSearch = search.trim();
      query.$or = [
        { name: { $regex: sanitizedSearch, $options: 'i' } },
        { description: { $regex: sanitizedSearch, $options: 'i' } },
        { material: { $regex: sanitizedSearch, $options: 'i' } },
        { origin: { $regex: sanitizedSearch, $options: 'i' } },
      ];
    }

    // 2. Category filter (by slug or ObjectId)
    if (category && typeof category === 'string' && category.trim() && category.trim().toLowerCase() !== 'all') {
      const catVal = category.trim();
      if (mongoose.Types.ObjectId.isValid(catVal)) {
        query.category = catVal;
      } else {
        query.categorySlug = catVal.toLowerCase();
      }
    }

    // 3. Minimum and maximum price filtering
    const priceFilter = {};
    if (minPrice !== undefined && minPrice !== '') {
      const parsedMin = Number(minPrice);
      if (!isNaN(parsedMin) && parsedMin >= 0) {
        priceFilter.$gte = parsedMin;
      }
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const parsedMax = Number(maxPrice);
      if (!isNaN(parsedMax) && parsedMax >= 0) {
        priceFilter.$lte = parsedMax;
      }
    }
    if (Object.keys(priceFilter).length > 0) {
      query.price = priceFilter;
    }

    // 4. Sorting options: price, rating, newest, name
    let sortOption = { createdAt: -1 }; // default newest
    if (sort) {
      switch (sort.toLowerCase()) {
        case 'price-asc':
        case 'price_low':
        case 'price':
          sortOption = { price: 1 };
          break;
        case 'price-desc':
        case 'price_high':
          sortOption = { price: -1 };
          break;
        case 'rating':
        case 'rating-desc':
          sortOption = { rating: -1 };
          break;
        case 'name':
        case 'name-asc':
          sortOption = { name: 1 };
          break;
        case 'name-desc':
          sortOption = { name: -1 };
          break;
        case 'newest':
        case 'latest':
          sortOption = { createdAt: -1 };
          break;
        case 'oldest':
          sortOption = { createdAt: 1 };
          break;
        default:
          sortOption = { createdAt: -1 };
      }
    }

    // 5. Pagination handling
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    // Execute count & find concurrently
    const [total, products] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .populate('category', 'name slug')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const totalPages = Math.ceil(total / limitNum) || (total === 0 ? 0 : 1);

    return sendResponse(
      res,
      200,
      'Products retrieved successfully',
      products,
      {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
      }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Fetch single product by MongoDB ObjectId
 * @route   GET /api/products/:id
 * @access  Public
 */
export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = mongoose.Types.ObjectId.isValid(id)
      ? await Product.findById(id).populate('category', 'name slug description')
      : await Product.findOne({ slug: id.toLowerCase() }).populate('category', 'name slug description');

    if (!product) {
      return sendError(res, 404, 'Product not found');
    }

    return sendResponse(res, 200, 'Product details retrieved successfully', product);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new product
 * @route   POST /api/products
 * @access  Private/Admin
 */
export const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      category,
      categorySlug,
      price,
      originalPrice,
      rating,
      reviewsCount,
      isFeatured,
      isNewArrival,
      origin,
      knotDensity,
      material,
      dimensions,
      leadTime,
      stock,
      isActive,
      image,
      gallery,
      description,
      careInstructions,
    } = req.body;

    // 1. Validate required fields
    if (!name || typeof name !== 'string' || !name.trim()) {
      return sendError(res, 400, 'Carpet title is required');
    }

    if (price === undefined || price === null || isNaN(Number(price)) || Number(price) < 0) {
      return sendError(res, 400, 'A valid positive price is required');
    }

    if (!image || typeof image !== 'string' || !image.trim()) {
      return sendError(res, 400, 'Primary display image URL is required');
    }

    if (!description || typeof description !== 'string' || !description.trim()) {
      return sendError(res, 400, 'Product description is required');
    }

    // 2. Validate and resolve category
    let resolvedCategory = null;
    let resolvedCategorySlug = categorySlug ? categorySlug.trim().toLowerCase() : '';

    if (category) {
      if (mongoose.Types.ObjectId.isValid(category)) {
        const foundCategory = await Category.findById(category);
        if (foundCategory) {
          resolvedCategory = foundCategory._id;
          if (!resolvedCategorySlug) resolvedCategorySlug = foundCategory.slug;
        }
      } else if (typeof category === 'string') {
        const foundCategory = await Category.findOne({
          $or: [{ slug: category.toLowerCase() }, { name: category }],
        });
        if (foundCategory) {
          resolvedCategory = foundCategory._id;
          if (!resolvedCategorySlug) resolvedCategorySlug = foundCategory.slug;
        }
      }
    } else if (resolvedCategorySlug) {
      const foundCategory = await Category.findOne({ slug: resolvedCategorySlug });
      if (foundCategory) {
        resolvedCategory = foundCategory._id;
        resolvedCategorySlug = foundCategory.slug;
      }
    }

    if (!resolvedCategory) {
      return sendError(res, 400, 'A valid category reference is required');
    }

    if (!resolvedCategorySlug) {
      resolvedCategorySlug = 'curated-rugs';
    }

    // 3. Assemble and create new product
    const newProduct = await Product.create({
      name: name.trim(),
      category: resolvedCategory,
      categorySlug: resolvedCategorySlug,
      price: Number(price),
      originalPrice: originalPrice !== undefined && originalPrice !== null ? Number(originalPrice) : null,
      rating: rating !== undefined ? Math.min(5, Math.max(1, Number(rating))) : 5.0,
      reviewsCount: reviewsCount !== undefined ? Math.max(0, Number(reviewsCount)) : 0,
      isFeatured: Boolean(isFeatured),
      isNewArrival: Boolean(isNewArrival),
      origin: origin ? origin.trim() : 'Artisanal Atelier',
      knotDensity: knotDensity ? knotDensity.trim() : '',
      material: material ? material.trim() : '',
      dimensions: dimensions ? dimensions.trim() : '',
      leadTime: leadTime ? leadTime.trim() : 'In Stock - Ready to Ship',
      stock: stock !== undefined ? Math.max(0, Number(stock)) : 1,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      image: image.trim(),
      gallery: Array.isArray(gallery) ? gallery : [],
      description: description.trim(),
      careInstructions: careInstructions ? careInstructions.trim() : undefined,
    });

    const populatedProduct = await Product.findById(newProduct._id).populate('category', 'name slug');

    return sendResponse(res, 201, 'Product created successfully', populatedProduct);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing product
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid product ID format');
    }

    const product = await Product.findById(id);
    if (!product) {
      return sendError(res, 404, 'Product not found');
    }

    const updates = { ...req.body };

    // Validate category update if provided
    if (updates.category) {
      if (mongoose.Types.ObjectId.isValid(updates.category)) {
        const foundCat = await Category.findById(updates.category);
        if (!foundCat) {
          return sendError(res, 400, 'Referenced category does not exist');
        }
        updates.category = foundCat._id;
        if (!updates.categorySlug) updates.categorySlug = foundCat.slug;
      } else if (typeof updates.category === 'string') {
        const foundCat = await Category.findOne({
          $or: [{ slug: updates.category.toLowerCase() }, { name: updates.category }],
        });
        if (!foundCat) {
          return sendError(res, 400, 'Referenced category does not exist');
        }
        updates.category = foundCat._id;
        if (!updates.categorySlug) updates.categorySlug = foundCat.slug;
      }
    } else if (updates.categorySlug) {
      const normalizedSlug = String(updates.categorySlug).trim().toLowerCase();
      const foundCat = await Category.findOne({ slug: normalizedSlug });
      if (!foundCat) {
        return sendError(res, 400, 'Referenced category does not exist');
      }
      updates.category = foundCat._id;
      updates.categorySlug = foundCat.slug;
    }

    // Validate numeric fields if updated
    if (updates.price !== undefined) {
      const parsedPrice = Number(updates.price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return sendError(res, 400, 'Price must be a valid positive number');
      }
      updates.price = parsedPrice;
    }

    if (updates.stock !== undefined) {
      const parsedStock = Number(updates.stock);
      if (isNaN(parsedStock) || parsedStock < 0) {
        return sendError(res, 400, 'Stock must be a non-negative number');
      }
      updates.stock = parsedStock;
    }

    if (updates.name !== undefined) {
      if (typeof updates.name !== 'string' || !updates.name.trim()) {
        return sendError(res, 400, 'Product name cannot be empty');
      }
      updates.name = updates.name.trim();
    }

    const updatedProduct = await Product.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('category', 'name slug');

    return sendResponse(res, 200, 'Product updated successfully', updatedProduct);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a product
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid product ID format');
    }

    const product = await Product.findById(id);
    if (!product) {
      return sendError(res, 404, 'Product not found');
    }

    await Product.findByIdAndDelete(id);

    return sendResponse(res, 200, 'Product deleted successfully', { id });
  } catch (error) {
    next(error);
  }
};
