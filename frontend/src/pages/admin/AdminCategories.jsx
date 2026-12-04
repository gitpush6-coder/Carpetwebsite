import React, { useCallback, useEffect, useState } from 'react';
import { Edit, Plus, Tag, Trash2 } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminCategories.css';

const emptyCategory = { name: '', slug: '', description: '', image: '', isActive: true };

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState('');
  const [form, setForm] = useState(emptyCategory);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/categories', { params: { includeInactive: true } });
      setCategories(data?.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  const beginCreate = () => {
    setEditId('');
    setForm(emptyCategory);
    setFormError('');
    setShowModal(true);
  };

  const beginEdit = (category) => {
    setEditId(category._id);
    setForm({
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      image: category.image || '',
      isActive: category.isActive !== false,
    });
    setFormError('');
    setShowModal(true);
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editId) await api.put(`/categories/${editId}`, form);
      else await api.post('/categories', form);
      setShowModal(false);
      setNotice(editId ? 'Category updated.' : 'Category created.');
      await loadCategories();
    } catch (requestError) {
      setFormError(requestError.response?.data?.message || requestError.message || 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const removeCategory = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    try {
      await api.delete(`/categories/${category._id}`);
      setNotice('Category deleted.');
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to delete category.');
    }
  };

  if (loading) return <Loading message="Loading categories..." />;

  return (
    <section className="admin-page admin-category-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Catalog</span><h1>Categories</h1><p>Manage store categories and their product associations.</p></div>
        <button type="button" className="admin-button" onClick={beginCreate}><Plus size={17} /> Add Category</button>
      </header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={loadCategories}>Retry</button></div>}
      {categories.length ? (
        <div className="admin-category-grid">
          {categories.map((category) => (
            <article className="admin-category-card" key={category._id}>
              {category.image ? <img src={category.image} alt="" /> : <div className="admin-category-image-empty"><Tag size={28} /></div>}
              <div className="admin-category-copy">
                <div className="admin-category-title-row"><h2>{category.name}</h2><span className={`admin-status-pill ${category.isActive === false ? 'status-cancelled' : 'status-delivered'}`}>{category.isActive === false ? 'Inactive' : 'Active'}</span></div>
                <p>{category.description || 'No description provided.'}</p>
                <small>{category.productCount || 0} products · /{category.slug}</small>
              </div>
              <div className="admin-row-actions">
                <button type="button" className="admin-icon-button" aria-label={`Edit ${category.name}`} onClick={() => beginEdit(category)}><Edit size={16} /></button>
                <button type="button" className="admin-icon-button is-danger" aria-label={`Delete ${category.name}`} onClick={() => removeCategory(category)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-state-card"><p>No categories are stored in the database yet.</p><button className="admin-button" type="button" onClick={beginCreate}><Plus size={16} /> Create first category</button></div>
      )}
      {showModal && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <section className="admin-modal admin-category-modal" role="dialog" aria-modal="true" aria-labelledby="category-modal-title">
            <header><div><span className="admin-eyebrow">Catalog structure</span><h2 id="category-modal-title">{editId ? 'Edit category' : 'Add category'}</h2></div><button type="button" className="admin-icon-button" aria-label="Close" onClick={() => setShowModal(false)}>×</button></header>
            {formError && <div className="admin-inline-error" role="alert">{formError}</div>}
            <form className="admin-product-form" onSubmit={saveCategory}>
              <div className="admin-form-grid">
                <label>Name<input value={form.name} maxLength={80} required onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
                <label>Slug<input value={form.slug} placeholder="Generated from name if blank" onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} /></label>
                <label className="admin-field-wide">Image URL<input type="url" value={form.image} onChange={(event) => setForm((current) => ({ ...current, image: event.target.value }))} /></label>
                <label className="admin-field-wide">Description<textarea rows={4} maxLength={500} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label>
              </div>
              <div className="admin-checkbox-row"><label><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /> Active</label></div>
              <footer className="admin-modal-actions">
                <button type="button" className="admin-button admin-button-muted" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="admin-button" disabled={saving}>{saving ? 'Saving...' : 'Save category'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminCategories;
