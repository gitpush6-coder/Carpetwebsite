import api from './api';
import {
  DEMO_CATEGORIES,
  DEMO_COLLECTIONS,
  DEMO_PRODUCTS,
} from '../data/demoCatalog.js';

// Keep the current storefront source until the Atlas catalog has been imported
// and verified. Set VITE_CATALOG_SOURCE=api only as an explicit cutover.
const useApiCatalog = import.meta.env.VITE_CATALOG_SOURCE === 'api';
const CATALOG_CACHE_PREFIX = 'sultan-carpet:verified-api-catalog:v1:';
const fallbackCatalogResources = new Set();
const unavailableCatalogResources = new Set();

const readCachedArray = (resource) => {
  try {
    const value = JSON.parse(localStorage.getItem(`${CATALOG_CACHE_PREFIX}${resource}`) || 'null');
    return Array.isArray(value) && value.length ? value : null;
  } catch {
    return null;
  }
};

const writeCachedArray = (resource, value) => {
  try {
    localStorage.setItem(`${CATALOG_CACHE_PREFIX}${resource}`, JSON.stringify(value));
  } catch (error) {
    console.warn(`[Catalog] Could not save the ${resource} API snapshot in this browser.`, error);
  }
};

const getStableApiArray = async (resource, load, isUsable = (items) => items.length > 0) => {
  let apiItems;
  let apiError;
  try {
    apiItems = await load();
    if (!Array.isArray(apiItems)) throw new Error(`The catalog API returned invalid ${resource}.`);
    if (!isUsable(apiItems)) throw new Error(`The catalog API returned no usable ${resource}.`);
  } catch (error) {
    apiError = error;
  }

  if (!apiError) {
    fallbackCatalogResources.delete(resource);
    unavailableCatalogResources.delete(resource);
    writeCachedArray(resource, apiItems);
    return apiItems;
  }

  const cachedItems = readCachedArray(resource);
  if (!cachedItems || !isUsable(cachedItems)) {
    fallbackCatalogResources.delete(resource);
    unavailableCatalogResources.add(resource);
    throw new Error(`${apiError.message} No previously verified ${resource} snapshot is available. Check the configured catalog database.`);
  }

  fallbackCatalogResources.add(resource);
  unavailableCatalogResources.delete(resource);
  console.warn(`[Catalog] ${resource} API data is unavailable; showing the last successfully loaded API snapshot.`, apiError);
  return cachedItems;
};

export const getCatalogFallbackNotice = () => {
  const messages = [];
  if (fallbackCatalogResources.size) {
    messages.push(`The catalog API returned empty or unavailable data for ${[...fallbackCatalogResources].join(', ')}. Showing the last successfully loaded database catalog saved in this browser; verify the backend database connection.`);
  }
  if (unavailableCatalogResources.size) {
    messages.push(`The catalog API returned empty or unavailable data for ${[...unavailableCatalogResources].join(', ')}, and no previously verified browser snapshot is available.`);
  }
  return messages.join(' ');
};

const normalizeProduct = (product) => ({
  ...product,
  id: String(product._id || product.id),
  category:
    typeof product.category === 'object'
      ? product.category?.name || product.categorySlug || ''
      : product.category || product.categorySlug || '',
  categorySlug:
    product.categorySlug ||
    (typeof product.category === 'object' ? product.category?.slug : '') ||
    '',
  isNew: Boolean(product.isNewArrival ?? product.isNew),
  gallery: Array.isArray(product.gallery) ? [...product.gallery] : [],
  ...(useApiCatalog ? {} : { isDemo: true }),
});

const getData = (response) => response.data?.data;

const fetchAllApiProducts = async () => {
  const products = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get('/products', {
      params: { page, limit: 100, activeOnly: true },
    });
    const pageProducts = getData(response);
    if (!Array.isArray(pageProducts)) throw new Error('The catalog API returned invalid products.');
    products.push(...pageProducts);
    totalPages = Number(response.data?.meta?.totalPages || 1);
    page += 1;
  } while (page <= totalPages);

  return products;
};

