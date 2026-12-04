import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, Sparkles } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { getCatalogFallbackNotice, productService } from '../services/productService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import './Products.css';

const Products = () => {
  useDocumentTitle('Masterpiece Carpet Catalog');
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam =
    searchParams.get('category') || searchParams.get('collection') || 'all';
  const collectionParam = searchParams.get('collection') || '';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productError, setProductError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [catalogNotice, setCatalogNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState(categoryParam);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    setSelectedCategory(categoryParam);
  }, [categoryParam]);

  useEffect(() => {
    let active = true;

    const loadCatalog = async () => {
      setLoading(true);
      setProductError('');
      setCategoryError('');

      const [productsResult, categoriesResult, collectionsResult] = await Promise.allSettled([
        productService.getAllProducts(),
        productService.getCategories(),
        productService.getCollections(),
      ]);

      if (!active) return;

      setCatalogNotice(getCatalogFallbackNotice());

      if (productsResult.status === 'rejected') {
        console.error('Failed to load products:', productsResult.reason);
        setProductError('Carpets could not be loaded. Please try again.');
      } else {
        setProducts(productsResult.value);
      }

      if (categoriesResult.status === 'fulfilled') {
        setCategories(categoriesResult.value);
      } else {
        console.error('Failed to load categories:', categoriesResult.reason);
        setCategoryError('Collections could not be loaded.');
      }

      if (collectionsResult.status === 'fulfilled') {
        setCollections(collectionsResult.value);
      } else {
        console.error('Failed to load collections:', collectionsResult.reason);
      }

      setLoading(false);
    };

    loadCatalog();
    return () => {
      active = false;
    };
  }, [reloadKey, categoryParam]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(slug);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('collection');
    if (slug === 'all') {
      nextParams.delete('category');
    } else {
      nextParams.set('category', slug);
    }
    setSearchParams(nextParams);
  };

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setSortBy('featured');
    setSearchParams({});
  };
  const hasActiveFilters =
    selectedCategory !== 'all' || Boolean(searchQuery.trim()) || sortBy !== 'featured';

  // Filter & sort logic
  const filteredProducts = products
    .filter((product) => {
      const selectedSlug = selectedCategory.toLowerCase();
      const selectedCollection = collectionParam
        ? collections.find((collection) => collection.slug === collectionParam)
        : null;
      const collectionProductIds = selectedCollection && Array.isArray(selectedCollection.products)
        ? new Set((selectedCollection.products || []).filter(Boolean).map((item) => String(item._id || item)))
        : null;
      const categorySlug = (product.categorySlug || '')
        .toLowerCase();
      const categoryNameSlug = (product.category || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const matchesCategory = collectionParam
        ? collectionProductIds
          ? collectionProductIds.has(String(product._id || product.id))
          : categorySlug === selectedSlug
        : selectedCategory === 'all' || categorySlug === selectedSlug || categoryNameSlug === selectedSlug;

      const normalizedSearch = searchQuery.trim().toLowerCase();
      const matchesSearch =
        normalizedSearch === '' ||
        [
          product.name,
          product.category,
          product.categorySlug,
          product.description,
          product.origin,
          product.material,
          product.knotDensity,
          product.dimensions,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(normalizedSearch));

      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      if (sortBy === 'rating') return b.rating - a.rating;
      return Number(b.isFeatured) - Number(a.isFeatured);
    });

  return (
    <div className="products-page">
      {/* Page Header */}
      <div className="catalog-hero-header">
        <div className="container">
          <span className="section-tag">
            <Sparkles size={14} style={{ display: 'inline', marginRight: '4px' }} />
            Curated Catalog
          </span>
          <h1 className="catalog-title">Handcrafted Rugs & Carpets</h1>
          <p className="catalog-intro">
            Explore our collection of handcrafted carpets.
          </p>
        </div>
      </div>

      <div className="container catalog-body">
        {catalogNotice && <p className="catalog-sync-warning" role="status">{catalogNotice}</p>}
        {/* Controls Bar: Search + Category Pills + Sort */}
        <div className="catalog-controls">
          {/* Search Input */}
          <div className="search-bar-wrap">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search by city, knot style, material, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="catalog-search-input"
            />
            {searchQuery && (
              <button
                className="clear-search-btn"
                onClick={() => setSearchQuery('')}
              >
                &times;
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="sort-wrap">
            <SlidersHorizontal size={16} className="sort-icon" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="sort-select"
            >
              <option value="featured">Featured Curations</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Category Pills Navigation */}
        <div className="category-pills">
          <button
            className={`category-pill ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => handleCategoryChange('all')}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              className={`category-pill ${selectedCategory === cat.slug ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat.slug)}
            >
              {cat.name}
            </button>
          ))}
        </div>
        {categoryError && (
          <p role="alert">
            {categoryError}{' '}
            <button className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
              Try Again
            </button>
          </p>
        )}

        {/* Status text */}
        <div className="results-status">
          <span>
            Displaying <strong>{filteredProducts.length}</strong>{' '}
            carpets
          </span>
          {hasActiveFilters && (
            <button onClick={resetAllFilters} className="reset-filters-btn">
              <RotateCcw size={14} /> Clear Filters
            </button>
          )}
        </div>

        {/* Catalog Grid */}
        {loading && products.length === 0 ? (
          <Loading message="Accessing Atelier Collection..." />
        ) : productError && products.length === 0 ? (
          <div className="no-results-box" role="alert">
            <h3 className="no-results-title">Catalog Unavailable</h3>
            <p className="no-results-desc">{productError}</p>
            <button
              onClick={() => setReloadKey((key) => key + 1)}
              className="btn btn-primary"
            >
              Try Again
            </button>
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="products-grid">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="no-results-box">
            <h3 className="no-results-title">
              No Carpets Found
            </h3>
            <p className="no-results-desc">
              We could not find any carpets matching your filter criteria.
            </p>
            <button onClick={resetAllFilters} className="btn btn-primary">
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Products;
