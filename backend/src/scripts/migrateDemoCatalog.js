import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { DEMO_CATEGORIES, DEMO_COLLECTIONS, DEMO_PRODUCTS } from '../../../frontend/src/data/demoCatalog.js';
import { CONTACT_CONTENT_DEFAULTS, HERITAGE_CONTENT_DEFAULTS, HOMEPAGE_CONTENT_DEFAULTS } from '../../../frontend/src/data/storefrontDefaults.js';
import { connectDB } from '../config/db.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import StorefrontContent from '../models/StorefrontContent.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const categories = DEMO_CATEGORIES.map((category, index) => ({
  name: category.name,
  slug: category.slug,
  description: category.description,
  image: category.image,
  itemCountText: category.itemCount,
  isActive: true,
  sortOrder: index,
}));

const products = DEMO_PRODUCTS.map((product) => ({
  sku: `DEMO-${product.id.replace(/^prod-/, '')}`.toUpperCase(),
  slug: product.id.toLowerCase(),
  name: product.name,
  categorySlug: product.categorySlug,
  price: product.price,
  originalPrice: product.originalPrice ?? null,
  rating: product.rating,
  reviewsCount: product.reviewsCount,
  isFeatured: product.isFeatured,
  isNewArrival: product.isNew,
  origin: product.origin,
  knotDensity: product.knotDensity,
  material: product.material,
  dimensions: product.dimensions,
  leadTime: product.leadTime,
  stock: 1,
  isActive: true,
  image: product.image,
  gallery: [...product.gallery],
  description: product.description,
}));

const collections = DEMO_COLLECTIONS.map((collection, index) => ({
  name: collection.name,
  slug: collection.slug,
  description: collection.description,
  image: collection.image,
  isFeatured: true,
  isActive: true,
  sortOrder: index,
  productSlugs: products
    .filter((product) => product.categorySlug === collection.slug)
    .map((product) => product.slug),
}));

const storefrontPages = [
  { key: 'homepage', ...HOMEPAGE_CONTENT_DEFAULTS },
  { key: 'heritage', ...HERITAGE_CONTENT_DEFAULTS },
  { key: 'contact', ...CONTACT_CONTENT_DEFAULTS },
];

const inspectAtlasTarget = () => {
  const uri = process.env.MONGODB_URI || '';
  const pinnedHost = String(process.env.CARPET_SHOP_ATLAS_HOST || '').trim().toLowerCase();
  if (!uri.startsWith('mongodb+srv://')) {
    throw new Error('Refusing catalog migration: MONGODB_URI must be a MongoDB Atlas mongodb+srv URI.');
  }
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('Refusing catalog migration: MONGODB_URI is not a valid Atlas URI.');
  }
  const host = parsed.hostname.toLowerCase();
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, '').split('/')[0] || '');
  if (!pinnedHost || host !== pinnedHost) {
    throw new Error('Refusing catalog migration: set CARPET_SHOP_ATLAS_HOST to the verified Carpet Shop cluster host, matching MONGODB_URI.');
  }
  if (databaseName !== 'carpet_shop') {
    throw new Error(`Refusing catalog migration: expected database carpet_shop, received ${databaseName || '(none)'}.`);
  }
  return { host, databaseName };
};

