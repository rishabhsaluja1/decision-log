import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge, { adrId } from '../components/StatusBadge.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function Timeline() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api.timeline().then(setItems).catch(setError); }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!items) return <p className="empty">Loading…</p>;
  const byId = Object.fromEntries(items.map((i) => [i._id, i]));

  return (
    <>
      <h2>Decision timeline</h2>
      {items.length === 0 && <p className="empty">Nothing recorded yet.</p>}
      <ol className="timeline">
        {items.map((d) => (
          <li key={d._id} className={d.status}>
            <time>{new Date(d.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time>
            <div className="card">
              <Link to={`/decisions/${d._id}`}><span className="adr">{adrId(d.number)}</span> {d.title}</Link> <StatusBadge status={d.status} />
              {d.supersedes && byId[d.supersedes] && <div className="muted">↳ replaced {adrId(byId[d.supersedes].number)}</div>}
              {d.supersededBy && byId[d.supersededBy] && <div className="muted">↳ replaced by {adrId(byId[d.supersededBy].number)}</div>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
