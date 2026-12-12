import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

type Kind = 'mistake tag' | 'checklist rule';

function readChoices(key: string): string[] {
  const raw = localStorage.getItem(key);
  if (raw === null) return [];
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || !values.every(value => typeof value === 'string')) {
    throw new Error('Invalid option list');
  }
  return values;
}

export function useTradeChoices(kind: Kind, userId: string | undefined, defaults: string[], selected: string[]) {
  const key = 'tdp_options_v1_' + kind + '_' + (userId || 'guest');
  const [custom, setCustom] = useState<string[]>(() => {
    try { return readChoices(key); } catch { return []; }
  });
  const choices = Array.from(new Set([...defaults, ...custom, ...selected]));

  function add(raw: string, toggle: (name: string) => void) {
    const name = raw.trim().replace(/\s+/g, ' ');
    if (!name) return 'Enter a name.';
    if (/[<>]/.test(name) || (kind === 'mistake tag' && name.includes(','))) {
      return 'Avoid angle brackets and commas in tags.';
    }
    try {
      const latest = readChoices(key);
      const reserved = kind === 'mistake tag' ? ['No Mistake', 'No Mistake (Clean Trade)'] : [];
      if ([...choices, ...latest, ...reserved].some(item => item.toLowerCase() === name.toLowerCase())) {
        setCustom(latest);
        return 'Already available. Select it below.';
      }
      const next = [...latest, name];
      localStorage.setItem(key, JSON.stringify(next));
      setCustom(next);
    } catch {
      return 'Could not save this option in this browser.';
    }
    toggle(name);
    return '';
  }
  return { kind, choices, add };
}

type Props = ReturnType<typeof useTradeChoices> & {
  toggle: (name: string) => void;
  children: React.ReactNode;
};

export function TradeOptionEditor({ kind, add, toggle, children }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    setError('');
    trigger.current?.focus();
  }
  function submit() {
    const message = add(input.current?.value || '', toggle);
    if (!message) return close();
    setError(message);
    input.current?.focus();
  }
  return (
    <div className="trade-options">
      <div className="trade-options-title">
        {children}
        <button type="button" ref={trigger} className="btn btn-secondary"
          aria-label={'Add ' + kind} title={'Add ' + kind} aria-expanded={open}
          onClick={() => open ? close() : setOpen(true)}>
          <Plus size={16} />
        </button>
      </div>
      {open && (
        <div onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
        }}>
          <div className="trade-options-input">
            <input autoFocus ref={input} maxLength={60} className="form-input"
              aria-label={'New ' + kind} placeholder={'New ' + kind}
              onChange={() => setError('')}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.stopPropagation();
                  submit();
                }
              }} />
            <button type="button" className="btn btn-primary" onClick={submit}>Add</button>
            <button type="button" className="btn btn-secondary" aria-label={'Cancel new ' + kind} onClick={close}><X size={15} /></button>
          </div>
          {error && <small role="alert" style={{ color: 'var(--color-loss)' }}>{error}</small>}
        </div>
      )}
    </div>
  );
}
