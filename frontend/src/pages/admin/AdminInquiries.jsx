import React, { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, Trash2 } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminInquiries.css';

const STATUSES = ['New', 'In Progress', 'Resolved', 'Closed'];

const AdminInquiries = () => {
  const [inquiries, setInquiries] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({ status: 'New', adminNotes: '' });

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/inquiries', {
        params: { page, limit: 20, status: statusFilter || undefined },
      });
      setInquiries(data?.data || []);
      setPages(data?.meta?.pages || 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load consultation requests.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { loadInquiries(); }, [loadInquiries]);

  const openInquiry = (inquiry) => {
    setSelected(inquiry);
    setDraft({ status: inquiry.status, adminNotes: inquiry.adminNotes || '' });
    setError('');
  };

  const saveInquiry = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch(`/inquiries/${selected._id}`, draft);
      const updated = data?.data || data;
      setInquiries((current) => current.map((item) => item._id === updated._id ? updated : item));
      setSelected(updated);
      setNotice('Consultation request updated.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update consultation request.');
    } finally {
      setSaving(false);
    }
  };

  const removeInquiry = async (inquiry) => {
    if (!window.confirm(`Permanently delete the request from ${inquiry.fullName}?`)) return;
    try {
      await api.delete(`/inquiries/${inquiry._id}`);
      setInquiries((current) => current.filter((item) => item._id !== inquiry._id));
      setSelected(null);
      setNotice('Consultation request deleted.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to delete consultation request.');
    }
  };

  if (loading) return <Loading message="Loading consultation requests..." />;

  return (
    <section className="admin-page admin-inquiries-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Client relations</span><h1>Bespoke & Contact Enquiries</h1><p>Review and update consultation requests received through the storefront.</p></div>
        <button type="button" className="admin-button admin-button-muted" onClick={loadInquiries}><RefreshCw size={16} /> Refresh</button>
      </header>
      <div className="admin-inquiry-filter">
        <label>Status
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
            <option value="">All requests</option>
            {STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
          </select>
        </label>
        <span>{inquiries.length} requests · page {page} of {pages}</span>
      </div>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}</div>}
      {inquiries.length ? (
        <div className="admin-table-scroll admin-inquiry-table">
          <table className="admin-table">
            <thead><tr><th>Client</th><th>Interest</th><th>Received</th><th>Status</th><th>Review</th></tr></thead>
            <tbody>{inquiries.map((inquiry) => (
              <tr key={inquiry._id}>
                <td><strong>{inquiry.fullName}</strong><small className="admin-table-subtext">{inquiry.email}{inquiry.phone ? ` · ${inquiry.phone}` : ''}</small></td>
                <td>{inquiry.serviceType || inquiry.carpetStyle || 'Consultation'}<small className="admin-table-subtext">{inquiry.roomDimensions}</small></td>
                <td>{new Date(inquiry.createdAt).toLocaleDateString('en-IN')}</td>
                <td><span className={`admin-inquiry-status status-${inquiry.status.toLowerCase().replace(/\s+/g, '-')}`}>{inquiry.status}</span></td>
                <td><button type="button" className="admin-icon-button" aria-label={`Review request from ${inquiry.fullName}`} onClick={() => openInquiry(inquiry)}><Eye size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="admin-state-card"><p>No consultation requests are stored for this filter.</p></div>}
      <div className="admin-pagination">
        <button className="admin-button admin-button-muted" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button className="admin-button admin-button-muted" type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
      </div>
      {selected && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="admin-modal admin-inquiry-modal" role="dialog" aria-modal="true" aria-labelledby="inquiry-title">
            <header><div><span className="admin-eyebrow">Consultation request</span><h2 id="inquiry-title">{selected.fullName}</h2><p>{selected.email}{selected.phone ? ` · ${selected.phone}` : ''}</p></div><button type="button" className="admin-icon-button" aria-label="Close" onClick={() => setSelected(null)}>×</button></header>
            <dl className="admin-inquiry-details">
              <div><dt>Service</dt><dd>{selected.serviceType || 'Not specified'}</dd></div>
              <div><dt>Collection interest</dt><dd>{selected.carpetStyle || 'Not specified'}</dd></div>
              <div><dt>Space dimensions</dt><dd>{selected.roomDimensions || 'Not specified'}</dd></div>
              <div><dt>Received</dt><dd>{new Date(selected.createdAt).toLocaleString('en-IN')}</dd></div>
              <div className="admin-inquiry-message"><dt>Message</dt><dd>{selected.message}</dd></div>
            </dl>
            <form className="admin-product-form" onSubmit={saveInquiry}>
              <div className="admin-form-grid">
                <label>Status<select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>{STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
                <label className="admin-field-wide">Internal notes<textarea rows={3} maxLength={2000} value={draft.adminNotes} onChange={(event) => setDraft((current) => ({ ...current, adminNotes: event.target.value }))} /></label>
              </div>
              <footer className="admin-modal-actions">
                <button type="button" className="admin-icon-button is-danger" aria-label="Delete enquiry" onClick={() => removeInquiry(selected)}><Trash2 size={16} /> Delete</button>
                <button type="button" className="admin-button admin-button-muted" onClick={() => setSelected(null)}>Close</button>
                <button type="submit" className="admin-button" disabled={saving}>{saving ? 'Saving...' : 'Save updates'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminInquiries;
