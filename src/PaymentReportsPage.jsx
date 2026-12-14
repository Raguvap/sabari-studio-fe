import { useState } from 'react';
import { CalendarDays, Download, FileText, RotateCcw } from 'lucide-react';
import robotoMediumUrl from 'pdfmake/fonts/Roboto/Roboto-Medium.ttf?url';
import robotoRegularUrl from 'pdfmake/fonts/Roboto/Roboto-Regular.ttf?url';
import api, { getError } from './api.js';

let pdfMakePromise;

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});
const reportDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
const EMPTY_FILTERS = {
  fromDate: '',
  toDate: '',
  customerName: '',
  paymentStatus: '',
  deliveryStatus: '',
};

function formatCurrency(value) {
  return currency.format(Number(value) || 0);
}

function formatReportDate(value) {
  return value ? reportDateFormatter.format(new Date(value)).replaceAll('/', '-') : '—';
}

function frameDetails(payment) {
  if (payment.frames?.length) {
    return payment.frames.map((frame) => `${frame.frameSize} × ${frame.quantity}`).join(', ');
  }
  return payment.frameSize || '—';
}

function paymentFrameAmount(payment) {
  return Number(payment.frameAmount ?? (
    Number(payment.amountReceived ?? payment.amount ?? 0) + Number(payment.balanceAmount ?? 0)
  ));
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = (async () => {
      const [{ default: pdfMake }, regularResponse, mediumResponse] = await Promise.all([
        import('pdfmake/build/pdfmake.js'),
        fetch(robotoRegularUrl),
        fetch(robotoMediumUrl),
      ]);
      if (!regularResponse.ok || !mediumResponse.ok) {
        throw new Error('Unable to load PDF fonts.');
      }
      const [regularFont, mediumFont] = await Promise.all([
        regularResponse.arrayBuffer(),
        mediumResponse.arrayBuffer(),
      ]);
      pdfMake.addVirtualFileSystem({
        'Roboto-Regular.ttf': arrayBufferToBase64(regularFont),
        'Roboto-Medium.ttf': arrayBufferToBase64(mediumFont),
      });
      pdfMake.setFonts({
        Roboto: {
          normal: 'Roboto-Regular.ttf',
          bold: 'Roboto-Medium.ttf',
          italics: 'Roboto-Regular.ttf',
          bolditalics: 'Roboto-Medium.ttf',
        },
      });
      return pdfMake;
    })().catch((loadError) => {
      pdfMakePromise = null;
      throw loadError;
    });
  }
  return pdfMakePromise;
}

function getPdfFilters(filters) {
  return {
    dateRange: filters.fromDate || filters.toDate
      ? `${filters.fromDate ? formatReportDate(filters.fromDate) : 'Start'} — ${filters.toDate ? formatReportDate(filters.toDate) : 'End'}`
      : 'All dates',
    customerName: filters.customerName.trim() || 'All customers',
    paymentStatus: filters.paymentStatus || 'All',
    deliveryStatus: filters.deliveryStatus || 'All',
  };
}

