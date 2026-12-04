import React, { useCallback, useEffect, useState } from 'react';
import { Edit, Layers, Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminCollections.css';

const blankCollection = {
  name: '',
  slug: '',
  description: '',
  image: '',
  products: [],
  isFeatured: false,
  isActive: true,
  sortOrder: 0,
};

const AdminCollections = () => {
  const [collections, setCollections] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(blankCollection);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [collectionResponse, productResponse] = await Promise.all([
        api.get('/collections/admin'),
        api.get('/products', { params: { limit: 100 } }),
      ]);
      setCollections(collectionResponse.data?.data || []);
      setProducts(productResponse.data?.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load collection data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const startCreate = () => {
    setEditingId('');
    setForm(blankCollection);
    setFormError('');
    setShowModal(true);
  };

  const startEdit = (collection) => {
    setEditingId(collection._id);
    setForm({
      name: collection.name || '',
      slug: collection.slug || '',
      description: collection.description || '',
      image: collection.image || '',
      products: (collection.products || []).map((product) => product._id),
      isFeatured: Boolean(collection.isFeatured),
      isActive: collection.isActive !== false,
      sortOrder: collection.sortOrder || 0,
    });
    setFormError('');
    setShowModal(true);
  };

  const toggleProduct = (productId) => {
    setForm((current) => ({
      ...current,
      products: current.products.includes(productId)
        ? current.products.filter((id) => id !== productId)
        : [...current.products, productId],
    }));
  };

  const saveCollection = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editingId) await api.put(`/collections/${editingId}`, form);
      else await api.post('/collections', form);
      setShowModal(false);
      setNotice(editingId ? 'Collection updated.' : 'Collection created.');
      await loadData();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || requestError.message || 'Unable to save collection.');
    } finally {
      setSaving(false);
    }
  };

  const removeCollection = async (collection) => {
    if (!window.confirm(`Delete collection "${collection.name}"? Products will remain in the catalog.`)) return;
    try {
      await api.delete(`/collections/${collection._id}`);
      setNotice('Collection deleted.');
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to delete collection.');
    }
  };

  if (loading) return <Loading message="Loading collections..." />;

  return (
    <section className="admin-page admin-collections-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Catalog</span><h1>Collections</h1><p>Curate product groupings and their storefront presentation.</p></div>
        <button type="button" className="admin-button" onClick={startCreate}><Plus size={17} /> Add Collection</button>
      </header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={loadData}>Retry</button></div>}
      {collections.length ? (
        <div className="admin-collection-grid">
          {collections.map((collection) => (
            <article className="admin-collection-card" key={collection._id}>
              {collection.image ? <img src={collection.image} alt="" /> : <div className="admin-collection-image-empty"><Layers size={28} /></div>}
              <div className="admin-collection-copy">
                <div className="admin-collection-title"><h2>{collection.name}</h2><span className={`admin-status-pill ${collection.isActive ? 'status-delivered' : 'status-cancelled'}`}>{collection.isActive ? 'Active' : 'Inactive'}</span></div>
                <p>{collection.description || 'No description provided.'}</p>
                <small>/{collection.slug} · {collection.products?.length || 0} products{collection.isFeatured ? ' · Featured' : ''}</small>
              </div>
              <div className="admin-row-actions">
                <button type="button" className="admin-icon-button" aria-label={`Edit ${collection.name}`} onClick={() => startEdit(collection)}><Edit size={16} /></button>
                <button type="button" className="admin-icon-button is-danger" aria-label={`Delete ${collection.name}`} onClick={() => removeCollection(collection)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="admin-state-card"><p>No collections are stored in the database yet.</p><button type="button" className="admin-button" onClick={startCreate}><Plus size={16} /> Create first collection</button></div>}
      {showModal && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <section className="admin-modal admin-collection-modal" role="dialog" aria-modal="true" aria-labelledby="collection-title">
            <header><div><span className="admin-eyebrow">Catalog structure</span><h2 id="collection-title">{editingId ? 'Edit collection' : 'Add collection'}</h2></div><button type="button" className="admin-icon-button" aria-label="Close" onClick={() => setShowModal(false)}>×</button></header>
            {formError && <div className="admin-inline-error" role="alert">{formError}</div>}
            <form className="admin-product-form" onSubmit={saveCollection}>
              <div className="admin-form-grid">
                <label>Name<input value={form.name} maxLength={100} required onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
                <label>Slug<input value={form.slug} placeholder="Generated from name if blank" onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} /></label>
                <label>Sort order<input type="number" min="0" step="1" value={form.sortOrder} onChange={(event) => setForm((current) => ({ ...current, sortOrder: Number(event.target.value) }))} /></label>
                <label className="admin-field-wide">Image URL<input type="url" value={form.image} onChange={(event) => setForm((current) => ({ ...current, image: event.target.value }))} /></label>
                <label className="admin-field-wide">Description<textarea rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label>
              </div>
              <div className="admin-checkbox-row">
                <label><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /> Active</label>
                <label><input type="checkbox" checked={form.isFeatured} onChange={(event) => setForm((current) => ({ ...current, isFeatured: event.target.checked }))} /> Featured</label>
              </div>
              <fieldset className="admin-collection-products">
                <legend>Products in this collection</legend>
                {products.length ? products.map((product) => (
                  <label key={product._id}><input type="checkbox" checked={form.products.includes(product._id)} onChange={() => toggleProduct(product._id)} /><span>{product.name}<small>{product.category?.name || product.categorySlug || 'Uncategorised'}</small></span></label>
                )) : <p>No catalog products are available to associate.</p>}
              </fieldset>
              <footer className="admin-modal-actions">
                <button type="button" className="admin-button admin-button-muted" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="admin-button" disabled={saving}>{saving ? 'Saving...' : 'Save collection'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminCollections;
