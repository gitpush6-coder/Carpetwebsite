import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminReports.css';

const money = (value) => Number(value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

const AdminReports = () => {
  const [months, setMonths] = useState(6);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/reports', { params: { months } });
      setReport(data?.data || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => { loadReport(); }, [loadReport]);

  const maxRevenue = useMemo(
    () => Math.max(1, ...(report?.monthly || []).map((item) => Number(item.revenue || 0))),
    [report]
  );

  const downloadCsv = () => {
    if (!report) return;
    const rows = [
      ['Section', 'Name', 'Orders', 'Revenue (INR)', 'Customers', 'Units', 'Stock', 'Stock Value (INR)'],
      ...report.monthly.map((item) => ['Monthly sales', item.month, item.orders, item.revenue, item.customers, '', '', '']),
      ...report.topProducts.map((item) => ['Top products', item.name, '', item.revenue, '', item.unitsSold, '', '']),
      ...report.inventoryByCategory.map((item) => ['Inventory by category', item._id, '', '', '', '', item.stock, item.stockValue]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sultancarpet-reports-${months}-months.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Loading message="Preparing database reports..." />;

  return (
    <section className="admin-page admin-reports-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Reports</span><h1>Store Reports</h1><p>Sales, inventory and customer activity aggregated from stored records.</p></div>
        <div className="admin-report-actions">
          <label>Period<select value={months} onChange={(event) => setMonths(Number(event.target.value))}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option><option value={24}>24 months</option></select></label>
          <button type="button" className="admin-button admin-button-muted" onClick={loadReport}><RefreshCw size={16} /> Refresh</button>
          <button type="button" className="admin-button" onClick={downloadCsv} disabled={!report}><Download size={16} /> Export CSV</button>
        </div>
      </header>
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={loadReport}>Retry</button></div>}
      {report && (
        <>
          <div className="admin-report-metrics">
            <article><span>Paid revenue · {months} months</span><strong>{money(report.totals.paidRevenue)}</strong></article>
            <article><span>Orders in period</span><strong>{Number(report.totals.orders || 0).toLocaleString('en-IN')}</strong></article>
            <article><span>Current customers</span><strong>{Number(report.totals.customers || 0).toLocaleString('en-IN')}</strong></article>
            <article><span>Catalog products</span><strong>{Number(report.totals.products || 0).toLocaleString('en-IN')}</strong></article>
          </div>
          <div className="admin-report-grid">
            <section className="admin-report-panel admin-report-sales">
              <header><div><h2>Paid sales by month</h2><p>Cancelled and unpaid orders are excluded from revenue.</p></div></header>
              <div className="admin-report-months">
                {report.monthly.map((item) => (
                  <div className="admin-report-month" key={item.month}>
                    <div className="admin-report-bar-track"><span style={{ height: `${Math.max(3, (Number(item.revenue || 0) / maxRevenue) * 100)}%` }} title={money(item.revenue)} /></div>
                    <strong>{money(item.revenue)}</strong><small>{new Date(`${item.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="admin-report-panel">
              <header><div><h2>Order status</h2><p>All order states within the selected period.</p></div></header>
              {report.ordersByStatus.length ? <div className="admin-report-status-list">{report.ordersByStatus.map((item) => <div key={item.status}><span>{item.status}</span><strong>{item.count}</strong></div>)}</div> : <p className="admin-empty-note">No orders in this period.</p>}
            </section>
            <section className="admin-report-panel">
              <header><div><h2>Top products</h2><p>Ranked by revenue from paid orders.</p></div></header>
              {report.topProducts.length ? <div className="admin-report-list">{report.topProducts.map((item, index) => <div key={item._id || `${item.name}-${index}`}><span><b>{index + 1}.</b> {item.name}<small>{item.unitsSold} units sold</small></span><strong>{money(item.revenue)}</strong></div>)}</div> : <p className="admin-empty-note">No paid product sales in this period.</p>}
            </section>
            <section className="admin-report-panel">
              <header><div><h2>Inventory by category</h2><p>Current stock valuation uses stored unit prices.</p></div></header>
              {report.inventoryByCategory.length ? <div className="admin-report-list">{report.inventoryByCategory.map((item) => <div key={item._id}><span>{item._id}<small>{item.products} products · {item.stock} units in stock</small></span><strong>{money(item.stockValue)}</strong></div>)}</div> : <p className="admin-empty-note">No products are stored in the catalog.</p>}
            </section>
          </div>
        </>
      )}
    </section>
  );
};

export default AdminReports;
