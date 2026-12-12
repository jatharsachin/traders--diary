import type { LucideIcon } from 'lucide-react';

interface JournalMetricProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'neutral' | 'profit' | 'loss' | 'warning' | 'accent';
}

export function JournalMetric({ icon: Icon, label, value, detail, tone = 'neutral' }: JournalMetricProps) {
  return (
    <div className="journal-metric" data-tone={tone}>
      <span className="journal-icon"><Icon size={17} strokeWidth={1.8} aria-hidden /></span>
      <div className="journal-figure">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      {detail && <small>{detail}</small>}
    </div>
  );
}
