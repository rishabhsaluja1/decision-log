import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge, { adrId } from '../components/StatusBadge.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const DecisionLink = ({ d }) => (
  <Link to={`/decisions/${d._id}`}>{adrId(d.number)} {d.title} <StatusBadge status={d.status} /></Link>
);

export default function DecisionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const [panel, setPanel] = useState(null); // 'accept' | 'supersede' | null
  const [outcome, setOutcome] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [replacement, setReplacement] = useState('');

  const load = useCallback(() => api.get(id).then((x) => { setD(x); setError(null); }).catch(setError), [id]);
  useEffect(() => { load(); }, [load]);

  // Runs an action, then refreshes; any API error is shown instead of crashing the page.
  async function run(fn) {
    try { await fn(); setPanel(null); await load(); } catch (err) { setError(err); }
  }

  async function openSupersede() {
    setPanel('supersede');
    const { items } = await api.list({ limit: 100 });
    setCandidates(items.filter((i) => i._id !== id && !i.supersedes && ['proposed', 'accepted'].includes(i.status)));
  }

  async function handleDelete() {
    if (!window.confirm('Delete this decision permanently?')) return;
    run(async () => { await api.remove(id); navigate('/'); });
  }

  if (error && !d) return <ErrorMessage error={error} />;
  if (!d) return <p className="empty">Loading…</p>;

  return (
    <article>
      <ErrorMessage error={error} />
      <div className="detail-head">
        <span className="adr">{adrId(d.number)}</span>
        <h2>{d.title}</h2>
        <StatusBadge status={d.status} />
      </div>
      <p className="muted">By {d.author} · created {new Date(d.createdAt).toLocaleDateString()}
        {d.decidedAt && ` · decided ${new Date(d.decidedAt).toLocaleDateString()}`}</p>

      {d.supersededBy && <div className="notice">⚠ Superseded by <DecisionLink d={d.supersededBy} /></div>}
      {d.supersedes && <div className="notice info">Replaces <DecisionLink d={d.supersedes} /></div>}

      <div className="actions">
        {d.status === 'proposed' && (<>
          <button className="btn primary" onClick={() => setPanel('accept')}>Accept</button>
          <button className="btn" onClick={() => run(() => api.setStatus(id, 'rejected'))}>Reject</button>
          <Link className="btn" to={`/decisions/${id}/edit`}>Edit</Link>
        </>)}
        {d.status === 'accepted' && (<>
          <button className="btn" onClick={openSupersede}>Supersede…</button>
          <button className="btn" onClick={() => run(() => api.setStatus(id, 'deprecated'))}>Deprecate</button>
        </>)}
        {d.status === 'rejected' && <button className="btn" onClick={() => run(() => api.setStatus(id, 'proposed'))}>Reopen</button>}
        {!d.supersedes && !d.supersededBy && <button className="btn danger" onClick={handleDelete}>Delete</button>}
      </div>

      {panel === 'accept' && (
        <div className="card form">
          <label>Outcome — what did we decide?
            <textarea rows={3} value={outcome || d.outcome} onChange={(e) => setOutcome(e.target.value)} />
          </label>
          <div><button className="btn primary" onClick={() => run(() => api.setStatus(id, 'accepted', outcome || d.outcome))}>Confirm acceptance</button>{' '}
            <button className="btn" onClick={() => setPanel(null)}>Cancel</button></div>
        </div>
      )}
      {panel === 'supersede' && (
        <div className="card form">
          <label>Replaced by
            <select value={replacement} onChange={(e) => setReplacement(e.target.value)}>
              <option value="">Select a decision…</option>
              {candidates.map((c) => <option key={c._id} value={c._id}>{adrId(c.number)} {c.title} ({c.status})</option>)}
            </select>
          </label>
          {candidates.length === 0 && <p className="muted">No eligible decisions. Create the replacement first.</p>}
          <div><button className="btn primary" disabled={!replacement} onClick={() => run(() => api.supersede(id, replacement))}>Confirm</button>{' '}
            <button className="btn" onClick={() => setPanel(null)}>Cancel</button></div>
        </div>
      )}

      <section className="card"><h4>Context</h4><p className="pre">{d.context}</p></section>

      <h4>Options considered</h4>
      <div className="options">
        {d.options.map((o) => (
          <div className="card" key={o.title}>
            <h4>{o.title}</h4>
            {o.pros.length > 0 && <ul className="pros">{o.pros.map((p) => <li key={p}>{p}</li>)}</ul>}
            {o.cons.length > 0 && <ul className="cons">{o.cons.map((c) => <li key={c}>{c}</li>)}</ul>}
          </div>
        ))}
      </div>

      {d.outcome && <section className="card outcome"><h4>Outcome</h4><p className="pre">{d.outcome}</p></section>}
      {d.rationale && <section className="card"><h4>Rationale</h4><p className="pre">{d.rationale}</p></section>}

      {d.tags.length > 0 && <p>{d.tags.map((t) => <span className="chip" key={t}>#{t}</span>)}</p>}
      {(d.related.length > 0 || d.referencedBy.length > 0) && (
        <section><h4>Related</h4><ul>
          {d.related.map((r) => <li key={r._id}><DecisionLink d={r} /></li>)}
          {d.referencedBy.map((r) => <li key={r._id}>Referenced by <DecisionLink d={r} /></li>)}
        </ul></section>
      )}
    </article>
  );
}
