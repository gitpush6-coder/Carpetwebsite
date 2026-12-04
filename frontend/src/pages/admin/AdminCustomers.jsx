import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Search, Users, Save } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminCustomers.css';

const money = (value) => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

const AdminCustomers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('all');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [customerDraft, setCustomerDraft] = useState(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/users');
      setCustomers((data?.data || []).filter((user) => user.role === 'customer'));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchesSearch = !term || [customer.name, customer.email, customer.phone].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesStatus = accountFilter === 'all' || (accountFilter === 'active' ? customer.isActive : !customer.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [customers, search, accountFilter]);

  const viewCustomer = async (customer) => {
    setSelectedCustomer(customer);
    setCustomerDraft({ name: customer.name || '', phone: customer.phone || '', address: { street: '', city: '', state: '', postalCode: '', country: '', ...(customer.address || {}) } });
    setOrders([]);
    setOrdersLoading(true);
    try {
      const { data } = await api.get(`/admin/users/${customer._id}/orders`);
      setOrders(data?.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load customer orders.');
    } finally {
      setOrdersLoading(false);
    }
  };

  const saveCustomer = async (event) => {
    event.preventDefault();
    if (!selectedCustomer || !customerDraft) return;
    setSavingCustomer(true); setError('');
    try {
      const { data } = await api.put(`/admin/users/${selectedCustomer._id}`, customerDraft);
      const updated = data?.data;
      setSelectedCustomer(updated);
      setCustomerDraft({ name: updated.name, phone: updated.phone || '', address: updated.address || {} });
      setCustomers((current) => current.map((customer) => customer._id === updated._id ? updated : customer));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to save customer profile.');
    } finally { setSavingCustomer(false); }
  };

  const toggleCustomerStatus = async (customer) => {
    const isActive = !customer.isActive;
    if (!window.confirm(`${isActive ? 'Activate' : 'Deactivate'} ${customer.name}'s account?`)) return;
    try {
      const { data } = await api.put(`/admin/users/${customer._id}`, { isActive });
      const updated = data?.data;
      setCustomers((current) => current.map((item) => item._id === updated._id ? updated : item));
      if (selectedCustomer?._id === updated._id) setSelectedCustomer(updated);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update account status.');
    }
  };

  if (loading) return <Loading message="Loading customer records..." />;

  return (
    <section className="admin-page admin-customers-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Sales</span><h1>User Management</h1><p>Registered customer profiles, account status and purchase history.</p></div>
        <span className="admin-customer-count"><Users size={16} /> {customers.length} customers</span>
      </header>
      <div className="admin-user-filters"><label className="admin-search-control"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or phone..." /></label><select aria-label="Filter by account status" value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}><option value="all">All accounts</option><option value="active">Active</option><option value="blocked">Blocked</option></select></div>
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={loadCustomers}>Retry</button></div>}
      {filteredCustomers.length ? (
        <div className="admin-table-scroll admin-customers-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Total spent</th><th>Location</th><th>Joined</th><th>Account</th><th>Details</th></tr></thead>
            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer._id}>
                  <td><strong>{customer.name}</strong><small className="admin-table-subtext">{customer.email}</small></td>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.totalOrders || 0}</td>
                  <td>{money(customer.totalSpent)}</td>
                  <td>{[customer.address?.city, customer.address?.state].filter(Boolean).join(', ') || '—'}</td>
                  <td>{customer.createdAt ? new Date(customer.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                  <td><button type="button" className={`admin-status-pill ${customer.isActive ? 'status-delivered' : 'status-cancelled'}`} onClick={() => toggleCustomerStatus(customer)}>{customer.isActive ? 'Active · Deactivate' : 'Inactive · Activate'}</button></td>
                  <td><button type="button" className="admin-icon-button" aria-label={`View ${customer.name}`} onClick={() => viewCustomer(customer)}><Eye size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-state-card"><p>{customers.length ? 'No customers match your search.' : 'No customer accounts are stored in the database.'}</p></div>
      )}
      {selectedCustomer && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCustomer(null); }}>
          <section className="admin-modal admin-customer-modal" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title">
            <header><div><span className="admin-eyebrow">Customer profile</span><h2 id="customer-modal-title">{selectedCustomer.name}</h2><p>{selectedCustomer.email}</p></div><button type="button" className="admin-icon-button" aria-label="Close" onClick={() => setSelectedCustomer(null)}>×</button></header>
            {customerDraft && <form onSubmit={saveCustomer} className="admin-customer-edit-form">
              <div className="admin-customer-edit-grid">
                <label>Name<input required minLength={2} maxLength={80} value={customerDraft.name} onChange={(event) => setCustomerDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                <label>Phone<input maxLength={40} value={customerDraft.phone} onChange={(event) => setCustomerDraft((draft) => ({ ...draft, phone: event.target.value }))} /></label>
                {['street', 'city', 'state', 'postalCode', 'country'].map((field) => <label key={field}>{field === 'postalCode' ? 'Postal code' : field[0].toUpperCase() + field.slice(1)}<input maxLength={120} value={customerDraft.address?.[field] || ''} onChange={(event) => setCustomerDraft((draft) => ({ ...draft, address: { ...draft.address, [field]: event.target.value } }))} /></label>)}
              </div>
              <button type="submit" className="admin-button" disabled={savingCustomer}><Save size={16} />{savingCustomer ? 'Saving...' : 'Save customer profile'}</button>
            </form>}
            <h3>Order history</h3>
            {ordersLoading ? <p>Loading order history...</p> : orders.length ? (
              <div className="admin-table-scroll">
                <table className="admin-table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th>Total</th></tr></thead><tbody>
                  {orders.map((order) => <tr key={order._id}><td className="admin-mono">#{String(order._id).slice(-8).toUpperCase()}</td><td>{new Date(order.createdAt).toLocaleDateString('en-IN')}</td><td>{order.status}</td><td>{order.isPaid ? 'Paid' : 'Unpaid'}</td><td>{money(order.totalPrice)}</td></tr>)}
                </tbody></table>
              </div>
            ) : <p className="admin-empty-note">No orders are associated with this customer.</p>}
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminCustomers;
