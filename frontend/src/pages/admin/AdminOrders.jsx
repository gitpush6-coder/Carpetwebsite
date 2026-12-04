import React, { useCallback, useEffect, useState } from 'react';
import { Eye, PackageCheck, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminOrders.css';

const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const money = (value) => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [statusDrafts, setStatusDrafts] = useState({});
  const [activeOrder, setActiveOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/orders', {
        params: { page, limit: 20, status: statusFilter || undefined },
      });
      setOrders(data?.data || []);
      setPages(data?.meta?.pages || 1);
      setStatusDrafts({});
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const viewOrder = async (id) => {
    setDetailLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/orders/${id}`);
      setActiveOrder(data?.data || data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load order details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const saveStatus = async (order) => {
    const status = statusDrafts[order._id];
    if (!status || status === order.status) return;
    if (status === 'Cancelled' && !window.confirm('Cancel this pending order? Any reserved inventory will be restored.')) return;
    setSavingId(order._id);
    setError('');
    try {
      const { data } = await api.put(`/orders/${order._id}/status`, { status });
      const updated = data?.data || data;
      setOrders((current) => current.map((item) => item._id === order._id ? { ...item, ...updated } : item));
      setActiveOrder((current) => current?._id === order._id ? { ...current, ...updated } : current);
      setStatusDrafts((current) => ({ ...current, [order._id]: updated.status }));
      setNotice(`Order #${String(order._id).slice(-8).toUpperCase()} updated.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to update order status.');
    } finally {
      setSavingId('');
    }
  };

  if (loading) return <Loading message="Loading orders..." />;

  return (
    <section className="admin-page admin-orders-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Sales</span><h1>Orders</h1><p>Review fulfilment, customer details and payment status.</p></div>
        <button type="button" className="admin-button admin-button-muted" onClick={loadOrders}><RefreshCw size={16} /> Refresh</button>
      </header>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}</div>}
      <div className="admin-order-filters">
        <label>Order status
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <span>{orders.length} orders · page {page} of {pages}</span>
      </div>
      {orders.length ? (
        <div className="admin-table-scroll admin-orders-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Total</th><th>Payment</th><th>Fulfilment</th><th>Details</th></tr></thead>
            <tbody>
              {orders.map((order) => {
                const draftStatus = statusDrafts[order._id] || order.status;
                return (
                  <tr key={order._id}>
                    <td className="admin-mono">#{String(order._id).slice(-8).toUpperCase()}</td>
                    <td><strong>{order.user?.name || 'Customer'}</strong><small className="admin-table-subtext">{order.user?.email}</small></td>
                    <td>{new Date(order.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>{order.orderItems?.reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0}</td>
                    <td>{money(order.totalPrice)}</td>
                    <td><span className={`admin-status-pill ${order.isPaid ? 'status-delivered' : 'status-processing'}`}>{order.isPaid ? 'Paid' : 'Unpaid'}</span><small className="admin-table-subtext">{order.paymentMethod}</small></td>
                    <td><div className="admin-order-status-control"><select aria-label={`Status for order ${order._id}`} value={draftStatus} onChange={(event) => setStatusDrafts((current) => ({ ...current, [order._id]: event.target.value }))}>{ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select>{draftStatus !== order.status && <button type="button" className="admin-icon-button" aria-label="Save order status" disabled={savingId === order._id} onClick={() => saveStatus(order)}><PackageCheck size={16} /></button>}</div></td>
                    <td><button type="button" className="admin-icon-button" aria-label={`View order ${order._id}`} onClick={() => viewOrder(order._id)}><Eye size={16} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-state-card"><p>No orders are stored for this filter.</p></div>
      )}
      <div className="admin-pagination">
        <button className="admin-button admin-button-muted" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button className="admin-button admin-button-muted" type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
      </div>

      {(activeOrder || detailLoading) && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveOrder(null); }}>
          <section className="admin-modal admin-order-modal" role="dialog" aria-modal="true" aria-labelledby="order-modal-title">
            <header><div><span className="admin-eyebrow">Order details</span><h2 id="order-modal-title">{activeOrder ? `#${String(activeOrder._id).slice(-8).toUpperCase()}` : 'Loading order...'}</h2></div><button type="button" className="admin-icon-button" aria-label="Close" onClick={() => setActiveOrder(null)}>×</button></header>
            {detailLoading ? <p>Loading order details...</p> : activeOrder && (
              <div className="admin-order-detail-grid">
                <section><h3>Customer & delivery</h3><p><strong>{activeOrder.shippingAddress?.fullName}</strong></p><p>{activeOrder.user?.email}</p><p>{activeOrder.shippingAddress?.phone}</p><p>{[activeOrder.shippingAddress?.street, activeOrder.shippingAddress?.city, activeOrder.shippingAddress?.state, activeOrder.shippingAddress?.postalCode, activeOrder.shippingAddress?.country].filter(Boolean).join(', ')}</p></section>
                <section><h3>Payment</h3><p>Method: {activeOrder.paymentMethod}</p><p>Status: {activeOrder.isPaid ? 'Paid' : 'Unpaid'}</p><p>Total: {money(activeOrder.totalPrice)}</p></section>
                <section className="admin-order-detail-items"><h3>Items</h3>{activeOrder.orderItems?.map((item, index) => <div className="admin-order-detail-item" key={`${item.product}-${index}`}><img src={item.image} alt="" /><span>{item.name}<small>{item.dimensions} · Qty {item.quantity}</small></span><strong>{money(item.price * item.quantity)}</strong></div>)}</section>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminOrders;
