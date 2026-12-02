import { useEffect, useState } from 'react';

const current = () => (location.hash.replace(/^#/, '').split('?')[0] || '/');

export function useRoute() {
  const [r, setR] = useState(current());
  useEffect(() => {
    const f = () => setR(current());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

export function go(path) {
  if (current() !== path) location.hash = '#' + path;
}
