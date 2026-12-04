import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import { CONTACT_CONTENT_DEFAULTS } from '../../data/storefrontDefaults.js';

const toForm = (content = {}) => ({
  ...CONTACT_CONTENT_DEFAULTS,
  ...content,
  serviceOptionsText: (content.serviceOptions || CONTACT_CONTENT_DEFAULTS.serviceOptions).join('\n'),
  styleOptionsText: (content.styleOptions || CONTACT_CONTENT_DEFAULTS.styleOptions).join('\n'),
  footerSocialProfilesText: JSON.stringify(content.footerSocialProfiles || CONTACT_CONTENT_DEFAULTS.footerSocialProfiles, null, 2),
});

const fields = [
  ['contactHeroTitle', 'Contact page heading'], ['contactHeroSubtitle', 'Contact page description'],
  ['contactFormTitle', 'Form heading'], ['contactFormDescription', 'Form description'],
  ['consultationHeading', 'Consultation details heading'], ['consultationDescription', 'Consultation details'],
  ['responseDescription', 'Response information'], ['businessPhone', 'Business phone'],
  ['businessEmail', 'Business email'], ['businessAddress', 'Business address'],
  ['footerBrand', 'Footer brand name'], ['footerDescription', 'Footer description'],
  ['footerContactDescription', 'Footer contact description'],
];

const AdminContactSettings = () => {
  const [form, setForm] = useState(() => toForm());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/storefront/contact/admin').then(({ data }) => {
      if (active) setForm(toForm(data?.data || {}));
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || requestError.message || 'Unable to load contact settings.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = { ...form,
        serviceOptions: form.serviceOptionsText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        styleOptions: form.styleOptionsText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        footerSocialProfiles: JSON.parse(form.footerSocialProfilesText),
      };
      delete payload.serviceOptionsText; delete payload.styleOptionsText; delete payload.footerSocialProfilesText;
      delete payload._id; delete payload.key; delete payload.createdAt; delete payload.updatedAt; delete payload.__v;
      const { data } = await api.put('/storefront/contact', payload);
      setForm(toForm(data?.data || payload)); setNotice('Contact and footer settings saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Check social profile JSON and try again.');
    } finally { setSaving(false); }
  };

  if (loading) return <Loading message="Loading contact settings..." />;
  return (
    <section className="admin-page admin-storefront-page">
      <header className="admin-products-toolbar"><div><span className="admin-eyebrow">Website content</span><h1>Bespoke, Contact & Footer</h1><p>Manage the existing inquiry page choices, contact information and footer copy.</p></div></header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}</div>}
      <form className="admin-storefront-form" onSubmit={save}>
        <section className="admin-storefront-group"><div className="admin-storefront-group-heading"><span className="admin-eyebrow">Bespoke enquiries</span><h2>Contact page and business details</h2></div>
          <div className="admin-form-grid">{fields.slice(0, 10).map(([name, label]) => <label key={name} className={['contactHeroSubtitle', 'contactFormDescription', 'consultationDescription', 'responseDescription', 'businessAddress'].includes(name) ? 'admin-field-wide' : ''}>{label}{name.endsWith('Subtitle') || name.endsWith('Description') || name === 'businessAddress' ? <textarea rows={3} value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /> : <input type={name === 'businessEmail' ? 'email' : 'text'} value={form[name] || ''} onChange={(event) => update(name, event.target.value)} />}</label>)}</div>
          <div className="admin-form-grid"><label>Consultation service options (one per line)<textarea rows={6} value={form.serviceOptionsText} onChange={(event) => update('serviceOptionsText', event.target.value)} /></label><label>Collection/style options (one per line)<textarea rows={6} value={form.styleOptionsText} onChange={(event) => update('styleOptionsText', event.target.value)} /></label></div>
        </section>
        <section className="admin-storefront-group"><div className="admin-storefront-group-heading"><span className="admin-eyebrow">Shared footer</span><h2>Brand, contact and social profiles</h2></div>
          <div className="admin-form-grid">{fields.slice(10).map(([name, label]) => <label key={name}>{label}<textarea rows={2} value={form[name] || ''} onChange={(event) => update(name, event.target.value)} /></label>)}</div>
          <label className="admin-field-wide">Social profiles (JSON array with name and URL)<textarea rows={7} value={form.footerSocialProfilesText} onChange={(event) => update('footerSocialProfilesText', event.target.value)} /></label>
        </section>
        <footer className="admin-storefront-save"><button className="admin-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving...' : 'Save contact settings'}</button></footer>
      </form>
    </section>
  );
};

export default AdminContactSettings;
