import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Image, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import api, { getError } from './api.js';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const displayDate = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const frameSizeCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const PAGE_SIZE = 30;

function formatCurrency(value) {
  return currency.format(Number(value) || 0);
}

function compareFrameSizes(left, right) {
  const leftSize = String(left.frameSize || '').trim();
  const rightSize = String(right.frameSize || '').trim();
  const leftStartsWithNumber = /^\d/.test(leftSize);
  const rightStartsWithNumber = /^\d/.test(rightSize);
  if (leftStartsWithNumber !== rightStartsWithNumber) return leftStartsWithNumber ? 1 : -1;
  return frameSizeCollator.compare(leftSize, rightSize);
}

function FrameNotice({ notice, onClose }) {
  if (!notice) return null;
  return <div className={`toast ${notice.type === 'error' ? 'toast-error' : ''}`} role="status">{notice.type === 'error' ? <X size={17} /> : <Check size={17} />}<span>{notice.message}</span><button aria-label="Dismiss notification" onClick={onClose}><X size={15} /></button></div>;
}

export default function FrameDetailsPage() {
  const [frames, setFrames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalFrame, setModalFrame] = useState(undefined);
  const [notice, setNotice] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/frames').then(({ data }) => {
      if (active) setFrames(data.frames || []);
    }).catch((requestError) => {
      if (active) setError(getError(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refreshVersion]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  const visibleFrames = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...frames].sort(compareFrameSizes).filter((frame) => {
      const matchesSearch = !term || `${frame.frameSize} ${frame.status} ${frame.frameAmount}`.toLowerCase().includes(term);
      return matchesSearch && (!statusFilter || frame.status === statusFilter);
    });
  }, [frames, search, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(visibleFrames.length / PAGE_SIZE));
  const start = visibleFrames.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(page * PAGE_SIZE, visibleFrames.length);
  const pageFrames = visibleFrames.slice(start - 1, end);

  useEffect(() => {
    setPage((current) => Math.min(current, pageCount));
  }, [pageCount]);

  async function deleteFrame(frame) {
    if (!window.confirm(`Delete frame size ${frame.frameSize}? Existing payment records will keep their saved frame details.`)) return;
    try {
      await api.delete(`/frames/${frame._id}`);
      setNotice({ message: 'Frame details deleted.' });
      setRefreshVersion((version) => version + 1);
    } catch (requestError) {
      setNotice({ type: 'error', message: getError(requestError) });
    }
  }

  function savedFrame(message) {
    setModalFrame(undefined);
    setNotice({ message });
    setRefreshVersion((version) => version + 1);
  }

  return (
    <>
      <FrameNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="payments-page-heading frame-page-heading">
        <div><span className="eyebrow">FRAME CATALOG</span><h2>Frame Details</h2><p>Manage frame sizes, configured prices, and availability.</p></div>
        <button className="button button-primary" onClick={() => setModalFrame(null)}><Plus size={17} /> Add frame size</button>
      </div>
      {error && <div className="alert alert-error"><span>{error}</span><button onClick={() => setRefreshVersion((version) => version + 1)}>Retry</button></div>}
      <section className="card frame-table-card">
        <div className="table-toolbar">
          <div><h2>Frame sizes</h2><p>{visibleFrames.length}{statusFilter || search ? ` matching · ${frames.length} total` : ` configured ${frames.length === 1 ? 'size' : 'sizes'}`}</p></div>
          <div className="table-actions">
            <label className="sort-box"><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter by frame status"><option value="">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
            <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search frame sizes…" aria-label="Search frame sizes" /></label>
          </div>
        </div>
        <div className="table-scroll">
          <table className="payments-table frame-table">
            <thead><tr><th>Frame size</th><th>Frame amount</th><th>Status</th><th>Last updated</th><th>Actions</th></tr></thead>
            <tbody>
              {loading ? <tr className="table-state-row"><td className="table-state-cell" colSpan="5"><div className="table-loading"><span className="spinner" /> Loading frame details…</div></td></tr>
                : visibleFrames.length === 0 ? <tr className="table-state-row"><td className="table-state-cell" colSpan="5"><div className="empty-table"><span className="empty-icon"><Image size={22} /></span><b>{search ? 'No matching frame sizes' : 'No frame sizes yet'}</b><span>{search ? 'Try another search.' : 'Add frame sizes and their prices to use them on payments.'}</span>{!search && <button className="button button-primary" onClick={() => setModalFrame(null)}><Plus size={16} /> Add frame size</button>}</div></td></tr>
                  : pageFrames.map((frame) => <tr key={frame._id}><td data-label="Frame size"><b>{frame.frameSize}</b></td><td className="amount-cell" data-label="Frame amount">{formatCurrency(frame.frameAmount)}</td><td data-label="Status"><span className={`frame-status frame-${frame.status.toLowerCase()}`}>{frame.status}</span></td><td data-label="Last updated">{displayDate.format(new Date(frame.updatedAt))}</td><td data-label="Actions"><div className="row-actions"><button title="Edit frame size" aria-label={`Edit frame size ${frame.frameSize}`} onClick={() => setModalFrame(frame)}><Pencil size={15} /></button><button className="delete-action" title="Delete frame size" aria-label={`Delete frame size ${frame.frameSize}`} onClick={() => deleteFrame(frame)}><Trash2 size={15} /></button></div></td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Showing <b>{start}–{end}</b> of <b>{visibleFrames.length}</b> frame sizes</span>
          <div className="pagination">
            <button aria-label="Previous frame page" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={17} /></button>
            <span>Page <b>{page}</b> of <b>{pageCount}</b></span>
            <button aria-label="Next frame page" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}><ChevronRight size={17} /></button>
          </div>
        </div>
      </section>
      {modalFrame !== undefined && <FrameModal frame={modalFrame} onClose={() => setModalFrame(undefined)} onSaved={savedFrame} />}
    </>
  );
}

function FrameModal({ frame, onClose, onSaved }) {
  const isEdit = Boolean(frame);
  const [form, setForm] = useState({
    frameSize: frame?.frameSize || '',
    frameAmount: frame?.frameAmount ?? '',
    status: frame?.status || 'Active',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = { ...form, frameSize: form.frameSize.trim(), frameAmount: Number(form.frameAmount) };
      if (isEdit) await api.put(`/frames/${frame._id}`, payload);
      else await api.post('/frames', payload);
      onSaved(isEdit ? 'Frame details updated.' : 'Frame size added.');
    } catch (requestError) {
      setError(getError(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="frame-modal-title">
        <div className="modal-heading"><div><span className="eyebrow">{isEdit ? 'UPDATE CATALOG' : 'NEW FRAME SIZE'}</span><h2 id="frame-modal-title">{isEdit ? 'Edit frame details' : 'Add frame details'}</h2><p>Set the frame size, price, and whether it is available for new payments.</p></div><button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} /></button></div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <form className="payment-form" onSubmit={submit}>
          <label><span className="form-label-title">Frame size<span className="required-mark">*</span></span><input type="text" required maxLength="60" value={form.frameSize} onChange={(event) => update('frameSize', event.target.value)} placeholder="Example: 4 × 6" /></label>
          <div className="form-row">
            <label><span className="form-label-title">Frame amount<span className="required-mark">*</span></span><div className="amount-input"><span>₹</span><input type="number" required min="0.01" max="999999999" step="0.01" value={form.frameAmount} onChange={(event) => update('frameAmount', event.target.value)} placeholder="0.00" /></div></label>
            <label>Status<select value={form.status} onChange={(event) => update('status', event.target.value)}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
          </div>
          <div className="modal-footer"><button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add frame size'}</button></div>
        </form>
      </section>
    </div>
  );
}
