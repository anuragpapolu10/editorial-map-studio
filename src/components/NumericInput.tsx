import { useState, useEffect } from 'react';

export function NumericInput({ value, min, max, step = 1, unit, label, onChange }: {
  /** null means the selected items have different values */
  value: number | null; min: number; max: number; step?: number; unit: string; label?: string;
  onChange: (v: number) => void;
}) {
  const shown = value === null ? '' : String(value);
  const [local, setLocal] = useState(shown);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setLocal(shown);
  }, [shown, focused]);

  const commit = () => {
    const num = Number(local);
    if (isNaN(num) || local.trim() === '' || local.trim() === '-') {
      setLocal(shown);
    } else {
      const stepped = Number((Math.round(num / step) * step).toFixed(2));
      const clamped = Math.max(min, Math.min(max, stepped));
      if (clamped !== value) onChange(clamped);
      setLocal(String(clamped));
    }
  };

  return (
    <div className="style-value-input-wrap">
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        placeholder={value === null ? '–' : undefined}
        title={value === null ? 'Mixed values' : undefined}
        className="style-value-input"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); commit(); }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      />
      <span className="style-value-unit">{unit}</span>
    </div>
  );
}