const filterApiProducts = async (products, params = {}) => {

  let filtered = products;
  if (params.category && params.category !== 'all') {
    filtered = filtered.filter((product) => product.categorySlug === params.category);
  }
  if (params.collection && params.collection !== 'all') {
    const apiCollections = await getStableApiArray('collections', async () => {
      const response = await api.get('/collections');
      return getData(response);
    }, (items) => items.length > 0 && items.some((item) => Array.isArray(item.products) && item.products.length > 0));
    const collection = apiCollections.find((item) => item.slug === params.collection);
    if (!collection) return [];
    const productIds = new Set((collection.products || []).filter(Boolean).map((item) => String(item._id || item)));
    filtered = filtered.filter((product) => productIds.has(String(product._id)));
  }
  if (params.featured) filtered = filtered.filter((product) => product.isFeatured);
  if (params.search) {
    const query = String(params.search).trim().toLowerCase();
    filtered = filtered.filter((product) =>
      [product.name, product.categorySlug, product.description, product.origin, product.material,
        product.knotDensity, product.dimensions]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }
  return filtered.map(normalizeProduct);
};

const getAllApiProducts = async (params = {}) => {
  const products = await getStableApiArray('products', fetchAllApiProducts);
  const result = await filterApiProducts(products, params);
  if (params.featured) {
    if (result.length) {
      fallbackCatalogResources.delete('featured products');
      unavailableCatalogResources.delete('featured products');
      writeCachedArray('featured products', result);
      return result;
    }
    const cachedFeatured = readCachedArray('featured products');
    if (cachedFeatured) {
      fallbackCatalogResources.add('featured products');
      unavailableCatalogResources.delete('featured products');
      console.warn('[Catalog] The API returned no featured products; showing the last successfully loaded featured API snapshot.');
      return cachedFeatured.map(normalizeProduct);
    }
    fallbackCatalogResources.delete('featured products');
    unavailableCatalogResources.add('featured products');
    throw new Error('The catalog API returned no featured products, and no previously verified featured snapshot is available. Check product featured flags in the configured database.');
  }
  return result;
};

const normalizeCategory = (category) => ({
  ...category,
  id: String(category._id || category.id),
  itemCount: category.itemCountText || `${category.productCount || 0} Designs`,
});

const normalizeCollection = (collection) => ({
  ...collection,
  id: String(collection._id || collection.id),
  itemCount: `${(collection.products || []).length} Designs`,
});

export const productService = {
  async getAllProducts(params = {}) {
    if (useApiCatalog) return getAllApiProducts(params);

    const categoryFilter = params.category || params.collection;
    const searchQuery = String(params.search || '').trim().toLowerCase();
    return DEMO_PRODUCTS.filter((product) => {
      if (categoryFilter && categoryFilter !== 'all' && product.categorySlug !== categoryFilter) return false;
      if (params.featured && !product.isFeatured) return false;
      if (searchQuery) {
        const text = [product.name, product.category, product.categorySlug, product.description,
          product.origin, product.material, product.knotDensity, product.dimensions]
          .filter(Boolean).join(' ').toLowerCase();
        if (!text.includes(searchQuery)) return false;
      }
      return true;
    }).map(normalizeProduct);
  },

  async getProductById(id) {
    if (useApiCatalog) {
      try {
        const response = await api.get(`/products/${encodeURIComponent(id)}`);
        const product = getData(response);
        return product?.isActive === false ? null : normalizeProduct(product);
      } catch (error) {
        if (error.response?.status === 404) return null;
        throw error;
      }
    }
    const product = DEMO_PRODUCTS.find((item) => item.id === id);
    return product ? normalizeProduct(product) : null;
  },

  async getFeaturedProducts() {
    return this.getAllProducts({ featured: true });
  },

  async getCategories() {
    if (!useApiCatalog) return DEMO_CATEGORIES.map((category) => ({ ...category }));
    const categories = await getStableApiArray('categories', async () => {
      const response = await api.get('/categories');
      return getData(response);
    });
    return categories.filter((category) => category.isActive !== false).map(normalizeCategory);
  },

  async getCollections() {
    if (!useApiCatalog) return DEMO_COLLECTIONS.map((collection) => ({ ...collection }));
    const collections = await getStableApiArray('collections', async () => {
      const response = await api.get('/collections');
      return getData(response);
    }, (items) => items.length > 0 && items.some((item) => Array.isArray(item.products) && item.products.length > 0));
    return collections.map(normalizeCollection);
  },
};