function createReportPdfDefinition(report, filters) {
  const { summary, payments } = report;
  const selectedFilters = getPdfFilters(filters);
  const tableHeaders = [
    'S.No', 'Payment Date', 'Customer Name', 'Village Name', 'Contact Number',
    'Frame Details', 'Total Frame Amount', 'Amount Received', 'Balance Amount',
    'Payment Status', 'Order Status', 'Delivery Date', 'Payment Mode', 'Notes',
  ];
  const tableRows = payments.map((payment, index) => [
    String(index + 1),
    formatReportDate(payment.paymentDate),
    payment.customerName || '—',
    payment.villageName || '—',
    payment.contactNumber || '—',
    frameDetails(payment),
    formatCurrency(paymentFrameAmount(payment)),
    formatCurrency(payment.amountReceived ?? payment.amount),
    formatCurrency(payment.balanceAmount),
    payment.paymentStatus || '—',
    payment.deliveryStatus || 'On Progress',
    payment.deliveryDate ? formatReportDate(payment.deliveryDate) : '—',
    payment.paymentMode || '—',
    payment.notes || '—',
  ]);
  const summaryRows = [
    ['Total Transactions', String(summary.totalTransactions), 'Total Frame Amount', formatCurrency(summary.totalFrameAmount)],
    ['Total Received Amount', formatCurrency(summary.totalReceivedAmount), 'Total Balance Amount', formatCurrency(summary.totalBalanceAmount)],
    ['Paid Transactions', String(summary.paidTransactions), 'Pending Transactions', String(summary.pendingTransactions)],
    ['Delivered Transactions', String(summary.deliveredTransactions), 'On Progress Transactions', String(summary.onProgressTransactions)],
  ];
  const detailsTable = {
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      widths: [26, 54, 76, 58, 50, 78, 56, 56, 50, 46, 54, 52, 54, 90],
      body: [
        tableHeaders.map((text) => ({ text, style: 'tableHeader' })),
        ...(tableRows.length ? tableRows : [[
          {
            text: 'No matching payment records.',
            colSpan: 14,
            alignment: 'center',
            margin: [0, 8, 0, 8],
          },
          ...Array(13).fill(''),
        ]]),
      ],
    },
    layout: {
      hLineWidth: () => 0.45,
      vLineWidth: () => 0.45,
      hLineColor: () => '#cbd5e1',
      vLineColor: () => '#cbd5e1',
      paddingLeft: () => 3,
      paddingRight: () => 3,
      paddingTop: () => 3,
      paddingBottom: () => 3,
      fillColor: (rowIndex) => rowIndex === 0 ? '#8f0b29' : (rowIndex % 2 === 0 ? '#f8fafc' : null),
    },
  };

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [20, 28, 20, 40],
    defaultStyle: { font: 'Roboto', fontSize: 6.5, color: '#1e293b' },
    content: [
      { text: 'SABARI STUDIOS', style: 'brand' },
      { text: 'Payment Report', style: 'title' },
      { text: `Report Generated: ${formatReportDate(new Date())}`, style: 'generatedDate' },
      {
        columns: [
          { width: '*', text: [{ text: 'Date Range: ', bold: true }, selectedFilters.dateRange] },
          { width: '*', text: [{ text: 'Customer: ', bold: true }, selectedFilters.customerName] },
        ],
        margin: [0, 8, 0, 3],
      },
      {
        columns: [
          { width: '*', text: [{ text: 'Payment Status: ', bold: true }, selectedFilters.paymentStatus] },
          { width: '*', text: [{ text: 'Order Status: ', bold: true }, selectedFilters.deliveryStatus] },
        ],
        margin: [0, 0, 0, 10],
      },
      { text: 'Report Summary', style: 'sectionTitle' },
      {
        table: { widths: [105, 118, 105, 118], body: summaryRows },
        layout: {
          hLineWidth: () => 0.45,
          vLineWidth: () => 0.45,
          hLineColor: () => '#dbe2ea',
          vLineColor: () => '#dbe2ea',
          fillColor: (rowIndex) => rowIndex % 2 === 0 ? '#f8fafc' : '#ffffff',
          paddingLeft: () => 6,
          paddingRight: () => 6,
          paddingTop: () => 5,
          paddingBottom: () => 5,
        },
        margin: [0, 0, 0, 10],
      },
      { text: 'Payment Details', style: 'sectionTitle' },
      detailsTable,
    ],
    footer: (currentPage, pageCount) => ({
      text: `Page ${currentPage} of ${pageCount}`,
      alignment: 'right',
      margin: [20, 10, 20, 0],
      fontSize: 7,
      color: '#64748b',
    }),
    styles: {
      brand: { fontSize: 11, bold: true, color: '#8f0b29', characterSpacing: 0.6 },
      title: { fontSize: 15, bold: true, color: '#1e293b', margin: [0, 4, 0, 1] },
      generatedDate: { fontSize: 7, color: '#64748b' },
      sectionTitle: { fontSize: 8, bold: true, color: '#8f0b29', margin: [0, 0, 0, 5] },
      tableHeader: { fontSize: 6, bold: true, color: '#ffffff', alignment: 'center' },
    },
  };
}

