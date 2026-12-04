import React, { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import { HOMEPAGE_CONTENT_DEFAULTS } from '../../data/storefrontDefaults.js';
import './AdminStorefront.css';

const defaults = {
  ...HOMEPAGE_CONTENT_DEFAULTS,
  heroEyebrow: 'Artisan Hand-Knotted Floor Art',
  heroTitle: 'Timeless Elegance Woven by Hand.',
  heroSubtitle: 'Explore authentic Persian motifs, fine Kashmiri silk, and contemporary bespoke rugs knotted across hundreds of hours by skilled artisan weavers.',
  heroImage: '',
  primaryCtaLabel: 'Explore Catalog',
  secondaryCtaLabel: 'Learn About Our Craft',
  categoryHeading: 'Explore by Style & Provenance',
  categoryDescription: 'Browse classical Persian designs, pure Kashmiri silk, Moroccan high-pile weaves, and modernist architectural patterns.',
  featuredHeading: 'Featured Carpet Selections',
  ctaEyebrow: 'Curated Discovery',
  ctaHeading: 'Find the Right Rug for Your Interior',
  ctaDescription: 'Browse our complete catalog of authenticated hand-knotted carpets or consult with our advisory team for custom sizing and inquiries.',
};

const toForm = (content = {}) => {
  const merged = { ...defaults, ...content };
  return {
    ...merged,
    heroMetricsText: JSON.stringify(merged.heroMetrics, null, 2),
    valuePillarsText: JSON.stringify(merged.valuePillars, null, 2),
    spotlightPerksText: merged.spotlightPerks.join('\n'),
    homeSectionSettingsText: JSON.stringify(merged.homeSectionSettings, null, 2),
  };
};

const fields = [
  ['heroEyebrow', 'Hero eyebrow', 100],
  ['heroTitle', 'Hero headline', 180],
  ['heroSubtitle', 'Hero description', 700],
  ['heroImage', 'Hero image URL', 1000],
  ['primaryCtaLabel', 'Primary button label', 80],
  ['secondaryCtaLabel', 'Secondary button label', 80],
  ['categoryHeading', 'Style & provenance heading', 160],
  ['categoryDescription', 'Style & provenance description', 500],
  ['featuredHeading', 'Featured section heading', 160],
  ['ctaEyebrow', 'Closing section eyebrow', 100],
  ['ctaHeading', 'Closing section heading', 160],
  ['ctaDescription', 'Closing section description', 500],
];

const AdminStorefront = () => {
  const [form, setForm] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/storefront/homepage/admin');
      setForm(toForm(data?.data || {}));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load homepage content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadContent(); }, [loadContent]);

  const saveContent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        heroMetrics: JSON.parse(form.heroMetricsText),
        valuePillars: JSON.parse(form.valuePillarsText),
        spotlightPerks: form.spotlightPerksText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        homeSectionSettings: JSON.parse(form.homeSectionSettingsText),
      };
      delete payload.heroMetricsText;
      delete payload.valuePillarsText;
      delete payload.spotlightPerksText;
      delete payload.homeSectionSettingsText;
      const { data } = await api.put('/storefront/homepage', payload);
      setForm(toForm(data?.data || payload));
      setNotice('Homepage content saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to save homepage content.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading message="Loading homepage content..." />;

  return (
    <section className="admin-page admin-storefront-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Store management</span><h1>Homepage & Storefront Content</h1><p>Update homepage copy and the hero banner. Changes are saved to the connected database.</p></div>
      </header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={loadContent}>Retry</button></div>}
      <form className="admin-storefront-form" onSubmit={saveContent}>
        <section className="admin-storefront-group">
          <div className="admin-storefront-group-heading"><span className="admin-eyebrow">Primary banner</span><h2>Hero content</h2></div>
          <div className="admin-form-grid">
            {fields.slice(0, 6).map(([name, label, maxLength]) => (
              <label className={['heroSubtitle', 'heroImage'].includes(name) ? 'admin-field-wide' : ''} key={name}>{label}
                {name === 'heroSubtitle' ? <textarea rows={3} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />
                  : <input type={name === 'heroImage' ? 'url' : 'text'} required={['heroTitle', 'primaryCtaLabel', 'secondaryCtaLabel'].includes(name)} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />}
              </label>
            ))}
          </div>
          {form.heroImage && <img className="admin-storefront-preview" src={form.heroImage} alt="Hero banner preview" />}
        </section>
        <section className="admin-storefront-group">
          <div className="admin-storefront-group-heading"><span className="admin-eyebrow">Homepage sections</span><h2>Metrics, highlights and section layout</h2></div>
          <div className="admin-form-grid">
            <label className="admin-field-wide">Hero metrics (JSON array with value and label)<textarea rows={7} value={form.heroMetricsText} onChange={(event) => setForm((current) => ({ ...current, heroMetricsText: event.target.value }))} /></label>
            <label className="admin-field-wide">Value pillars (JSON array with title and description)<textarea rows={9} value={form.valuePillarsText} onChange={(event) => setForm((current) => ({ ...current, valuePillarsText: event.target.value }))} /></label>
            <label>Artisan spotlight image URL<input type="url" value={form.spotlightImage} onChange={(event) => setForm((current) => ({ ...current, spotlightImage: event.target.value }))} /></label>
            <label>Spotlight badge<input value={form.spotlightBadge} onChange={(event) => setForm((current) => ({ ...current, spotlightBadge: event.target.value }))} /></label>
            <label>Spotlight floating text<input value={form.spotlightFloatingText} onChange={(event) => setForm((current) => ({ ...current, spotlightFloatingText: event.target.value }))} /></label>
            <label>Spotlight eyebrow<input value={form.spotlightEyebrow} onChange={(event) => setForm((current) => ({ ...current, spotlightEyebrow: event.target.value }))} /></label>
            <label>Spotlight heading<input value={form.spotlightHeading} onChange={(event) => setForm((current) => ({ ...current, spotlightHeading: event.target.value }))} /></label>
            <label className="admin-field-wide">Spotlight description<textarea rows={4} value={form.spotlightDescription} onChange={(event) => setForm((current) => ({ ...current, spotlightDescription: event.target.value }))} /></label>
            <label className="admin-field-wide">Spotlight highlights (one per line)<textarea rows={5} value={form.spotlightPerksText} onChange={(event) => setForm((current) => ({ ...current, spotlightPerksText: event.target.value }))} /></label>
            <label className="admin-field-wide">Sections (JSON array with key, visible, order)<textarea rows={9} value={form.homeSectionSettingsText} onChange={(event) => setForm((current) => ({ ...current, homeSectionSettingsText: event.target.value }))} /></label>
          </div>
        </section>
        <section className="admin-storefront-group">
          <div className="admin-storefront-group-heading"><span className="admin-eyebrow">Homepage galleries</span><h2>Section headings and descriptions</h2></div>
          <div className="admin-form-grid">
            {fields.slice(6, 9).map(([name, label, maxLength]) => (
              <label className={name === 'categoryDescription' ? 'admin-field-wide' : ''} key={name}>{label}
                {name === 'categoryDescription' ? <textarea rows={3} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />
                  : <input required={['categoryHeading', 'featuredHeading'].includes(name)} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />}
              </label>
            ))}
          </div>
        </section>
        <section className="admin-storefront-group">
          <div className="admin-storefront-group-heading"><span className="admin-eyebrow">Closing feature</span><h2>Call to action</h2></div>
          <div className="admin-form-grid">
            {fields.slice(9).map(([name, label, maxLength]) => (
              <label className={name === 'ctaDescription' ? 'admin-field-wide' : ''} key={name}>{label}
                {name === 'ctaDescription' ? <textarea rows={3} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />
                  : <input required={name === 'ctaHeading'} maxLength={maxLength} value={form[name]} onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />}
              </label>
            ))}
          </div>
        </section>
        <footer className="admin-storefront-save"><button className="admin-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving...' : 'Save homepage content'}</button></footer>
      </form>
    </section>
  );
};

export default AdminStorefront;