const getPlan = async () => {
  const categoryRows = await Promise.all(categories.map(async (category) => ({
    source: category,
    existing: await Category.findOne({ slug: category.slug }).select('_id name slug').lean(),
  })));
  const categoryNames = await Category.find({ $or: categories.map((item) => ({
    name: { $regex: `^${escapeRegex(item.name)}$`, $options: 'i' },
  })) })
    .select('_id name slug').lean();
  for (const { source, existing } of categoryRows) {
    const nameMatch = categoryNames.find((item) => item.name.toLowerCase() === source.name.toLowerCase());
    if (nameMatch && !existing) {
      throw new Error(`Category name "${source.name}" already exists under a different slug (${nameMatch.slug}). Resolve this before migration.`);
    }
  }

  const productRows = await Promise.all(products.map(async (product) => {
    const matches = await Product.find({ $or: [{ slug: product.slug }, { sku: product.sku }] })
      .select('_id slug sku name').lean();
    if (matches.length > 1) {
      throw new Error(`Product "${product.name}" matches multiple database records by stable migration identity.`);
    }
    if (matches[0] && matches[0].slug !== product.slug) {
      throw new Error(`Product "${product.name}" already exists by SKU but has a different slug. Resolve it before migration.`);
    }
    if (matches.length === 0) {
      const escapedName = escapeRegex(product.name);
      const sameName = await Product.findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } })
        .select('_id slug sku name').lean();
      if (sameName) {
        throw new Error(`Product "${product.name}" already exists with a different migration identity (${sameName.slug || sameName.sku || sameName._id}). Resolve it before migration.`);
      }
    }
    return { source: product, existing: matches[0] || null };
  }));
  const collectionRows = await Promise.all(collections.map(async (collection) => ({
    source: collection,
    existing: await Collection.findOne({ slug: collection.slug }).select('_id name slug').lean(),
  })));
  const collectionNames = await Collection.find({ $or: collections.map((item) => ({
    name: { $regex: `^${escapeRegex(item.name)}$`, $options: 'i' },
  })) })
    .select('_id name slug').lean();
  for (const { source, existing } of collectionRows) {
    const nameMatch = collectionNames.find((item) => item.name.toLowerCase() === source.name.toLowerCase());
    if (nameMatch && !existing) {
      throw new Error(`Collection name "${source.name}" already exists under a different slug (${nameMatch.slug}). Resolve this before migration.`);
    }
  }

  const contentRows = await Promise.all(storefrontPages.map(async (content) => ({
    source: content,
    existing: await StorefrontContent.findOne({ key: content.key }).lean(),
  }))).then((rows) => rows.map((row) => ({
    ...row,
    missingFields: row.existing
      ? Object.keys(row.source).filter((field) => field !== 'key' && row.existing[field] === undefined)
      : Object.keys(row.source).filter((field) => field !== 'key'),
  })));

  return {
    categoryRows,
    productRows,
    collectionRows,
    contentRows,
    plan: {
      categoriesToInsert: categoryRows.filter((row) => !row.existing).length,
      productsToInsert: productRows.filter((row) => !row.existing).length,
      collectionsToInsert: collectionRows.filter((row) => !row.existing).length,
      storefrontPagesToInsert: contentRows.filter((row) => !row.existing).length,
      storefrontFieldsToFill: contentRows.filter((row) => row.existing).reduce((total, row) => total + row.missingFields.length, 0),
      existingCategoriesPreserved: categoryRows.filter((row) => row.existing).length,
      existingProductsPreserved: productRows.filter((row) => row.existing).length,
      existingCollectionsPreserved: collectionRows.filter((row) => row.existing).length,
      existingStorefrontPagesPreserved: contentRows.filter((row) => row.existing).length,
      existingRecordsToUpdate: contentRows.filter((row) => row.existing && row.missingFields.length).length,
      recordsToDelete: 0,
    },
  };
};

