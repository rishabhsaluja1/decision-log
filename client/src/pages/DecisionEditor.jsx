import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import DecisionForm from '../components/DecisionForm.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

// Handles both "new" and "edit" depending on whether an :id param exists.
export default function DecisionEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (id) api.get(id).then(setInitial).catch(setError);
  }, [id]);

  if (error) return <ErrorMessage error={error} />;
  if (id && !initial) return <p className="empty">Loading…</p>;
  if (initial && initial.status !== 'proposed') {
    return <p className="alert">Only proposed decisions can be edited.</p>;
  }

  async function handleSubmit(payload) {
    const saved = id ? await api.update(id, payload) : await api.create(payload);
    navigate(`/decisions/${saved._id}`);
  }

  return (
    <>
      <h2>{id ? 'Edit decision' : 'New decision'}</h2>
      <DecisionForm initial={initial} onSubmit={handleSubmit} submitLabel={id ? 'Save changes' : 'Create decision'} />
    </>
  );
}
