import React, { useMemo, useState } from 'react';
export const roleLabels = { admin: 'System Administrator', user: 'Normal User', owner: 'Store Owner' };
export const showRating = (value) => value == null ? 'Not rated' : `${Number(value).toFixed(2)} / 5`;
export const blankUser = { name: '', email: '', address: '', password: '' };

export function Message({ error, success }) {
  return <>{error && <div className="message error" role="alert">{error}</div>}{success && <div className="message success" role="status">{success}</div>}</>;
}
export function DetailsFields({ value, onChange, password = true }) {
  const change = (e) => onChange({ ...value, [e.target.name]: e.target.value });
  return <>
    <label>Name <input name="name" value={value.name} onChange={change} required minLength={20} maxLength={60} placeholder="Enter full name (20–60 characters)" /></label>
    <label>Email <input name="email" type="email" value={value.email} onChange={change} required maxLength={254} placeholder="name@example.com" /></label>
    <label>Address <textarea name="address" value={value.address} onChange={change} required maxLength={400} rows={2} placeholder="Enter address" /></label>
    {password && <label>Password <input name="password" type="password" autoComplete="new-password" value={value.password} onChange={change} required minLength={8} maxLength={16} />
      <small>8–16 characters, at least one uppercase letter and one special character.</small></label>}
  </>;
}

// Reusable listing: each filter works independently and header clicks change sorting.
export function DataTable({ rows, columns, filters = [], empty = 'No matching records.' }) {
  const [query, setQuery] = useState({});
  const [sort, setSort] = useState({ key: columns[0].key, direction: 1 });
  const filtered = useMemo(() => rows.filter((row) => filters.every((filter) => {
    const input = query[filter.key] || '';
    if (!input) return true;
    return filter.options ? row[filter.key] === input : String(row[filter.key] ?? '').toLowerCase().includes(input.toLowerCase().trim());
  })).sort((a,b) => {
    const av = a[sort.key], bv = b[sort.key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    const comparison = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
    return comparison * sort.direction;
  }), [rows, filters, query, sort]);
  return <>
    {filters.length > 0 && <div className="filters">
      {filters.map((filter) => <label key={filter.key}>{filter.label}
        {filter.options ? <select value={query[filter.key] || ''} onChange={(e) => setQuery({...query,[filter.key]:e.target.value})}>
          <option value="">All roles</option>{Object.entries(filter.options).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select> : <input value={query[filter.key] || ''} onChange={(e) => setQuery({...query,[filter.key]:e.target.value})} placeholder={`Search ${filter.label.toLowerCase()}`} />}
      </label>)}
      <button className="secondary" onClick={() => setQuery({})}>Clear filters</button>
    </div>}
    <div className="table-info">{filtered.length} of {rows.length} records</div>
    <div className="table-wrap"><table><thead><tr>{columns.map((col) => <th key={col.key} aria-sort={col.sortable === false ? undefined : sort.key === col.key ? (sort.direction === 1 ? 'ascending' : 'descending') : 'none'}>
      {col.sortable === false ? col.label : <button className="sort" onClick={() => setSort({key:col.key,direction:sort.key === col.key ? -sort.direction : 1})}>{col.label} <span aria-hidden="true">{sort.key === col.key ? (sort.direction === 1 ? '↑' : '↓') : '↕'}</span></button>}
    </th>)}</tr></thead><tbody>{filtered.length ? filtered.map((row) => <tr key={row.id}>{columns.map((col) => <td key={col.key}>{col.render ? col.render(row) : row[col.key] ?? '—'}</td>)}</tr>) : <tr><td className="empty" colSpan={columns.length}>{empty}</td></tr>}</tbody></table></div>
  </>;
}
