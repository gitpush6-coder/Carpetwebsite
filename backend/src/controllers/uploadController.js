import mongoose from 'mongoose';
import crypto from 'node:crypto';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import MediaAsset from '../models/MediaAsset.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import StorefrontContent from '../models/StorefrontContent.js';
import Order from '../models/Order.js';
import { sendResponse, sendError } from '../utils/apiResponse.js';

const MEDIA_FOLDERS = ['products', 'categories', 'collections', 'banners'];
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'media' });
const publicUrl = (req, id) => `${(process.env.MEDIA_PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '')}/api/upload/${id}`;
const filenameFor = (name, type) => {
  const extension = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' })[type];
  const base = path.basename(String(name || 'image'), path.extname(String(name || '')))
    .normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180) || 'image';
  return `${base}${extension}`;
};
const folderFrom = (value) => {
  const parts = String(value || 'products').split('/').filter(Boolean);
  const folder = parts.at(-1);
  return MEDIA_FOLDERS.includes(folder) ? folder : null;
};
const isGridUrl = (value) => typeof value === 'string' && /\/api\/upload\/[a-f\d]{24}(?:\?|$)/i.test(value);

const referencesFor = async (fileId) => {
  const url = new RegExp(`/api/upload/${String(fileId)}(?:[?#]|$)`, 'i');
  const [primary, gallery, categories, collections, storefront, orders] = await Promise.all([
    Product.countDocuments({ image: url }), Product.countDocuments({ gallery: url }),
    Category.countDocuments({ image: url }), Collection.countDocuments({ image: url }),
    StorefrontContent.countDocuments({ $or: [{ heroImage: url }, { spotlightImage: url }, { storyImage: url }] }),
    Order.countDocuments({ 'orderItems.image': url }),
  ]);
  return primary + gallery + categories + collections + storefront + orders;
};

const externalReferences = async () => {
  const [products, categories, collections, storefront, orders] = await Promise.all([
    Product.find({}, { image: 1, gallery: 1 }).lean(), Category.find({}, { image: 1 }).lean(),
    Collection.find({}, { image: 1 }).lean(), StorefrontContent.find({}, { heroImage: 1, spotlightImage: 1, storyImage: 1 }).lean(),
    Order.find({}, { 'orderItems.image': 1 }).lean(),
  ]);
  const refs = new Map();
  const add = (url, folder, source) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || isGridUrl(url)) return;
    if (!refs.has(url)) refs.set(url, { url, folders: new Set(), sources: new Set() });
    const item = refs.get(url);
    item.folders.add(folder);
    item.sources.add(source);
  };
  products.forEach((item) => { add(item.image, 'products', 'products'); (item.gallery || []).forEach((url) => add(url, 'products', 'galleries')); });
  categories.forEach((item) => add(item.image, 'categories', 'categories'));
  collections.forEach((item) => add(item.image, 'collections', 'collections'));
  storefront.forEach((item) => { add(item.heroImage, 'banners', 'storefront'); add(item.spotlightImage, 'banners', 'storefront'); add(item.storyImage, 'banners', 'storefront'); });
  orders.forEach((item) => (item.orderItems || []).forEach((line) => add(line.image, 'products', 'order snapshots')));
  return [...refs.values()].map((item) => ({ ...item, folders: [...item.folders], sources: [...item.sources] }));
};

export const listImages = async (req, res, next) => {
  try {
    const folder = typeof req.query.folder === 'string' ? req.query.folder : 'all';
    if (folder !== 'all' && !MEDIA_FOLDERS.includes(folder)) return sendError(res, 400, `Folder must be one of: all, ${MEDIA_FOLDERS.join(', ')}.`);
    const cursor = req.query.nextCursor;
    if (cursor && !mongoose.isValidObjectId(cursor)) return sendError(res, 400, 'Invalid media pagination cursor.');
    const filter = { ...(folder === 'all' ? {} : { folder }), ...(cursor ? { _id: { $lt: new mongoose.Types.ObjectId(cursor) } } : {}) };
    const docs = await MediaAsset.find(filter).sort({ _id: -1 }).limit(50).lean();
    const assets = await Promise.all(docs.map(async (item) => {
      const url = publicUrl(req, item.fileId);
      return { publicId: String(item.fileId), url, filename: item.filename, format: item.contentType.split('/')[1], contentType: item.contentType, width: item.width, height: item.height, bytes: item.size, folder: item.folder, createdAt: item.uploadedAt, referenceCount: await referencesFor(item.fileId), isLegacy: false };
    }));
    if (!cursor) {
      const legacy = (await externalReferences())
        .filter((item) => folder === 'all' || item.folders.includes(folder))
        .map((item) => ({ publicId: `legacy:${crypto.createHash('sha256').update(item.url).digest('hex').slice(0, 24)}`, url: item.url, filename: new URL(item.url).pathname.split('/').filter(Boolean).at(-1) || 'External image', format: '', contentType: '', width: null, height: null, bytes: 0, folder: item.folders.join(', '), createdAt: null, referenceCount: 0, isLegacy: true, sources: item.sources }));
      assets.push(...legacy);
    }
    const more = docs.length === 50;
    return sendResponse(res, 200, 'Media assets retrieved successfully.', { assets, nextCursor: more ? String(docs.at(-1)._id) : null });
  } catch (error) { next(error); }
};

