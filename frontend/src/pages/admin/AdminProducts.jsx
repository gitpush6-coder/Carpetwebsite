import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Edit, ImagePlus, PackagePlus, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminProducts.css';

const blankProduct = {
  name: '',
  category: '',
  price: '',
  originalPrice: '',
  stock: '0',
  origin: '',
  dimensions: '',
  material: '',
  knotDensity: '',
  leadTime: '',
  image: '',
  gallery: '',
  description: '',
  careInstructions: '',
  isFeatured: false,
  isNewArrival: false,
  isActive: true,
};

const currency = (amount) =>
  Number(amount || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

const AdminProducts = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const inventoryOnly = location.pathname.endsWith('/inventory');
  const featuredOnly = location.pathname.endsWith('/featured');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState('');
  const [formData, setFormData] = useState(blankProduct);

  const title = inventoryOnly
    ? 'Inventory Management'
    : featuredOnly
      ? 'Featured Products'
      : 'Product Catalogue';

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await api.get('/categories', { params: { includeInactive: true } });
      setCategories(data?.data || []);
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || requestError.message || 'Unable to load categories.');
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 20,
        search: search.trim() || undefined,
        featured: featuredOnly ? 'true' : undefined,
      };
      const { data } = await api.get('/products', { params });
      setProducts(data?.data || []);
      setTotalPages(data?.meta?.totalPages || 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [featuredOnly, page, search]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    const timer = window.setTimeout(fetchProducts, 250);
    return () => window.clearTimeout(timer);
  }, [fetchProducts]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNewProduct();
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('new');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category._id, category])),
    [categories]
  );

  function openNewProduct() {
    setEditId('');
    setFormData({ ...blankProduct, category: categories[0]?._id || '' });
    setFormError('');
    setShowModal(true);
  }

  const openEditProduct = (product) => {
    setEditId(product._id);
    setFormData({
      name: product.name || '',
      category: product.category?._id || product.category || '',
      price: String(product.price ?? ''),
      originalPrice: product.originalPrice == null ? '' : String(product.originalPrice),
      stock: String(product.stock ?? 0),
      origin: product.origin || '',
      dimensions: product.dimensions || '',
      material: product.material || '',
      knotDensity: product.knotDensity || '',
      leadTime: product.leadTime || '',
      image: product.image || '',
      gallery: (product.gallery || []).join('\n'),
      description: product.description || '',
      careInstructions: product.careInstructions || '',
      isFeatured: Boolean(product.isFeatured),
      isNewArrival: Boolean(product.isNewArrival),
      isActive: product.isActive !== false,
    });
    setFormError('');
    setShowModal(true);
  };

  const updateForm = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const uploadProductImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError('');
    try {
      const body = new FormData();
      body.append('image', file);
      body.append('folder', 'carpet-shop/products');
      const { data } = await api.post('/upload', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const imageUrl = data?.data?.url;
      if (!imageUrl) throw new Error('Image service returned no image URL.');
      setFormData((current) => ({
        ...current,
        image: imageUrl,
        gallery: current.gallery ? `${current.gallery}\n${imageUrl}` : imageUrl,
      }));
      setNotice('Image uploaded. Save the product to keep its image reference.');
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || requestError.message || 'Unable to upload image.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    const category = categoryById.get(formData.category);
    if (!category) {
      setFormError('Choose an existing category before saving this carpet.');
      setSaving(false);
      return;
    }
    const payload = {
      ...formData,
      category: category._id,
      categorySlug: category.slug,
      price: Number(formData.price),
      originalPrice: formData.originalPrice === '' ? null : Number(formData.originalPrice),
      stock: Number(formData.stock),
      gallery: formData.gallery.split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
    };
    delete payload.galleryText;

    try {
      if (editId) {
        await api.put(`/products/${editId}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setShowModal(false);
      setNotice(editId ? 'Carpet updated.' : 'Carpet added.');
      await fetchProducts();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || requestError.message || 'Unable to save carpet.');
    } finally {
      setSaving(false);
    }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from the catalog?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      setNotice('Carpet removed from the catalog.');
      await fetchProducts();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to delete carpet.');
    }
  };

  const updateStock = async (product, nextStock) => {
    const stock = Number(nextStock);
    if (!Number.isInteger(stock) || stock < 0 || stock === Number(product.stock)) return;
    try {
      await api.put(`/products/${product._id}`, { stock });
      setProducts((current) => current.map((item) => item._id === product._id ? { ...item, stock } : item));
      setNotice(`Stock updated for ${product.name}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update stock.');
    }
  };

  const toggleFeatured = async (product) => {
    try {
      await api.put(`/products/${product._id}`, { isFeatured: !product.isFeatured });
      setNotice(`${product.name} ${product.isFeatured ? 'removed from' : 'added to'} featured products.`);
      await fetchProducts();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update featured status.');
    }
  };

  if (loading) return <Loading message="Loading catalogue data..." />;

  return (
    <section className="admin-page admin-products-page">
      <header className="admin-products-toolbar">
        <div>
          <span className="admin-eyebrow">Catalog</span>
          <h1>{title}</h1>
          <p>Product records are loaded from the connected store database.</p>
        </div>
        {!inventoryOnly && !featuredOnly && (
          <button type="button" className="admin-button" onClick={openNewProduct} disabled={!categories.length}>
            <PackagePlus size={17} /> Add New Carpet
          </button>
        )}
      </header>

      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}</div>}
      {formError && !showModal && <div className="admin-inline-error" role="alert">{formError}</div>}

      <div className="admin-products-controls">
        <label className="admin-search-control">
          <Search size={17} />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search carpets..." />
        </label>
        <span className="admin-record-count">{products.length} records on this page</span>
      </div>

      {!categories.length && !inventoryOnly && (
        <div className="admin-state-card">
          <p>Create a category before adding products.</p>
          <Link className="admin-button" to="/admin/categories">Manage Categories</Link>
        </div>
      )}

      {products.length === 0 ? (
        <div className="admin-state-card"><p>No product records match this view.</p></div>
      ) : (
        <div className="admin-products-table-wrap">
          <table className="admin-table admin-products-table">
            <thead>
              <tr>
                <th>Carpet</th><th>Category</th><th>Price</th><th>Stock</th>
                {!inventoryOnly && <th>Featured</th>}
                <th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product._id}>
                  <td>
                    <div className="admin-product-cell">
                      <img src={product.image} alt="" />
                      <div><strong>{product.name}</strong><small>{product.dimensions || 'Dimensions not specified'}</small></div>
                    </div>
                  </td>
                  <td>{product.category?.name || product.categorySlug || '—'}</td>
                  <td>{currency(product.price)}</td>
                  <td>
                    {inventoryOnly ? (
                      <input
                        className="admin-stock-input"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={product.stock}
                        aria-label={`Stock for ${product.name}`}
                        onBlur={(event) => updateStock(product, event.target.value)}
                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                      />
                    ) : product.stock}
                  </td>
                  {!inventoryOnly && (
                    <td>
                      <button type="button" className={`admin-toggle ${product.isFeatured ? 'is-on' : ''}`} onClick={() => toggleFeatured(product)}>
                        {product.isFeatured ? 'Featured' : 'Not featured'}
                      </button>
                    </td>
                  )}
                  <td><span className={`admin-status-pill ${product.isActive === false ? 'status-cancelled' : 'status-delivered'}`}>{product.isActive === false ? 'Inactive' : 'Active'}</span></td>
                  <td>
                    <div className="admin-row-actions">
                      <button type="button" className="admin-icon-button" aria-label={`Edit ${product.name}`} onClick={() => openEditProduct(product)}><Edit size={16} /></button>
                      <button type="button" className="admin-icon-button is-danger" aria-label={`Delete ${product.name}`} onClick={() => removeProduct(product)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="admin-pagination">
          <button className="admin-button admin-button-muted" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button className="admin-button admin-button-muted" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      )}

      {showModal && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
            <header><div><span className="admin-eyebrow">Product record</span><h2 id="product-modal-title">{editId ? 'Edit carpet' : 'Add new carpet'}</h2></div><button type="button" className="admin-icon-button" onClick={() => setShowModal(false)} aria-label="Close">×</button></header>
            {formError && <div className="admin-inline-error" role="alert">{formError}</div>}
            <form className="admin-product-form" onSubmit={saveProduct}>
              <div className="admin-form-grid">
                <label>Product name<input name="name" value={formData.name} onChange={updateForm} required maxLength={160} /></label>
                <label>Category<select name="category" value={formData.category} onChange={updateForm} required><option value="">Select category</option>{categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
                <label>Price (INR)<input name="price" type="number" min="0" step="0.01" value={formData.price} onChange={updateForm} required /></label>
                <label>Original price (INR)<input name="originalPrice" type="number" min="0" step="0.01" value={formData.originalPrice} onChange={updateForm} /></label>
                <label>Stock quantity<input name="stock" type="number" min="0" step="1" value={formData.stock} onChange={updateForm} required /></label>
                <label>Origin<input name="origin" value={formData.origin} onChange={updateForm} /></label>
                <label>Dimensions<input name="dimensions" value={formData.dimensions} onChange={updateForm} /></label>
                <label>Material<input name="material" value={formData.material} onChange={updateForm} /></label>
                <label>Knot density<input name="knotDensity" value={formData.knotDensity} onChange={updateForm} /></label>
                <label>Availability / lead time<input name="leadTime" value={formData.leadTime} onChange={updateForm} /></label>
                <label className="admin-field-wide">Primary image URL<input name="image" type="url" value={formData.image} onChange={updateForm} required /></label>
                <label className="admin-field-wide admin-upload-label"><span>Upload image (JPEG, PNG or WebP; maximum 5 MB)</span><span className="admin-upload-control"><ImagePlus size={16} />{uploading ? 'Uploading...' : 'Choose image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={uploadProductImage} /></span></label>
                <label className="admin-field-wide">Gallery image URLs (one per line)<textarea name="gallery" rows={3} value={formData.gallery} onChange={updateForm} /></label>
                <label className="admin-field-wide">Description<textarea name="description" rows={4} value={formData.description} onChange={updateForm} required /></label>
                <label className="admin-field-wide">Care instructions<textarea name="careInstructions" rows={2} value={formData.careInstructions} onChange={updateForm} /></label>
              </div>
              <div className="admin-checkbox-row">
                <label><input type="checkbox" name="isFeatured" checked={formData.isFeatured} onChange={updateForm} /> Featured</label>
                <label><input type="checkbox" name="isNewArrival" checked={formData.isNewArrival} onChange={updateForm} /> New arrival</label>
                <label><input type="checkbox" name="isActive" checked={formData.isActive} onChange={updateForm} /> Active</label>
              </div>
              <footer className="admin-modal-actions">
                <button type="button" className="admin-button admin-button-muted" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="admin-button" disabled={saving || uploading}>{saving ? 'Saving...' : 'Save carpet'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminProducts;
