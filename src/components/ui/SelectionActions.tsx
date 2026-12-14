import { Edit2, Trash2 } from 'lucide-react';
import type { ReactNode, SyntheticEvent } from 'react';
import './SelectionActions.css';

export function selectableRow(id: string, selected: string | null, select: (next: string | null) => void) {
  const toggle = (event: SyntheticEvent<HTMLElement>) => {
    if ((event.target as Element).closest('button,input,select,label,textarea,a,summary,[role="button"]')) return;
    select(selected === id ? null : id);
  };
  return {
    tabIndex: 0,
    'data-pick': selected === id ? 'selected' : 'available',
    onClick: toggle,
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        toggle(event);
      }
    },
  };
}

interface Props {
  label?: string;
  hint?: string;
  edit?: () => void;
  remove?: () => void;
  editText?: string;
  deleteText?: string;
  disableDelete?: boolean;
  children?: ReactNode;
}

export function SelectionActions({ label, hint = 'Select a row', edit, remove, editText = 'Edit',
  deleteText = 'Delete', disableDelete, children }: Props) {
  return <div className="selection-actions" role="group" aria-label="Selected record actions">
    <span aria-live="polite" title={label}>{label || hint}</span>
    {children}
    {edit && <button type="button" className="btn btn-secondary" disabled={!label} onClick={edit}>
      <Edit2 size={14}/>{editText}
    </button>}
    {remove && <button type="button" className="btn selection-remove" disabled={!label || disableDelete} onClick={remove}>
      <Trash2 size={14}/>{deleteText}
    </button>}
  </div>;
}
