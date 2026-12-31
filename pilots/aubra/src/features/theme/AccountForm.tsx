'use client';
import { useState } from 'react';

export default function AccountForm({ fields, action }: { fields: string[]; action: string }) {
  const [sent, setSent] = useState(false);
  return (
    <form className="theme-card theme-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
      {fields.map((f) => (
        <div key={f} className="form-group">
          <label htmlFor={f}>{f}</label>
          <input id={f} className="form-control" type={f === 'Password' ? 'password' : f === 'Email' ? 'email' : 'text'} required />
        </div>
      ))}
      <button className="btn btn-solid">{action}</button>
      {sent && <p role="status">Accounts are not connected yet.</p>}
    </form>
  );
}
