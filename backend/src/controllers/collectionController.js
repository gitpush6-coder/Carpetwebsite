import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import { sendError, sendResponse } from '../utils/apiResponse.js';

const makeSlug = (value) => value
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const validateProductIds = async (value) => {
  if (!Array.isArray(value)) return { error: 'Products must be provided as an array.' };
  const ids = [...new Set(value.map((id) => String(id)))];
  if (ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return { error: 'One or more product IDs are invalid.' };
  }
  const count = ids.length ? await Product.countDocuments({ _id: { $in: ids } }) : 0;
  if (count !== ids.length) return { error: 'One or more selected products no longer exist.' };
  return { ids };
};

const getCollectionData = (query) => query
  .populate('products', 'name image price dimensions isActive')
  .lean();

export const getPublicCollections = async (req, res, next) => {
  try {
    const collections = await Collection.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .populate({
        path: 'products',
        select: 'name image price dimensions slug',
        match: { isActive: true },
      })
      .lean();
    return sendResponse(res, 200, 'Collections retrieved successfully.', collections);
  } catch (error) {
    next(error);
  }
};

export const getAdminCollections = async (req, res, next) => {
  try {
    const collections = await getCollectionData(
      Collection.find({}).sort({ sortOrder: 1, name: 1 })
    );
    return sendResponse(res, 200, 'Admin collections retrieved successfully.', collections);
  } catch (error) {
    next(error);
  }
};

export const createCollection = async (req, res, next) => {
  try {
    const { name, slug, description = '', image = '', products = [], isFeatured = false, isActive = true, sortOrder = 0 } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      return sendError(res, 400, 'Collection name is required and must be at most 100 characters.');
    }
    if (typeof description !== 'string' || description.length > 1000) {
      return sendError(res, 400, 'Collection description cannot exceed 1000 characters.');
    }
    if (typeof image !== 'string') return sendError(res, 400, 'Image URL must be a string.');
    if (typeof isFeatured !== 'boolean' || typeof isActive !== 'boolean') {
      return sendError(res, 400, 'Featured and active flags must be booleans.');
    }
    const finalSlug = typeof slug === 'string' && slug.trim() ? makeSlug(slug) : makeSlug(name);
    if (!finalSlug) return sendError(res, 400, 'A valid collection slug is required.');
    const duplicate = await Collection.findOne({ slug: finalSlug }).select('_id');
    if (duplicate) return sendError(res, 409, 'A collection with this slug already exists.');

    const productResult = await validateProductIds(products);
    if (productResult.error) return sendError(res, 400, productResult.error);
    const order = Number(sortOrder);
    if (!Number.isInteger(order) || order < 0) return sendError(res, 400, 'Sort order must be a non-negative whole number.');

    const collection = await Collection.create({
      name: name.trim(),
      slug: finalSlug,
      description: description.trim(),
      image: image.trim(),
      products: productResult.ids,
      isFeatured: Boolean(isFeatured),
      isActive: Boolean(isActive),
      sortOrder: order,
    });
    const result = await getCollectionData(Collection.findById(collection._id));
    return sendResponse(res, 201, 'Collection created successfully.', result);
  } catch (error) {
    next(error);
  }
};

export const updateCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return sendError(res, 400, 'Invalid collection ID.');
    const updates = {};

    if (req.body.name !== undefined) {
      if (typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 100) {
        return sendError(res, 400, 'Collection name is required and must be at most 100 characters.');
      }
      updates.name = req.body.name.trim();
    }
    if (req.body.slug !== undefined) {
      if (typeof req.body.slug !== 'string' || !req.body.slug.trim()) return sendError(res, 400, 'Collection slug cannot be empty.');
      updates.slug = makeSlug(req.body.slug);
      if (!updates.slug) return sendError(res, 400, 'A valid collection slug is required.');
    }
    if (req.body.description !== undefined) {
      if (typeof req.body.description !== 'string' || req.body.description.length > 1000) {
        return sendError(res, 400, 'Collection description cannot exceed 1000 characters.');
      }
      updates.description = req.body.description.trim();
    }
    if (req.body.image !== undefined) {
      if (typeof req.body.image !== 'string') return sendError(res, 400, 'Image URL must be a string.');
      updates.image = req.body.image.trim();
    }
    if (req.body.products !== undefined) {
      const productResult = await validateProductIds(req.body.products);
      if (productResult.error) return sendError(res, 400, productResult.error);
      updates.products = productResult.ids;
    }
    for (const flag of ['isFeatured', 'isActive']) {
      if (req.body[flag] !== undefined) {
        if (typeof req.body[flag] !== 'boolean') return sendError(res, 400, `${flag} must be a boolean.`);
        updates[flag] = req.body[flag];
      }
    }
    if (req.body.sortOrder !== undefined) {
      const order = Number(req.body.sortOrder);
      if (!Number.isInteger(order) || order < 0) return sendError(res, 400, 'Sort order must be a non-negative whole number.');
      updates.sortOrder = order;
    }
    if (!Object.keys(updates).length) return sendError(res, 400, 'Provide at least one collection field to update.');

    const collection = await Collection.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!collection) return sendError(res, 404, 'Collection not found.');
    const result = await getCollectionData(Collection.findById(collection._id));
    return sendResponse(res, 200, 'Collection updated successfully.', result);
  } catch (error) {
    if (error.code === 11000) return sendError(res, 409, 'A collection with this slug already exists.');
    next(error);
  }
};

export const deleteCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return sendError(res, 400, 'Invalid collection ID.');
    const collection = await Collection.findByIdAndDelete(id).select('_id');
    if (!collection) return sendError(res, 404, 'Collection not found.');
    return sendResponse(res, 200, 'Collection deleted successfully.', { id: collection._id });
  } catch (error) {
    next(error);
  }
};
