import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const emptyOption = () => ({ title: '', pros: '', cons: '' });

// Converts the API shape into editable form state and back.
const toForm = (d) => ({
  title: d?.title ?? '',
  author: d?.author ?? '',
  context: d?.context ?? '',
  rationale: d?.rationale ?? '',
  tags: (d?.tags ?? []).join(', '),
  options: d?.options?.length
    ? d.options.map((o) => ({ title: o.title, pros: o.pros.join('\n'), cons: o.cons.join('\n') }))
    : [emptyOption(), emptyOption()],
});

export default function DecisionForm({ initial, onSubmit, submitLabel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const setOption = (i, field, value) =>
    setForm({ ...form, options: form.options.map((o, idx) => (idx === i ? { ...o, [field]: value } : o)) });

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: form.title,
        author: form.author,
        context: form.context,
        rationale: form.rationale,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        options: form.options.map((o) => ({ title: o.title, pros: lines(o.pros), cons: lines(o.cons) })),
      });
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card form">
      <ErrorMessage error={error} />
      <div className="row">
        <label className="grow">Title
          <input value={form.title} onChange={set('title')} placeholder="e.g. Use PostgreSQL for billing data" />
        </label>
        <label>Author
          <input value={form.author} onChange={set('author')} placeholder="Your name" />
        </label>
      </div>
      <label>Context — what problem forces this decision?
        <textarea rows={4} value={form.context} onChange={set('context')} />
      </label>

      <fieldset>
        <legend>Options considered</legend>
        {form.options.map((o, i) => (
          <div className="option-box" key={i}>
            <div className="row">
              <input className="grow" value={o.title} placeholder={`Option ${i + 1} name`} onChange={(e) => setOption(i, 'title', e.target.value)} />
              {form.options.length > 2 && (
                <button type="button" className="btn small" onClick={() => setForm({ ...form, options: form.options.filter((_, idx) => idx !== i) })}>Remove</button>
              )}
            </div>
            <div className="row">
              <textarea className="grow" rows={3} placeholder="Pros (one per line)" value={o.pros} onChange={(e) => setOption(i, 'pros', e.target.value)} />
              <textarea className="grow" rows={3} placeholder="Cons (one per line)" value={o.cons} onChange={(e) => setOption(i, 'cons', e.target.value)} />
            </div>
          </div>
        ))}
        {form.options.length < 8 && (
          <button type="button" className="btn small" onClick={() => setForm({ ...form, options: [...form.options, emptyOption()] })}>+ Add option</button>
        )}
      </fieldset>

      <label>Rationale (optional)
        <textarea rows={2} value={form.rationale} onChange={set('rationale')} />
      </label>
      <label>Tags (comma separated)
        <input value={form.tags} onChange={set('tags')} placeholder="database, api, security" />
      </label>
      <div><button className="btn primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button></div>
    </form>
  );
}
