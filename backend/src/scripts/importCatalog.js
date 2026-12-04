import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { connectDB } from '../config/db.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const requireString = (record, field, recordType) => {
  const value = record[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${recordType}.${field} must be a non-empty string.`);
  }
  return value.trim();
};

const normalizeCatalog = (catalog) => {
  if (!catalog || !Array.isArray(catalog.categories) || !Array.isArray(catalog.products)) {
    throw new Error('Catalog JSON must contain categories and products arrays.');
  }

  if (catalog.categories.length === 0 && catalog.products.length === 0) {
    throw new Error('Catalog JSON contains no categories or products.');
  }

  const categorySlugs = new Set();
  const categories = catalog.categories.map((category) => {
    const name = requireString(category, 'name', 'category');
    const slug = requireString(category, 'slug', 'category').toLowerCase();
    if (categorySlugs.has(slug)) {
      throw new Error(`Catalog contains duplicate category slug "${slug}".`);
    }
    categorySlugs.add(slug);
    return { ...category, name, slug };
  });

  const productKeys = new Set();
  const products = catalog.products.map((product) => {
    const name = requireString(product, 'name', 'product');
    const categorySlug = requireString(product, 'categorySlug', 'product').toLowerCase();
    const sku = typeof product.sku === 'string' ? product.sku.trim().toUpperCase() : '';
    const slug = typeof product.slug === 'string' ? product.slug.trim().toLowerCase() : '';
    if (!sku && !slug) {
      throw new Error(`Product "${name}" must have a stable sku or slug for safe importing.`);
    }

    const identities = [
      ...(sku ? [`sku:${sku}`] : []),
      ...(slug ? [`slug:${slug}`] : []),
    ];
    const duplicateIdentity = identities.find((identity) => productKeys.has(identity));
    if (duplicateIdentity) {
      throw new Error(`Catalog contains duplicate product identity "${duplicateIdentity}".`);
    }
    identities.forEach((identity) => productKeys.add(identity));

    if (
      product.price === null ||
      product.price === '' ||
      !Number.isFinite(Number(product.price)) ||
      Number(product.price) < 0
    ) {
      throw new Error(`Product "${name}" must have a valid non-negative INR price.`);
    }
    requireString(product, 'image', `product "${name}"`);
    requireString(product, 'description', `product "${name}"`);
    if (
      product.gallery !== undefined &&
      (!Array.isArray(product.gallery) ||
        product.gallery.some((image) => typeof image !== 'string' || !image.trim()))
    ) {
      throw new Error(`Product "${name}".gallery must be an array of image references.`);
    }

    const normalizedProduct = { ...product };
    if (sku) normalizedProduct.sku = sku;
    else delete normalizedProduct.sku;
    if (slug) normalizedProduct.slug = slug;
    else delete normalizedProduct.slug;

    return {
      ...normalizedProduct,
      name,
      categorySlug,
      price: Number(product.price),
    };
  });

  return { categories, products };
};

const main = async () => {
  const args = process.argv.slice(2);
  const applyChanges = args.includes('--apply');
  const unknownOptions = args.filter(
    (argument) => argument.startsWith('--') && !['--apply', '--dry-run'].includes(argument)
  );
  const inputPaths = args.filter((argument) => !argument.startsWith('--'));

  if (unknownOptions.length > 0 || (applyChanges && args.includes('--dry-run'))) {
    throw new Error('Use one mode only: --dry-run or --apply.');
  }
  if (inputPaths.length !== 1) {
    throw new Error(
      'Provide one JSON catalog file path: npm run catalog:import -- <file.json> --dry-run'
    );
  }

  const rawCatalog = JSON.parse(await readFile(resolve(process.cwd(), inputPaths[0]), 'utf8'));
  const catalog = normalizeCatalog(rawCatalog);
  await connectDB();

  const databaseCollections = await mongoose.connection.db.listCollections().toArray();
  const collectionInventory = await Promise.all(
    databaseCollections.map(async ({ name }) => ({
      name,
      count: await mongoose.connection.db.collection(name).countDocuments(),
    }))
  );
  const requiredCategorySlugs = new Set([
    ...catalog.categories.map((category) => category.slug),
    ...catalog.products.map((product) => product.categorySlug),
  ]);
  const existingCategories = await Category.find({
    slug: { $in: [...requiredCategorySlugs] },
  })
    .select('slug')
    .lean();
  const knownCategorySlugs = new Set([
    ...catalog.categories.map((category) => category.slug),
    ...existingCategories.map((category) => category.slug),
  ]);
  const missingCategory = catalog.products.find(
    (product) => !knownCategorySlugs.has(product.categorySlug)
  );
  if (missingCategory) {
    throw new Error(
      `Product "${missingCategory.name}" references unknown category "${missingCategory.categorySlug}".`
    );
  }

  const missingCategories = catalog.categories.filter(
    (category) => !existingCategories.some((existing) => existing.slug === category.slug)
  );
  const productsToInsert = [];
  let existingProductsPreserved = 0;
  for (const product of catalog.products) {
    const identities = [
      ...(product.sku ? [{ sku: product.sku }] : []),
      ...(product.slug ? [{ slug: product.slug }] : []),
    ];
    const existingProducts = await Product.find({ $or: identities })
      .select('_id')
      .lean();
    if (existingProducts.length > 1) {
      throw new Error(`Product "${product.name}" matches multiple existing database records.`);
    }
    if (existingProducts.length === 0) {
      productsToInsert.push(product);
    } else {
      existingProductsPreserved += 1;
    }
  }

  const plan = {
    categoriesToInsert: missingCategories.length,
    productsToInsert: productsToInsert.length,
    existingCategoriesPreserved: catalog.categories.length - missingCategories.length,
    existingProductsPreserved,
    existingRecordsToUpdate: 0,
    recordsToDelete: 0,
  };
  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? 'apply' : 'dry-run',
        database: mongoose.connection.name,
        collections: collectionInventory,
        plan,
      },
      null,
      2
    )
  );

  if (!applyChanges) {
    console.log('[Catalog import] Dry run only; no database records were changed.');
    console.log('[Catalog import] Re-run with --apply only after reviewing and approving this plan.');
    return;
  }

  const categoryIds = new Map();
  let insertedCategories = 0;
  let insertedProducts = 0;

  for (const category of missingCategories) {
    const { name, slug, description, image, itemCountText, isActive } = category;
    const result = await Category.updateOne(
      { slug },
      {
        $setOnInsert: {
          name,
          slug,
          description,
          image,
          itemCountText,
          isActive,
        },
      },
      { upsert: true, runValidators: true }
    );
    insertedCategories += result.upsertedCount;
  }

  for (const product of productsToInsert) {
    let category = categoryIds.get(product.categorySlug);
    if (!category) {
      category = await Category.findOne({ slug: product.categorySlug }).select('_id').lean();
      if (!category) {
        throw new Error(`Product "${product.name}" references unknown category "${product.categorySlug}".`);
      }
      categoryIds.set(product.categorySlug, category);
    }

    const productDocument = {
      ...product,
      category: category._id,
    };
    const identityFilter = product.sku ? { sku: product.sku } : { slug: product.slug };
    const result = await Product.updateOne(
      identityFilter,
      { $setOnInsert: productDocument },
      { upsert: true, runValidators: true }
    );
    insertedProducts += result.upsertedCount;
  }

  const [totalCategories, totalProducts] = await Promise.all([
    Category.countDocuments(),
    Product.countDocuments(),
  ]);
  console.log(
    `[Catalog import] Added ${insertedCategories} categories and ${insertedProducts} products. ` +
      `Database now contains ${totalCategories} categories and ${totalProducts} products.`
  );
};

main()
  .catch((error) => {
    console.error(`[Catalog import] Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