const applyPlan = async ({ categoryRows, productRows, collectionRows, contentRows }) => {
  for (const { source } of categoryRows) {
    const { name, slug, description, image, itemCountText, isActive } = source;
    await Category.updateOne(
      { slug },
      { $setOnInsert: { name, slug, description, image, itemCountText, isActive } },
      { upsert: true, runValidators: true }
    );
  }

  for (const { source, existing } of productRows) {
    if (existing) continue;
    const category = await Category.findOne({ slug: source.categorySlug }).select('_id').lean();
    if (!category) throw new Error(`Missing category association "${source.categorySlug}" for ${source.name}.`);
    const { categorySlug, ...fields } = source;
    await Product.updateOne(
      { slug: source.slug },
      { $setOnInsert: { ...fields, category: category._id, categorySlug } },
      { upsert: true, runValidators: true }
    );
  }

  for (const { source } of collectionRows) {
    const linkedProducts = await Product.find({ slug: { $in: source.productSlugs } }).select('_id').lean();
    if (linkedProducts.length !== source.productSlugs.length) {
      throw new Error(`Unable to resolve every product association for collection "${source.name}".`);
    }
    const { productSlugs, ...fields } = source;
    const productIds = linkedProducts.map((product) => product._id);
    const existing = await Collection.findOne({ slug: fields.slug }).select('_id').lean();
    if (existing) {
      // Preserve any Admin assignments and add only missing demo source links.
      await Collection.updateOne(
        { _id: existing._id },
        { $addToSet: { products: { $each: productIds } } },
        { runValidators: true }
      );
    } else {
      await Collection.updateOne(
        { slug: fields.slug },
        { $setOnInsert: { ...fields, products: productIds } },
        { upsert: true, runValidators: true }
      );
    }
  }

  for (const { source, existing, missingFields } of contentRows) {
    const { key, ...fields } = source;
    if (existing) {
      if (missingFields.length) {
        const missingValues = Object.fromEntries(missingFields.map((field) => [field, fields[field]]));
        await StorefrontContent.updateOne({ key }, { $set: missingValues }, { runValidators: true });
      }
      continue;
    }
    await StorefrontContent.updateOne(
      { key },
      { $setOnInsert: { key, ...fields } },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  }
};

const verifyCatalog = async () => {
  const checks = [];
  for (const expected of categories) {
    const actual = await Category.findOne({ slug: expected.slug }).lean();
    checks.push({ type: 'category', slug: expected.slug, ok: Boolean(actual && actual.name === expected.name &&
      actual.description === expected.description && actual.image === expected.image &&
      actual.itemCountText === expected.itemCountText && actual.isActive === expected.isActive) });
  }
  for (const expected of products) {
    const actual = await Product.findOne({ slug: expected.slug }).populate('category', 'slug').lean();
    const ok = Boolean(actual && actual.name === expected.name && actual.price === expected.price &&
      actual.originalPrice === expected.originalPrice && actual.rating === expected.rating &&
      actual.reviewsCount === expected.reviewsCount && actual.isFeatured === expected.isFeatured &&
      actual.isNewArrival === expected.isNewArrival && actual.origin === expected.origin &&
      actual.knotDensity === expected.knotDensity && actual.material === expected.material &&
      actual.dimensions === expected.dimensions && actual.leadTime === expected.leadTime &&
      actual.image === expected.image &&
      JSON.stringify(actual.gallery || []) === JSON.stringify(expected.gallery) &&
      actual.description === expected.description && actual.categorySlug === expected.categorySlug &&
      actual.category?.slug === expected.categorySlug);
    checks.push({ type: 'product', slug: expected.slug, ok });
  }
  for (const expected of collections) {
    const actual = await Collection.findOne({ slug: expected.slug }).populate('products', 'slug').lean();
    const expectedSlugs = [...expected.productSlugs].sort();
    const actualSlugs = (actual?.products || []).map((item) => item.slug).sort();
    const hasEverySourceAssociation = expectedSlugs.every((slug) => actualSlugs.includes(slug));
    checks.push({ type: 'collection', slug: expected.slug, ok: Boolean(actual && actual.name === expected.name &&
      actual.description === expected.description && actual.image === expected.image &&
      actual.isFeatured === expected.isFeatured && actual.isActive === expected.isActive &&
      actual.sortOrder === expected.sortOrder && hasEverySourceAssociation) });
  }
  for (const expected of storefrontPages) {
    const actual = await StorefrontContent.findOne({ key: expected.key }).lean();
    const requiredFields = Object.keys(expected).filter((field) => field !== 'key');
    const missingFields = requiredFields.filter((field) => actual?.[field] === undefined);
    checks.push({ type: 'storefrontContent', key: expected.key, ok: Boolean(actual && missingFields.length === 0), missingFields });
  }
  const [categoryCount, productCount, collectionCount] = await Promise.all([
    Category.countDocuments(), Product.countDocuments(), Collection.countDocuments(),
  ]);
  return {
    counts: { categories: categoryCount, products: productCount, collections: collectionCount, storefrontPages: storefrontPages.length },
    catalogRecordsChecked: checks.length,
    passed: checks.filter((item) => item.ok).length,
    failed: checks.filter((item) => !item.ok),
    successful: checks.every((item) => item.ok),
  };
};

const main = async () => {
  const args = process.argv.slice(2);
  const mode = args.filter((arg) => ['--dry-run', '--apply', '--verify'].includes(arg));
  if (mode.length !== 1 || args.length !== mode.length) {
    throw new Error('Choose exactly one mode: --dry-run, --apply, or --verify.');
  }
  const target = inspectAtlasTarget();
  if (mode[0] === '--apply' && process.env.CONFIRM_CARPET_SHOP_ATLAS_IMPORT !== 'yes') {
    throw new Error('Apply mode requires CONFIRM_CARPET_SHOP_ATLAS_IMPORT=yes after verifying the separate Carpet Shop Atlas cluster.');
  }

  await connectDB();
  if (mongoose.connection.name !== 'carpet_shop') {
    throw new Error('Connected MongoDB database does not match the pinned Carpet Shop Atlas target.');
  }

  if (mode[0] === '--verify') {
    const verification = await verifyCatalog();
    console.log(JSON.stringify({ mode: 'verify', target, verification }, null, 2));
    if (!verification.successful) process.exitCode = 2;
    return;
  }

  const { plan, ...rows } = await getPlan();
  console.log(JSON.stringify({ mode: mode[0].slice(2), target, source: {
    categories: categories.length, products: products.length, collections: collections.length,
    storefrontPages: storefrontPages.length,
  }, plan }, null, 2));
  if (mode[0] === '--dry-run') {
    console.log('[Catalog migration] Dry run only; no records were changed.');
    return;
  }

  await applyPlan(rows);
  const verification = await verifyCatalog();
  console.log(JSON.stringify({ mode: 'apply', target, verification }, null, 2));
  if (!verification.successful) process.exitCode = 2;
};

main()
  .catch((error) => {
    console.error(`[Catalog migration] Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
