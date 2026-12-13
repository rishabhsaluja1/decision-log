export default function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{status}</span>;
}

export const adrId = (n) => `ADR-${String(n).padStart(3, '0')}`;
