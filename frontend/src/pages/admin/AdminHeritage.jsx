import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import { HERITAGE_CONTENT_DEFAULTS } from '../../data/storefrontDefaults.js';

const toForm = (content = HERITAGE_CONTENT_DEFAULTS) => ({
  ...HERITAGE_CONTENT_DEFAULTS,
  ...content,
  storyParagraphsText: (content.storyParagraphs || HERITAGE_CONTENT_DEFAULTS.storyParagraphs).join('\n\n'),
  processStepsText: JSON.stringify(content.processSteps || HERITAGE_CONTENT_DEFAULTS.processSteps, null, 2),
  materialsText: JSON.stringify(content.materials || HERITAGE_CONTENT_DEFAULTS.materials, null, 2),
});

const textFields = [
  ['heritageHeroEyebrow', 'Hero eyebrow'], ['heritageHeroTitle', 'Hero heading'],
  ['heritageHeroSubtitle', 'Hero description'], ['storyImage', 'Story image URL'],
  ['storyImageAlt', 'Story image alt text'], ['storyStampTop', 'Image stamp top'],
  ['storyStampBottom', 'Image stamp bottom'], ['storyEyebrow', 'Story eyebrow'],
  ['storyHeading', 'Story heading'], ['quote', 'Quote'], ['quoteAuthor', 'Quote attribution'],
  ['processEyebrow', 'Process eyebrow'], ['processHeading', 'Process heading'],
  ['processDescription', 'Process description'], ['materialsEyebrow', 'Materials eyebrow'],
  ['materialsHeading', 'Materials heading'], ['materialsDescription', 'Materials description'],
  ['heritageCtaHeading', 'Closing heading'], ['heritageCtaDescription', 'Closing description'],
];

const AdminHeritage = () => {
  const [form, setForm] = useState(() => toForm());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/storefront/heritage/admin').then(({ data }) => {
      if (active) setForm(toForm(data?.data || {}));
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || requestError.message || 'Unable to load heritage content.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = { ...form,
        storyParagraphs: form.storyParagraphsText.split(/\r?\n\s*\r?\n/).map((item) => item.trim()).filter(Boolean),
        processSteps: JSON.parse(form.processStepsText),
        materials: JSON.parse(form.materialsText),
      };
      delete payload.storyParagraphsText; delete payload.processStepsText; delete payload.materialsText;
      delete payload._id; delete payload.key; delete payload.createdAt; delete payload.updatedAt; delete payload.__v;
      const { data } = await api.put('/storefront/heritage', payload);
      setForm(toForm(data?.data || payload)); setNotice('Heritage content saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Check the structured process/material JSON and try again.');
    } finally { setSaving(false); }
  };

  if (loading) return <Loading message="Loading heritage content..." />;
  return (
    <section className="admin-page admin-storefront-page">
      <header className="admin-products-toolbar"><div><span className="admin-eyebrow">Website content</span><h1>Our Heritage</h1><p>Edit the current heritage page sections and imagery.</p></div></header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}</div>}
      <form className="admin-storefront-form" onSubmit={save}>
        <section className="admin-storefront-group"><div className="admin-storefront-group-heading"><span className="admin-eyebrow">Page introduction</span><h2>Hero and story</h2></div>
          <div className="admin-form-grid">{textFields.slice(0, 9).map(([name, label]) => <label key={name} className={['heritageHeroSubtitle', 'storyImage'].includes(name) ? 'admin-field-wide' : ''}>{label}<input type={name === 'storyImage' ? 'url' : 'text'} value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /></label>)}</div>
          <label className="admin-field-wide">Story paragraphs (separate paragraphs with a blank line)<textarea rows={6} value={form.storyParagraphsText} onChange={(event) => update('storyParagraphsText', event.target.value)} /></label>
          <div className="admin-form-grid">{textFields.slice(9, 11).map(([name, label]) => <label key={name} className="admin-field-wide">{label}<textarea rows={3} value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /></label>)}</div>
        </section>
        <section className="admin-storefront-group"><div className="admin-storefront-group-heading"><span className="admin-eyebrow">Craft process</span><h2>Process steps</h2></div>
          <div className="admin-form-grid">{textFields.slice(11, 14).map(([name, label]) => <label key={name}>{label}<input value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /></label>)}</div>
          <label className="admin-field-wide">Process steps (JSON array with phase, title, description)<textarea rows={12} value={form.processStepsText} onChange={(event) => update('processStepsText', event.target.value)} /></label>
        </section>
        <section className="admin-storefront-group"><div className="admin-storefront-group-heading"><span className="admin-eyebrow">Materials and dyes</span><h2>Quality details</h2></div>
          <div className="admin-form-grid">{textFields.slice(14).map(([name, label]) => <label key={name}>{label}<input value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /></label>)}</div>
          <label className="admin-field-wide">Materials (JSON array with number, title, description)<textarea rows={12} value={form.materialsText} onChange={(event) => update('materialsText', event.target.value)} /></label>
        </section>
        <footer className="admin-storefront-save"><button className="admin-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving...' : 'Save heritage content'}</button></footer>
      </form>
    </section>
  );
};

export default AdminHeritage;
