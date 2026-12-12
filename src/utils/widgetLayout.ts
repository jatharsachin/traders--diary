export const labels = {
  equity: 'Equity curve', analytics: 'Performance analytics', brokers: 'Broker performance',
  heatmap: 'Trading heatmap', weekly: 'Latest week',
};
export type Id = keyof typeof labels;
export type Item = { id: Id; visible: boolean };
export const defaults = (Object.keys(labels) as Id[]).map(id => ({ id, visible: true }));

export function readLayout(key: string): Item[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(saved)) return defaults;
    const remaining = new Set(defaults.map(item => item.id));
    const items: Item[] = [];
    for (const row of saved) {
      if (typeof row?.visible === 'boolean' && remaining.delete(row.id)) {
        items.push({ id: row.id, visible: row.visible });
      }
    }
    return [...items, ...defaults.filter(item => remaining.has(item.id))];
  } catch {
    return defaults;
  }
}
