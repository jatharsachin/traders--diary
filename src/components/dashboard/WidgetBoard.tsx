import { useWidgetMotion } from '../../utils/motion';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { labels, defaults, readLayout, type Id, type Item } from '../../utils/widgetLayout';

export function WidgetBoard({ owner, widgets }: { owner: string; widgets: Record<Id, ReactNode> }) {
  const key = 'tdp_dashboard_layout_v1_' + owner;
  const [layout, setLayout] = useState(() => readLayout(key));
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const { head, capture } = useWidgetMotion(layout);
  const count = layout.filter(item => item.visible).length;
  function update(next: Item[]) {
    capture();
    setLayout(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function move(index: number, offset: number) {
    const next = layout.slice();
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item);
    update(next);
  }
  return <>
    <div ref={head} className="widget-line widget-head">
      <strong>Overview <small>· {count} of {layout.length} widgets</small></strong>
      <button className="btn btn-secondary" type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
        <SlidersHorizontal size={14} /> {editing ? 'Done' : 'Customize'}
      </button>
    </div>
    {failed && <span role="alert">Could not save this layout. Changes apply for this view only.</span>}
    {editing && <section className="glass-card widget-editor" aria-label="Customize widgets">
      {layout.map(({ id, visible }, i) => <div key={id} className="widget-line">
        <label><input type="checkbox" checked={visible} onChange={() =>
          update(layout.map(item => item.id === id ? { id, visible: !visible } : item))} />{labels[id]}</label>
        <button className="btn btn-secondary" disabled={!i} aria-label={`Move ${labels[id]} up`} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
        <button className="btn btn-secondary" disabled={i === layout.length - 1} aria-label={`Move ${labels[id]} down`} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
      </div>)}
      <div className="widget-line"><small>Saved on this browser</small>
        <button className="btn btn-secondary" onClick={() => update(defaults)}>Restore layout</button>
      </div>
    </section>}
    {!count && <p>Choose Customize to show widgets.</p>}
    {layout.map(({ id, visible }) => visible && <div key={id} data-widget={id} style={{ display: 'contents' }}>{widgets[id]}</div>)}
  </>;
}
