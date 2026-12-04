import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  Eye,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UsersRound,
} from 'lucide-react';
import api from '../../services/api';
import './Dashboard.css';

const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const money = (value) => Number(value || 0).toLocaleString('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || error.message || fallback;

function AnimatedNumber({ value, currency = false }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target);
      return undefined;
    }
    let frame;
    const started = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - started) / 700, 1);
      setShown(Math.round(target * (1 - ((1 - progress) ** 4))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{currency ? money(shown) : shown.toLocaleString('en-IN')}</>;
}

function DashboardSkeleton() {
  return (
    <section className="admin-page admin-dashboard dashboard-loading" aria-label="Loading dashboard">
      <div className="dashboard-skeleton-heading"><i /><i /><i /></div>
      <div className="dashboard-skeleton-kpis">{[1, 2, 3, 4].map((item) => <i key={item} />)}</div>
      <div className="dashboard-skeleton-main"><i /><i /></div>
      <div className="dashboard-skeleton-lower"><i /><i /></div>
    </section>
  );
}

function SalesChart({ data, timeframe }) {
  const hasSales = data.some((item) => Number(item.revenue) > 0);
  if (!hasSales) {
    return (
      <div className="dashboard-chart-empty">
        <span><TrendingUp size={21} /></span>
        <strong>No paid sales in this period</strong>
        <p>Sales appear here after paid carpet orders are recorded.</p>
      </div>
    );
  }

  const width = 860;
  const height = 310;
  const plot = { left: 78, right: 842, top: 26, bottom: 248 };
  const max = Math.max(...data.map((item) => Number(item.revenue) || 0), 1);
  const points = data.map((item, index) => ({
    ...item,
    x: plot.left + (data.length === 1 ? 0 : (index / (data.length - 1)) * (plot.right - plot.left)),
    y: plot.bottom - ((Number(item.revenue) || 0) / max) * (plot.bottom - plot.top),
  }));
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const area = `${line} L ${plot.right} ${plot.bottom} L ${plot.left} ${plot.bottom} Z`;
  const ticks = [0, 1 / 3, 2 / 3, 1].map((portion) => ({
    y: plot.bottom - portion * (plot.bottom - plot.top),
    value: max * portion,
  }));
  const labelFor = (item) => item.month
    ? new Date(`${item.month}-01T00:00:00`).toLocaleDateString('en-IN', {
        month: 'short',
        year: timeframe === 'yearly' ? '2-digit' : undefined,
      })
    : item.label;

  return (
    <div className="dashboard-chart-wrap">
      <svg className="dashboard-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${timeframe} paid sales revenue chart`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="dashboard-sales-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#B08A57" stopOpacity=".24" />
            <stop offset="100%" stopColor="#B08A57" stopOpacity=".015" />
          </linearGradient>
          <linearGradient id="dashboard-sales-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#C4A477" />
            <stop offset="100%" stopColor="#783F24" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick.y}>
            <line x1={plot.left} x2={plot.right} y1={tick.y} y2={tick.y} className="chart-grid-line" />
            <text x={plot.left - 12} y={tick.y + 4} textAnchor="end" className="chart-axis-label">{money(tick.value)}</text>
          </g>
        ))}
        <path d={area} fill="url(#dashboard-sales-fill)" className="chart-area-reveal" />
        <path d={line} fill="none" stroke="url(#dashboard-sales-line)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="chart-line-reveal" />
        {points.map((point) => (
          <g key={point.month || point.label} className="chart-point-group">
            <circle cx={point.x} cy={point.y} r="9" className="chart-point-halo" />
            <circle cx={point.x} cy={point.y} r="4.5" className="chart-point" tabIndex="0">
              <title>{`${labelFor(point)} · ${money(point.revenue)} · ${point.orders || 0} orders`}</title>
            </circle>
            <text x={point.x} y="282" textAnchor="middle" className="chart-axis-label chart-x-label">{labelFor(point)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function OrderStatusBadge({ value, payment = false }) {
  const normalized = payment ? (value ? 'paid' : 'unpaid') : String(value || 'pending').toLowerCase();
  const label = payment ? (value ? 'Paid' : 'Unpaid') : value || 'Pending';
  return <span className={`dashboard-badge dashboard-badge-${normalized}`}>{label}</span>;
}

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [error, setError] = useState('');
  const [ordersError, setOrdersError] = useState('');
  const [productsError, setProductsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [timeframe, setTimeframe] = useState('monthly');
  const [yearlyData, setYearlyData] = useState(null);
  const [yearlyLoading, setYearlyLoading] = useState(false);
  const [yearlyError, setYearlyError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/admin/summary').then((response) => {
      if (active) {
        setSummary(response.data?.data || response.data);
        setError('');
      }
    }).catch((requestError) => {
      if (active) setError(getErrorMessage(requestError, 'Unable to load dashboard summary.'));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    setOrdersLoading(true);
    setOrdersError('');
    api.get('/orders', { params: { page: 1, limit: 5 } }).then(({ data }) => {
      if (active) setOrders(Array.isArray(data?.data) ? data.data : []);
    }).catch((requestError) => {
      if (active) setOrdersError(getErrorMessage(requestError, 'Unable to load recent orders.'));
    }).finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    setProductsLoading(true);
    setProductsError('');
    api.get('/products', { params: { page: 1, limit: 4, activeOnly: 'true', sort: 'newest' } }).then(({ data }) => {
      if (active) setProducts(Array.isArray(data?.data) ? data.data : []);
    }).catch((requestError) => {
      if (active) setProductsError(getErrorMessage(requestError, 'Unable to load recent products.'));
    }).finally(() => { if (active) setProductsLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    if (timeframe !== 'yearly') return undefined;
    let active = true;
    setYearlyLoading(true);
    setYearlyError('');
    api.get('/admin/reports', { params: { months: 12 } }).then(({ data }) => {
      if (active) setYearlyData(data?.data?.monthly || []);
    }).catch((requestError) => {
      if (active) setYearlyError(getErrorMessage(requestError, 'Unable to load yearly sales.'));
    }).finally(() => { if (active) setYearlyLoading(false); });
    return () => { active = false; };
  }, [timeframe, reloadKey]);

  const chartData = useMemo(
    () => timeframe === 'yearly' ? yearlyData || [] : summary?.salesByMonth || [],
    [timeframe, yearlyData, summary]
  );
  const orderStatus = summary?.ordersByStatus || [];
  const totalOrders = Number(summary?.totalOrders || 0);
  const pendingOrders = Number(orderStatus.find((item) => item.status === 'Pending')?.count || 0);
  const statusCounts = ORDER_STATUSES.map((status) => ({
    status,
    count: Number(orderStatus.find((item) => item.status === status)?.count || 0),
  }));
  const categories = summary?.categorySales || [];
  const maxCategoryRevenue = Math.max(1, ...categories.map((item) => Number(item.revenue) || 0));
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  if (loading) return <DashboardSkeleton />;
  if (error) {
    return (
      <section className="admin-page admin-dashboard">
        <div className="dashboard-error">
          <span className="dashboard-eyebrow">Store overview</span>
          <h1>Dashboard</h1>
          <p>{error}</p>
          <button type="button" className="dashboard-button dashboard-button-primary" onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      </section>
    );
  }

  const metrics = [
    { label: 'Total sales', value: summary?.totalRevenue, Icon: CircleDollarSign, currency: true, note: 'Paid orders, excluding cancellations' },
    { label: 'Active orders', value: summary?.activeOrders, Icon: ShoppingBag, note: 'Pending, processing and shipped' },
    { label: 'Total products', value: summary?.totalProducts, Icon: Package, note: 'Active products in the catalog' },
    { label: 'Pending orders', value: pendingOrders, Icon: Clock3, note: 'Awaiting fulfilment' },
  ];

  return (
    <section className="admin-page admin-dashboard">
      <header className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">Store overview</span>
          <h1>Dashboard</h1>
          <p>Welcome back. Here is your store at a glance.</p>
        </div>
        <div className="dashboard-heading-side">
          <span className="dashboard-date"><CalendarDays size={15} />{today}</span>
          <button type="button" className="dashboard-button dashboard-button-secondary" onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      <div className="dashboard-metrics">
        {metrics.map(({ label, value, Icon, currency, note }, index) => (
          <article className="dashboard-metric-card" key={label} style={{ '--card-index': index }}>
            <div className="dashboard-metric-top">
              <span>{label}</span>
              <span className="dashboard-metric-icon"><Icon size={19} strokeWidth={1.8} /></span>
            </div>
            <strong><AnimatedNumber value={value} currency={currency} /></strong>
            <small>{note}</small>
          </article>
        ))}
      </div>

      <div className="dashboard-analytics-grid">
        <section className="dashboard-panel dashboard-sales-panel">
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-eyebrow">Verified paid orders</span>
              <h2>Sales overview</h2>
              <p>{timeframe === 'yearly' ? 'Month by month · Last 12 months' : 'Month by month · Last 6 months'}</p>
            </div>
            <div className="dashboard-panel-tools">
              <div className="dashboard-time-filters" aria-label="Sales chart period">
                <button type="button" className={timeframe === 'monthly' ? 'is-selected' : ''} onClick={() => setTimeframe('monthly')}>Monthly</button>
                <button type="button" className={timeframe === 'yearly' ? 'is-selected' : ''} onClick={() => setTimeframe('yearly')}>Yearly</button>
              </div>
              <Link to="/admin/reports" className="dashboard-text-link">Reports <ArrowRight size={14} /></Link>
            </div>
          </div>
          {yearlyError && timeframe === 'yearly' && <p className="dashboard-inline-error" role="alert">{yearlyError}</p>}
          {yearlyLoading ? <div className="dashboard-chart-skeleton" aria-label="Loading yearly sales" /> : <SalesChart data={chartData} timeframe={timeframe} />}
          <div className="dashboard-chart-legend"><span><i /> Revenue</span><small>INR · cancelled and unpaid orders excluded</small></div>
        </section>

        <section className="dashboard-panel dashboard-status-panel">
          <div className="dashboard-panel-heading">
            <div><span className="dashboard-eyebrow">Order trends</span><h2>Orders by status</h2><p>{totalOrders.toLocaleString('en-IN')} total orders</p></div>
            <Link to="/admin/orders" className="dashboard-icon-link" aria-label="View all orders"><ArrowRight size={17} /></Link>
          </div>
          <div className="dashboard-status-list">
            {statusCounts.map(({ status, count }) => (
              <div className="dashboard-status-row" key={status}>
                <div className="dashboard-status-label"><span className={`dashboard-status-dot status-${status.toLowerCase()}`} />{status}<b>{count.toLocaleString('en-IN')}</b></div>
                <div className="dashboard-status-track"><span className={`status-${status.toLowerCase()}`} style={{ width: `${totalOrders ? (count / totalOrders) * 100 : 0}%` }} /></div>
              </div>
            ))}
            {!totalOrders && <p className="dashboard-help-text">Order counts will appear when orders are recorded.</p>}
          </div>
        </section>
      </div>

      <div className="dashboard-data-grid">
        <section className="dashboard-panel dashboard-orders-panel">
          <div className="dashboard-panel-heading">
            <div><span className="dashboard-eyebrow">Latest activity</span><h2>Recent orders</h2><p>The five most recently placed orders</p></div>
            <Link to="/admin/orders" className="dashboard-text-link">All orders <ArrowRight size={14} /></Link>
          </div>
          {ordersError ? <div className="dashboard-section-error" role="alert">{ordersError}</div> : ordersLoading ? <div className="dashboard-table-skeleton" aria-label="Loading recent orders" /> : orders.length ? (
            <div className="dashboard-table-wrap">
              <table className="dashboard-orders-table">
                <thead><tr><th>Order ID</th><th>Customer</th><th>Order date</th><th>Product</th><th>Amount</th><th>Payment</th><th>Order status</th><th>Action</th></tr></thead>
                <tbody>{orders.map((order) => {
                  const firstItem = order.orderItems?.[0];
                  const extraItems = Math.max(0, (order.orderItems?.length || 0) - 1);
                  return (
                    <tr key={order._id}>
                      <td data-label="Order ID"><span className="dashboard-order-id">#{String(order._id).slice(-8).toUpperCase()}</span></td>
                      <td data-label="Customer"><span className="dashboard-cell-primary">{order.user?.name || order.shippingAddress?.fullName || 'Customer'}</span></td>
                      <td data-label="Order date">{formatDate(order.createdAt)}</td>
                      <td data-label="Product"><span className="dashboard-cell-primary">{firstItem?.name || '—'}</span>{extraItems > 0 && <small className="dashboard-cell-subtext">+ {extraItems} more</small>}</td>
                      <td data-label="Amount" className="dashboard-amount">{money(order.totalPrice)}</td>
                      <td data-label="Payment"><OrderStatusBadge value={order.isPaid} payment /></td>
                      <td data-label="Order status"><OrderStatusBadge value={order.status} /></td>
                      <td data-label="Action"><Link className="dashboard-view-link" to="/admin/orders" aria-label={`View order ${String(order._id).slice(-8)}`}><Eye size={15} /><span>View</span></Link></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : <div className="dashboard-empty-state"><ClipboardList size={21} /><strong>No orders yet</strong><p>New customer orders will appear here.</p></div>}
        </section>

        <section className="dashboard-panel dashboard-products-panel">
          <div className="dashboard-panel-heading">
            <div><span className="dashboard-eyebrow">Catalog activity</span><h2>Recent products</h2><p>Latest active additions</p></div>
            <Link to="/admin/products" className="dashboard-icon-link" aria-label="Manage products"><ArrowRight size={17} /></Link>
          </div>
          {productsError ? <div className="dashboard-section-error" role="alert">{productsError}</div> : productsLoading ? <div className="dashboard-products-skeleton" aria-label="Loading recent products" /> : products.length ? (
            <div className="dashboard-product-list">{products.map((product) => {
              const stock = Number(product.stock || 0);
              const stockLabel = stock <= 0 ? 'Out of stock' : stock <= 5 ? `${stock} left` : 'In stock';
              const stockTone = stock <= 0 ? 'danger' : stock <= 5 ? 'warning' : 'success';
              return (
                <article className="dashboard-product-row" key={product._id}>
                  <div className="dashboard-product-image">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <Package size={18} />}</div>
                  <div className="dashboard-product-info">
                    <strong title={product.name}>{product.name}</strong>
                    <span>{product.category?.name || product.categorySlug || 'Uncategorized'}</span>
                    <b>{money(product.price)}</b>
                  </div>
                  <div className="dashboard-product-status">
                    <span className={`dashboard-stock-pill is-${stockTone}`}>{stockLabel}</span>
                    <span className={`dashboard-active-pill${product.isActive ? ' is-active' : ''}`}>{product.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                </article>
              );
            })}</div>
          ) : <div className="dashboard-empty-state"><Boxes size={21} /><strong>No active products</strong><p>Active catalog products will appear here.</p></div>}
        </section>
      </div>

      <section className="dashboard-quick-actions">
        <div className="dashboard-quick-heading"><div><span className="dashboard-eyebrow">Shortcuts</span><h2>Quick actions</h2></div></div>
        <div className="dashboard-action-grid">
          <Link to="/admin/products?new=1" className="dashboard-action-card"><span><Plus size={18} /></span><div><strong>Add new product</strong><small>Create a catalog listing</small></div><ArrowRight size={16} /></Link>
          <Link to="/admin/products" className="dashboard-action-card"><span><Boxes size={18} /></span><div><strong>Manage products</strong><small>Review catalog and inventory</small></div><ArrowRight size={16} /></Link>
          <Link to="/admin/orders" className="dashboard-action-card"><span><ClipboardList size={18} /></span><div><strong>View orders</strong><small>Manage fulfilment</small></div><ArrowRight size={16} /></Link>
          <Link to="/admin/customers" className="dashboard-action-card"><span><UsersRound size={18} /></span><div><strong>Manage customers</strong><small>View customer accounts</small></div><ArrowRight size={16} /></Link>
        </div>
      </section>

      <div className="dashboard-insights-grid">
      <section className="dashboard-panel dashboard-category-panel">
        <div className="dashboard-panel-heading">
          <div><span className="dashboard-eyebrow">Paid order performance</span><h2>Top carpet categories</h2><p>Ranked by recorded sales revenue</p></div>
          <span className="dashboard-icon-static"><TrendingUp size={18} /></span>
        </div>
        {categories.length ? (
          <div className="dashboard-category-list">{categories.map((item, index) => (
            <div className="dashboard-category-row" key={item._id || item.name}>
              <div className="dashboard-category-meta"><span>{String(index + 1).padStart(2, '0')}</span><strong>{item._id || item.name}</strong><small>{Number(item.units || 0)} sold</small><b>{money(item.revenue)}</b></div>
              <div className="dashboard-category-track"><span style={{ width: `${Math.max((Number(item.revenue) / maxCategoryRevenue) * 100, 2)}%` }} /></div>
            </div>
          ))}</div>
        ) : <div className="dashboard-empty-state"><TrendingUp size={21} /><strong>No category sales yet</strong><p>Category performance appears after paid carpet orders.</p></div>}
      </section>

      <section className="dashboard-panel dashboard-stock-panel">
        <div className="dashboard-panel-heading">
          <div><span className="dashboard-eyebrow">Inventory watch</span><h2>Low stock products</h2><p>Five or fewer units available</p></div>
          <Link to="/admin/inventory" className="dashboard-text-link">Inventory <ArrowRight size={14} /></Link>
        </div>
        {summary?.lowStockProducts?.length ? (
          <ul className="dashboard-stock-list">{summary.lowStockProducts.map((product) => (
            <li key={product._id}>
              <div className="dashboard-stock-image">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <Package size={17} />}</div>
              <div className="dashboard-stock-info"><strong>{product.name}</strong><span>{product.slug}</span></div>
              <span className={`dashboard-stock-pill ${Number(product.stock) === 0 ? 'is-danger' : 'is-warning'}`}><b>{product.stock}</b> in stock</span>
            </li>
          ))}</ul>
        ) : <div className="dashboard-stock-healthy"><CheckCircle2 size={18} /><span>Stock levels are healthy. No active products are below the alert threshold.</span></div>}
        {!!summary?.lowStockProducts?.length && <div className="dashboard-stock-foot"><AlertTriangle size={14} /> Review replenishment for these products.</div>}
      </section>
      </div>
    </section>
  );
};

export default Dashboard;
