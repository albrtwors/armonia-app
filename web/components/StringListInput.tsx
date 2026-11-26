'use client';

import { useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';

export default function StringListInput({
  id,
  label,
  values,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');

  const add = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    if (!values.some((item) => item.toLowerCase() === value.toLowerCase())) {
      onChange([...values, value]);
    }
    setDraft('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(draft);
      return;
    }
    if (event.key === 'Backspace' && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="input flex flex-wrap items-center gap-1.5">
        {values.map((value) => (
          <span key={value} className="chip">
            {value}
            <button
              type="button"
              onClick={() => onChange(values.filter((item) => item !== value))}
              aria-label={`Quitar ${value}`}
              className="rounded p-0.5 text-muted/60 hover:text-red-300"
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          className="min-w-[8rem] flex-1 bg-transparent py-0.5 text-sm text-ink outline-none placeholder:text-muted/60"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? 'Escribe y pulsa Enter'}
          autoComplete="off"
        />
      </div>
      <p className="mt-1 text-[11px] text-muted">Pulsa Enter o usa una coma para añadir.</p>
    </div>
  );
}
