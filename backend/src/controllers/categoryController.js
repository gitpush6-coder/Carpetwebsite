import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

/**
 * Generate a clean URL-friendly slug
 * @param {string} text
 * @returns {string}
 */
const generateSlug = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/[^\w-]+/g, '') // Remove all non-word chars except -
    .replace(/--+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start
    .replace(/-+$/, ''); // Trim - from end
};

/**
 * @desc    Fetch all categories with product counts and sorting
 * @route   GET /api/categories
 * @access  Public
 */
export const getCategories = async (req, res, next) => {
  try {
    const { sort, includeInactive, page, limit } = req.query;

    const query = {};
    if (includeInactive !== 'true') {
      query.isActive = true;
    }

    // Sorting by name or newest
    let sortOption = { name: 1 }; // default alphabetical
    if (sort) {
      switch (sort.toLowerCase()) {
        case 'newest':
        case 'latest':
          sortOption = { createdAt: -1 };
          break;
        case 'oldest':
          sortOption = { createdAt: 1 };
          break;
        case 'name-desc':
          sortOption = { name: -1 };
          break;
        case 'name':
        case 'name-asc':
        default:
          sortOption = { name: 1 };
      }
    }

    // Pagination if specified
    const hasPagination = page !== undefined || limit !== undefined;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [total, categories] = await Promise.all([
      Category.countDocuments(query),
      hasPagination
        ? Category.find(query).sort(sortOption).skip(skip).limit(limitNum).lean()
        : Category.find(query).sort(sortOption).lean(),
    ]);

    // Aggregate product counts for these categories
    const categoryIds = categories.map((c) => c._id);
    const productCounts = await Product.aggregate([
      { $match: { category: { $in: categoryIds } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    productCounts.forEach((pc) => {
      countMap[pc._id.toString()] = pc.count;
    });

    const categoriesWithCount = categories.map((cat) => ({
      ...cat,
      productCount: countMap[cat._id.toString()] || 0,
      itemCountText: cat.itemCountText || `${countMap[cat._id.toString()] || 0} Designs`,
    }));

    const meta = hasPagination
      ? {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || (total === 0 ? 0 : 1),
        }
      : { total };

    return sendResponse(res, 200, 'Categories retrieved successfully', categoriesWithCount, meta);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Fetch single category by MongoDB ObjectId or Slug
 * @route   GET /api/categories/:identifier
 * @access  Public
 */
export const getCategoryByIdOrSlug = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
      return sendError(res, 400, 'Category identifier is required');
    }

    const cleanIdentifier = identifier.trim();
    let category = null;

    if (mongoose.Types.ObjectId.isValid(cleanIdentifier)) {
      category = await Category.findById(cleanIdentifier).lean();
    }

    if (!category) {
      category = await Category.findOne({ slug: cleanIdentifier.toLowerCase() }).lean();
    }

    if (!category) {
      return sendError(res, 404, 'Category not found');
    }

    // Attach real product count
    const productCount = await Product.countDocuments({ category: category._id });

    return sendResponse(res, 200, 'Category details retrieved successfully', {
      ...category,
      productCount,
      itemCountText: category.itemCountText || `${productCount} Designs`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new category
 * @route   POST /api/categories
 * @access  Private/Admin
 */
export const createCategory = async (req, res, next) => {
  try {
    const { name, slug, description, image, itemCountText, isActive } = req.body;

    // Validate name
    if (!name || typeof name !== 'string' || !name.trim()) {
      return sendError(res, 400, 'Category name is required');
    }

    const trimmedName = name.trim();
    if (trimmedName.length > 80) {
      return sendError(res, 400, 'Category name cannot exceed 80 characters');
    }

    // Generate or clean slug
    const finalSlug = slug && typeof slug === 'string' && slug.trim()
      ? generateSlug(slug)
      : generateSlug(trimmedName);

    if (!finalSlug) {
      return sendError(res, 400, 'Unable to generate valid slug from category name');
    }

    // Check duplicate name or slug
    const existing = await Category.findOne({
      $or: [
        { name: { $regex: `^${trimmedName}$`, $options: 'i' } },
        { slug: finalSlug },
      ],
    });

    if (existing) {
      if (existing.name.toLowerCase() === trimmedName.toLowerCase()) {
        return sendError(res, 400, 'A category with this name already exists');
      }
      return sendError(res, 400, 'A category with this slug already exists');
    }

    const newCategory = await Category.create({
      name: trimmedName,
      slug: finalSlug,
      description: description ? description.trim() : '',
      image: image ? image.trim() : '',
      itemCountText: itemCountText ? itemCountText.trim() : '',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return sendResponse(res, 201, 'Category created successfully', {
      ...newCategory.toObject(),
      productCount: 0,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a category
 * @route   PUT /api/categories/:id
 * @access  Private/Admin
 */
export const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid category ID format');
    }

    const category = await Category.findById(id);
    if (!category) {
      return sendError(res, 404, 'Category not found');
    }

    const { name, slug, description, image, itemCountText, isActive } = req.body;
    const updates = {};

    let nameChanged = false;
    let oldSlug = category.slug;
    let newSlug = oldSlug;

    // Check name update and duplicate
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return sendError(res, 400, 'Category name cannot be empty');
      }
      const trimmedName = name.trim();
      if (trimmedName.length > 80) {
        return sendError(res, 400, 'Category name cannot exceed 80 characters');
      }

      // Check if duplicate with other category
      const duplicateName = await Category.findOne({
        _id: { $ne: id },
        name: { $regex: `^${trimmedName}$`, $options: 'i' },
      });
      if (duplicateName) {
        return sendError(res, 400, 'Another category with this name already exists');
      }

      updates.name = trimmedName;
      if (trimmedName.toLowerCase() !== category.name.toLowerCase()) {
        nameChanged = true;
      }
    }

    // Slug calculation
    if (slug !== undefined) {
      if (typeof slug === 'string' && slug.trim()) {
        newSlug = generateSlug(slug);
      }
    } else if (nameChanged) {
      newSlug = generateSlug(updates.name);
    }

    if (newSlug !== oldSlug) {
      const duplicateSlug = await Category.findOne({
        _id: { $ne: id },
        slug: newSlug,
      });
      if (duplicateSlug) {
        return sendError(res, 400, 'Another category with this slug already exists');
      }
      updates.slug = newSlug;
    }

    if (description !== undefined) updates.description = description.trim();
    if (image !== undefined) updates.image = image.trim();
    if (itemCountText !== undefined) updates.itemCountText = itemCountText.trim();
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    const updatedCategory = await Category.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    // If slug changed, keep product categorySlug in sync
    if (updates.slug && updates.slug !== oldSlug) {
      await Product.updateMany(
        { category: category._id },
        { $set: { categorySlug: updates.slug } }
      );
    }

    const productCount = await Product.countDocuments({ category: category._id });

    return sendResponse(res, 200, 'Category updated successfully', {
      ...updatedCategory,
      productCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a category
 * @route   DELETE /api/categories/:id
 * @access  Private/Admin
 */
export const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 400, 'Invalid category ID format');
    }

    const category = await Category.findById(id);
    if (!category) {
      return sendError(res, 404, 'Category not found');
    }

    // Check whether products are assigned to this category
    const assignedProductsCount = await Product.countDocuments({ category: id });
    if (assignedProductsCount > 0) {
      return sendError(
        res,
        409,
        `Cannot delete category '${category.name}'. It is currently assigned to ${assignedProductsCount} product(s). Please reassign or delete those products first.`
      );
    }

    await Category.findByIdAndDelete(id);

    return sendResponse(res, 200, 'Category deleted successfully', { id });
  } catch (error) {
    next(error);
  }
};
