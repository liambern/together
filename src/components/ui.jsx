import { useEffect, useState } from 'react';

export function Sheet({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return;
    const f = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

let pushToast = () => {};
export const toast = (msg) => pushToast(msg);

export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    pushToast = (msg) => {
      const id = Math.random();
      setItems((x) => [...x, { id, msg }]);
      setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200);
    };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="toast">{t.msg}</div>
      ))}
    </div>
  );
}

export function Empty({ emoji, children }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <div>{children}</div>
    </div>
  );
}

export const timeRange = (s) => (s.start && s.end ? `${s.start}–${s.end}` : s.start || '');
