import { useEffect, useState, type ReactNode } from 'react';
import { PALETTE } from '../../data/catalog';
import { useUiPrefs } from '../../store/useUiPrefs';

/** Converte texto digitado (aceita "3,20", "320cm", "3.2 m", "800mm") para metros. */
export function parseLength(text: string, unit: 'm' | 'cm'): number | null {
  const t = text.trim().toLowerCase().replace(',', '.').replace(/\s+/g, '');
  const m = t.match(/^(-?\d*\.?\d+)(mm|cm|m)?$/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const u = m[2] ?? unit;
  return u === 'mm' ? v / 1000 : u === 'cm' ? v / 100 : v;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="border-t border-white/5 pt-3 mt-3 first:border-0 first:pt-0 first:mt-0">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[11px] font-semibold text-zinc-300 tracking-wide">{title}</h4>
        {right}
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}

/** Campo de comprimento: exibe na unidade preferida, confirma com Enter/blur, ↑/↓ ajusta. */
export function LengthField({
  value, onCommit, min = 0, max = 100, testId,
}: {
  value: number; onCommit: (m: number) => void; min?: number; max?: number; testId?: string;
}) {
  const unit = useUiPrefs((s) => s.unit);
  const fmt = (m: number) => (unit === 'cm' ? (m * 100).toFixed(1).replace(/\.0$/, '') : m.toFixed(2));
  const [text, setText] = useState(fmt(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(fmt(value)); }, [value, unit, focus]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (raw = text) => {
    const v = parseLength(raw, unit);
    if (v === null || !isFinite(v)) { setText(fmt(value)); return; }
    const c = Math.max(min, Math.min(max, v));
    if (Math.abs(c - value) > 1e-6) onCommit(c);
    setText(fmt(c));
  };

  return (
    <div className="relative">
      <input
        data-testid={testId}
        className="field pr-8 tabular-nums"
        value={text}
        onFocus={(e) => { setFocus(true); e.target.select(); }}
        onBlur={() => { setFocus(false); commit(); }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); }
          if (e.key === 'Escape') { setText(fmt(value)); (e.target as HTMLInputElement).blur(); }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const stepM = (e.shiftKey ? 10 : 1) * 0.01 * (e.key === 'ArrowUp' ? 1 : -1);
            const v = Math.max(min, Math.min(max, value + stepM));
            onCommit(Math.round(v * 1000) / 1000);
          }
        }}
      />
      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">{unit}</span>
    </div>
  );
}

export function NumberField({
  value, onCommit, suffix, step = 1, min = -1e9, max = 1e9, testId,
}: {
  value: number; onCommit: (v: number) => void; suffix?: string; step?: number; min?: number; max?: number; testId?: string;
}) {
  const [text, setText] = useState(String(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(String(Math.round(value * 100) / 100)); }, [value, focus]);
  const commit = () => {
    const v = parseFloat(text.replace(',', '.'));
    if (!isFinite(v)) { setText(String(value)); return; }
    onCommit(Math.max(min, Math.min(max, v)));
  };
  return (
    <div className="relative">
      <input
        data-testid={testId}
        className="field pr-6 tabular-nums"
        value={text}
        onFocus={(e) => { setFocus(true); e.target.select(); }}
        onBlur={() => { setFocus(false); commit(); }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            onCommit(Math.max(min, Math.min(max, value + (e.key === 'ArrowUp' ? step : -step) * (e.shiftKey ? 10 : 1))));
          }
        }}
      />
      {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">{suffix}</span>}
    </div>
  );
}

export function ColorField({ value, onChange, testId }: { value: string; onChange: (c: string) => void; testId?: string }) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-9 rounded cursor-pointer bg-transparent border border-white/10" />
        <input
          data-testid={testId}
          className="field font-mono uppercase"
          value={hex}
          onChange={(e) => {
            setHex(e.target.value);
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(e.target.value.toLowerCase());
          }}
          onBlur={() => setHex(value)}
        />
      </div>
      <div className="grid grid-cols-10 gap-1">
        {PALETTE.map((c) => (
          <button
            key={c}
            title={c}
            onClick={() => onChange(c)}
            className={`h-4 rounded-sm border ${c.toLowerCase() === value.toLowerCase() ? 'border-sky-400 ring-1 ring-sky-400' : 'border-white/10'}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value, options, onChange,
}: {
  value: T; options: { id: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-0.5 p-0.5 rounded-lg bg-zinc-800/80 border border-white/10">
      {options.map((o) => (
        <button key={o.id} title={o.title} className={`seg ${value === o.id ? 'seg-active' : ''}`} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>({
  value, options, onChange,
}: {
  value: T; options: { id: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}