export default function PaymentReportsPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
    setReport(null);
    setError('');
  }

  async function generateReport(event) {
    event.preventDefault();
    setError('');
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
      setError('From Date must be on or before To Date.');
      setReport(null);
      return;
    }
    setLoading(true);
    setReport(null);
    try {
      const { data } = await api.get('/payments/reports', {
        params: Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
      });
      setReport({ payments: data.payments || [], summary: data.summary });
    } catch (requestError) {
      setError(getError(requestError));
    } finally {
      setLoading(false);
    }
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setReport(null);
    setError('');
  }

  async function downloadPdf() {
    if (!report) return;
    setError('');
    setDownloading(true);
    try {
      const filename = `Payment_Report_${formatReportDate(new Date())}.pdf`;
      const pdfMake = await loadPdfMake();
      await pdfMake.createPdf(createReportPdfDefinition(report, filters)).download(filename);
    } catch (requestError) {
      setError(`Unable to create the PDF report: ${requestError.message || 'Please try again.'}`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="reports-page">
      <div className="payments-page-heading report-page-heading">
        <div>
          <span className="eyebrow">REPORTING</span>
          <h2>Payment Reports</h2>
          <p>Filter payment records and export the complete result set as a PDF.</p>
        </div>
        <button className="button button-primary report-download-button" type="button" onClick={downloadPdf} disabled={!report || loading || downloading}>
          <Download size={16} /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      </div>

      <form className="card report-filter-card" onSubmit={generateReport}>
        <div className="report-section-heading">
          <div><span className="eyebrow">REPORT FILTERS</span><h2>Select report criteria</h2></div>
          <button type="button" className="button button-secondary" onClick={clearFilters} disabled={loading}><RotateCcw size={14} /> Clear Filters</button>
        </div>
        <div className="report-filter-grid">
          <label>From Date<input type="date" disabled={loading} value={filters.fromDate} max={filters.toDate || undefined} onChange={(event) => updateFilter('fromDate', event.target.value)} /></label>
          <label>To Date<input type="date" disabled={loading} value={filters.toDate} min={filters.fromDate || undefined} onChange={(event) => updateFilter('toDate', event.target.value)} /></label>
          <label>Customer Name<input type="search" disabled={loading} maxLength="120" value={filters.customerName} onChange={(event) => updateFilter('customerName', event.target.value)} placeholder="Search customer name" /></label>
          <label>Payment Status<select disabled={loading} value={filters.paymentStatus} onChange={(event) => updateFilter('paymentStatus', event.target.value)}><option value="">All</option><option value="Paid">Paid</option><option value="Pending">Pending</option></select></label>
          <label>Order Status<select disabled={loading} value={filters.deliveryStatus} onChange={(event) => updateFilter('deliveryStatus', event.target.value)}><option value="">All</option><option value="On Progress">On Progress</option><option value="Delivered">Delivered</option></select></label>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="report-filter-footer">
          <span><CalendarDays size={14} /> Dates are matched against Payment Received Date.</span>
          <button className="button button-primary" type="submit" disabled={loading}>{loading ? <><span className="spinner report-spinner" /> Generating…</> : <><FileText size={16} /> Generate Report</>}</button>
        </div>
      </form>

      {report && <>
        <section className="report-summary-grid" aria-label="Filtered report summary">
          {[
            ['Total Transactions', report.summary.totalTransactions, 'summary-blue'],
            ['Total Frame Amount', formatCurrency(report.summary.totalFrameAmount), 'summary-teal'],
            ['Total Received Amount', formatCurrency(report.summary.totalReceivedAmount), 'summary-green'],
            ['Total Balance Amount', formatCurrency(report.summary.totalBalanceAmount), 'summary-red'],
            ['Paid Transactions', report.summary.paidTransactions, 'summary-paid'],
            ['Pending Transactions', report.summary.pendingTransactions, 'summary-pending'],
            ['Delivered Transactions', report.summary.deliveredTransactions, 'summary-violet'],
            ['On Progress Transactions', report.summary.onProgressTransactions, 'summary-rose'],
          ].map(([label, value, tone]) => (
            <article className={`card report-summary-card ${tone}`} key={label}>
              <span>{label}</span><strong>{value}</strong>
            </article>
          ))}
        </section>

        <section className="card report-results-card">
          <div className="table-toolbar report-results-toolbar">
            <div><h2>Filtered payment records</h2><p>{report.summary.totalTransactions} {report.summary.totalTransactions === 1 ? 'transaction' : 'transactions'} found</p></div>
            <button className="button button-secondary report-toolbar-download" type="button" onClick={downloadPdf} disabled={downloading}><Download size={15} /> {downloading ? 'Preparing PDF…' : 'Download PDF'}</button>
          </div>
          <div className="table-scroll report-table-scroll">
            <table className="payments-table report-table">
              <colgroup>{Array.from({ length: 14 }, (_, index) => <col key={index} />)}</colgroup>
              <thead><tr>
                <th>S.No</th><th>Payment Date</th><th>Customer Name</th><th>Village Name</th><th>Contact Number</th><th>Frame Details</th>
                <th>Total Frame Amount</th><th>Amount Received</th><th>Balance Amount</th><th>Payment Status</th><th>Order Status</th><th>Delivery Date</th><th>Payment Mode</th><th>Notes</th>
              </tr></thead>
              <tbody>
                {report.payments.length ? report.payments.map((payment, index) => (
                  <tr key={payment._id}>
                    <td data-label="S.No">{index + 1}</td>
                    <td data-label="Payment Date">{formatReportDate(payment.paymentDate)}</td>
                    <td data-label="Customer Name" title={payment.customerName}>{payment.customerName || '—'}</td>
                    <td data-label="Village Name" title={payment.villageName}>{payment.villageName || '—'}</td>
                    <td data-label="Contact Number">{payment.contactNumber || '—'}</td>
                    <td data-label="Frame Details" title={frameDetails(payment)}>{frameDetails(payment)}</td>
                    <td className="amount-cell" data-label="Total Frame Amount">{formatCurrency(paymentFrameAmount(payment))}</td>
                    <td className="amount-cell" data-label="Amount Received">{formatCurrency(payment.amountReceived ?? payment.amount)}</td>
                    <td className="amount-cell" data-label="Balance Amount">{formatCurrency(payment.balanceAmount)}</td>
                    <td data-label="Payment Status">{payment.paymentStatus ? <span className={`payment-status payment-${payment.paymentStatus.toLowerCase()}`}>{payment.paymentStatus}</span> : '—'}</td>
                    <td data-label="Order Status"><span className={`delivery-status delivery-${payment.deliveryStatus === 'Delivered' ? 'delivered' : 'progress'}`}>{payment.deliveryStatus || 'On Progress'}</span></td>
                    <td data-label="Delivery Date">{payment.deliveryDate ? formatReportDate(payment.deliveryDate) : '—'}</td>
                    <td data-label="Payment Mode">{payment.paymentMode || '—'}</td>
                    <td data-label="Notes" title={payment.notes}>{payment.notes || '—'}</td>
                  </tr>
                )) : <tr><td className="table-state-cell" colSpan="14"><div className="empty-table"><span className="empty-icon"><FileText size={21} /></span><b>No matching payments</b><span>Change the filters and generate the report again.</span></div></td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </>}

      {!report && !loading && <section className="card report-empty-state">
        <span className="empty-icon"><FileText size={22} /></span>
        <b>Generate a payment report</b>
        <span>Choose filters above, or leave them blank to include all payment records.</span>
      </section>}
    </div>
  );
}