export const uploadImage = async (req, res, next) => {
  if (!req.file) return sendError(res, 400, 'Please provide an image file with field name "image".');
  const folder = folderFrom(req.body.folder);
  if (!folder) return sendError(res, 400, `Folder must be one of: ${MEDIA_FOLDERS.join(', ')}.`);
  const fileId = new mongoose.Types.ObjectId();
  let stream;
  try {
    const filename = filenameFor(req.file.originalname, req.file.mimetype);
    stream = bucket().openUploadStreamWithId(fileId, filename, {
      contentType: req.file.mimetype,
      metadata: { folder, width: req.file.imageInfo.width, height: req.file.imageInfo.height },
    });
    stream.end(req.file.buffer);
    await new Promise((resolve, reject) => { stream.once('finish', resolve); stream.once('error', reject); });
    const asset = await MediaAsset.create({ fileId, filename, folder, contentType: req.file.mimetype, width: req.file.imageInfo.width, height: req.file.imageInfo.height, size: req.file.size, uploadedAt: new Date() });
    const url = publicUrl(req, fileId);
    return sendResponse(res, 201, 'Image uploaded successfully', { url, publicId: String(asset.fileId), format: req.file.mimetype.split('/')[1], width: asset.width, height: asset.height });
  } catch (error) {
    if (stream) stream.destroy();
    try { await MediaAsset.deleteOne({ fileId }); } catch { /* preserve original error */ }
    try {
      await bucket().delete(fileId);
    } catch {
      // A failed GridFS stream may leave chunks without a completed files record.
      try {
        await Promise.all([
          mongoose.connection.db.collection('media.files').deleteOne({ _id: fileId }),
          mongoose.connection.db.collection('media.chunks').deleteMany({ files_id: fileId }),
        ]);
      } catch (cleanupError) { error.cleanupError = cleanupError; }
    }
    next(error);
  }
};

export const getImage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.fileId)) return sendError(res, 404, 'Image not found.');
    const asset = await MediaAsset.findOne({ fileId: req.params.fileId }).lean();
    if (!asset) return sendError(res, 404, 'Image not found.');
    res.set({ 'Content-Type': asset.contentType, 'Content-Length': String(asset.size), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' });
    await pipeline(bucket().openDownloadStream(asset.fileId), res);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'MongoGridFSDownloadStreamError') return sendError(res, 404, 'Image not found.');
    next(error);
  }
};

export const deleteImage = async (req, res, next) => {
  try {
    const { publicId } = req.body;
    if (typeof publicId !== 'string' || !publicId.trim()) return sendError(res, 400, 'Please provide the publicId of the image to delete.');
    if (publicId.startsWith('legacy:')) return sendError(res, 403, 'Legacy external images cannot be deleted from the Media Library.');
    if (!mongoose.isValidObjectId(publicId)) return sendError(res, 400, 'Invalid media asset ID.');
    const asset = await MediaAsset.findOne({ fileId: publicId });
    if (!asset) return sendError(res, 404, 'Media asset not found.');
    const count = await referencesFor(asset.fileId);
    if (count) return sendError(res, 409, `This image is referenced ${count} time${count === 1 ? '' : 's'} and cannot be deleted.`);
    const files = await bucket().find({ _id: asset.fileId }).toArray();
    if (!files.length) { await MediaAsset.deleteOne({ _id: asset._id }); return sendResponse(res, 200, 'Media asset metadata removed.', { publicId }); }
    if (files[0].length > 5 * 1024 * 1024) return sendError(res, 409, 'Asset exceeds the safe deletion recovery limit.');
    const chunks = await mongoose.connection.db.collection('media.chunks').find({ files_id: asset.fileId }).sort({ n: 1 }).toArray();
    const bytes = Buffer.concat(chunks.map((chunk) => chunk.data.value(true)));
    await bucket().delete(asset.fileId);
    try { await MediaAsset.deleteOne({ _id: asset._id }); }
    catch (error) {
      const restore = bucket().openUploadStreamWithId(asset.fileId, asset.filename, { contentType: asset.contentType, metadata: { folder: asset.folder, width: asset.width, height: asset.height } });
      restore.end(bytes);
      await new Promise((resolve, reject) => { restore.once('finish', resolve); restore.once('error', reject); });
      throw error;
    }
    return sendResponse(res, 200, 'Image deleted successfully.', { publicId });
  } catch (error) { next(error); }
};
