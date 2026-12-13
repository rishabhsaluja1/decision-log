import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge, { adrId } from '../components/StatusBadge.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const STATUSES = ['proposed', 'accepted', 'rejected', 'deprecated', 'superseded'];

export default function DecisionList() {
  const [filters, setFilters] = useState({ q: '', status: '', tag: '', page: 1 });
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api.stats().then(setStats).catch(() => {}); }, []);

  // Debounce so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      api.list({ ...filters, limit: 8 }).then((d) => { setData(d); setError(null); }).catch(setError);
    }, 250);
    return () => clearTimeout(timer);
  }, [filters]);

  const update = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  return (
    <>
      {stats && (
        <section className="stats">
          <div className="stat"><b>{stats.total}</b><span>total</span></div>
          {STATUSES.map((s) => (
            <button key={s} className={`stat clickable ${filters.status === s ? 'active' : ''}`} onClick={() => update({ status: filters.status === s ? '' : s })}>
              <b>{stats.byStatus[s] ?? 0}</b><span>{s}</span>
            </button>
          ))}
          <div className="stat"><b>{stats.avgDaysToDecision ?? '–'}</b><span>avg days to decide</span></div>
        </section>
      )}

      <div className="toolbar">
        <input placeholder="Search title, context or outcome…" value={filters.q} onChange={(e) => update({ q: e.target.value })} />
        <select value={filters.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {filters.tag && <button className="chip active" onClick={() => update({ tag: '' })}>#{filters.tag} ✕</button>}
      </div>

      <ErrorMessage error={error} />
      {!data && !error && <p className="empty">Loading…</p>}
      {data?.items.length === 0 && <p className="empty">No decisions match. <Link to="/new">Record one</Link>.</p>}

      {data?.items.map((d) => (
        <Link to={`/decisions/${d._id}`} className="card item" key={d._id}>
          <div className="item-head">
            <span className="adr">{adrId(d.number)}</span>
            <h3>{d.title}</h3>
            <StatusBadge status={d.status} />
          </div>
          <p className="muted clamp">{d.outcome || d.context}</p>
          <div className="item-foot">
            <span className="muted">{d.author} · {new Date(d.createdAt).toLocaleDateString()}</span>
            <span>{d.tags.map((t) => (
              <span key={t} className="chip" onClick={(e) => { e.preventDefault(); update({ tag: t }); }}>#{t}</span>
            ))}</span>
          </div>
        </Link>
      ))}

      {data && data.pages > 1 && (
        <div className="pager">
          <button className="btn small" disabled={data.page <= 1} onClick={() => setFilters({ ...filters, page: data.page - 1 })}>← Prev</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn small" disabled={data.page >= data.pages} onClick={() => setFilters({ ...filters, page: data.page + 1 })}>Next →</button>
        </div>
      )}
    </>
  );
}
