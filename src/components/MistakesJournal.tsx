import { slideSelection } from '../utils/motion';
import { useState, useMemo } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { filterTradesByFY, formatLocalYYYYMMDD } from '../utils/fyHelper';
import { groupHedgedTrades, cleanHedgeNote, isHedgeLeg } from '../utils/tradeGrouping';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';
import { getTradeMistakes } from '../types';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { 
  Calendar, Search, ArrowUpDown, X, Printer,
  BookOpenCheck, Edit3, Trash2, Plus,
  Eye, EyeOff, ExternalLink
} from 'lucide-react';

interface MistakesJournalProps {
  activeAccountId?: string;
  onEditTrade?: (id: string) => void;
  onOpenNoteModal?: (date?: string) => void;
}

export function MistakesJournal({ activeAccountId = 'Combined', onEditTrade, onOpenNoteModal }: MistakesJournalProps) {
  const { 
    trades: allTrades, 
    selectedFY, 
    isPnlVisible, 
    togglePnlVisibility,
    brokerAccounts,
    dailyNotes,
    deleteDailyNote
  } = useTradeStore();

  // Filter scoped to account (strict multi-account isolation)
  const isMatchAccount = (accId?: string, brokerName?: string) => {
    return isMatchAccountUtil(activeAccountId, brokerAccounts, accId, brokerName);
  };

  const fyTrades = useMemo(() => filterTradesByFY(allTrades, selectedFY), [allTrades, selectedFY]);
  const accountTrades = useMemo(() => {
    return activeAccountId === 'Combined'
      ? fyTrades
      : fyTrades.filter(t => isMatchAccount(t.brokerAccountId, t.broker));
  }, [fyTrades, activeAccountId, brokerAccounts]);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'notes' | 'losses'>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedMonth, setSelectedMonth] = useState<string>('All');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('All');
  const [selectedMistakeTag, setSelectedMistakeTag] = useState<string | null>(null);
  const [mistakeChartMetric, setMistakeChartMetric] = useState<'count' | 'loss'>('count');

  // V11: Mistake tag stats by count & total net loss
  const mistakeTagStats = useMemo(() => {
    const map: Record<string, { tag: string; count: number; totalLoss: number }> = {};
    accountTrades.forEach((t) => {
      const mistakes = getTradeMistakes(t);
      mistakes.forEach((m) => {
        const key = m.trim();
        if (!key || key === 'None') return;
        if (!map[key]) map[key] = { tag: key, count: 0, totalLoss: 0 };
        map[key].count += 1;
        if ((t.netPnL || 0) < 0) {
          map[key].totalLoss += Math.abs(t.netPnL);
        }
      });
    });
    return Object.values(map)
      .sort((a, b) => (mistakeChartMetric === 'count' ? b.count - a.count : b.totalLoss - a.totalLoss))
      .slice(0, 8);
  }, [accountTrades, mistakeChartMetric]);

  // Available accounts in Journal & Notes
  const availableJournalAccounts = useMemo(() => {
    const accMap = new Map<string, string>();
    accountTrades.forEach(t => {
      const accId = t.brokerAccountId || (brokerAccounts.find(a => a.broker?.toLowerCase() === t.broker?.toLowerCase())?.id) || t.broker || 'Other';
      const matched = brokerAccounts.find(a => a.id === t.brokerAccountId) || brokerAccounts.find(a => a.broker?.toLowerCase() === t.broker?.toLowerCase());
      const label = matched ? `${matched.broker} (${matched.accountName})` : (t.broker || 'Other');
      accMap.set(accId, label);
    });
    return Array.from(accMap.entries()).map(([id, label]) => ({ id, label }));
  }, [accountTrades, brokerAccounts]);

  const handleDeleteDailyNote = (date: string) => {
    if (window.confirm(`Are you sure you want to delete the Day-End Note for ${date}?`)) {
      deleteDailyNote(date);
    }
  };

  // Helper to parse MS Word style inline formatting (bold, italic, underline, strikethrough, and font color)
  const renderInlineMarkdown = (content: string): React.ReactNode => {
    if (!content) return '';
    const parts: React.ReactNode[] = [];
    let remaining = content;
    let key = 0;
    const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|<u>.*?<\/u>|~~[^~]+~~|<span style="color:[^"]+">.*?<\/span>)/;

    while (remaining.length > 0) {
      const match = remaining.match(regex);
      if (!match || match.index === undefined) {
        parts.push(remaining);
        break;
      }
      if (match.index > 0) {
        parts.push(remaining.substring(0, match.index));
      }
      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(<strong key={key++} style={{ color: 'var(--text)', fontWeight: 800 }}>{token.slice(2, -2)}</strong>);
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(<em key={key++} style={{ fontStyle: 'italic', color: '#f8fafc' }}>{token.slice(1, -1)}</em>);
      } else if (token.startsWith('<u>') && token.endsWith('</u>')) {
        parts.push(<u key={key++} style={{ textDecoration: 'underline', textUnderlineOffset: '3px' }}>{token.slice(3, -4)}</u>);
      } else if (token.startsWith('~~') && token.endsWith('~~')) {
        parts.push(<span key={key++} style={{ textDecoration: 'line-through', opacity: 0.7 }}>{token.slice(2, -2)}</span>);
      } else if (token.startsWith('<span style="color:') && token.endsWith('</span>')) {
        const colorMatch = token.match(/<span style="color:([^"]+)">([\s\S]*?)<\/span>/);
        if (colorMatch) {
          const colorHex = colorMatch[1];
          const innerText = colorMatch[2];
          parts.push(
            <span key={key++} style={{ color: colorHex, fontWeight: 700 }}>
              {renderInlineMarkdown(innerText)}
            </span>
          );
        } else {
          parts.push(token);
        }
      } else {
        parts.push(token);
      }
      remaining = remaining.substring(match.index + token.length);
    }
    return parts;
  };

  // Helper to format bullets, numbers, and checkboxes cleanly in daily notes with ultra-compact line spacing
  const renderFormattedNoteText = (text: string) => {
    if (!text) return null;

    const isBlankTemplateItem = (s: string) => {
      const plain = s.replace(/<[^>]*>/g, '').trim();
      return /^[•\-\*]\s*[^:]+:\s*$/.test(plain);
    };

    // If text contains HTML tags from WYSIWYG editor, render directly with tight compact line-height!
    if (text.includes('<') && (text.includes('<b>') || text.includes('<strong>') || text.includes('<i>') || text.includes('<u>') || text.includes('<span') || text.includes('<div>') || text.includes('<ul>') || text.includes('<ol>') || text.includes('<br'))) {
      let cleanedHtml = text;
      // Strip empty template tags like <div>• Market Trend:</div> to save vertical space
      cleanedHtml = cleanedHtml.replace(/<(div|p|li)>[•\-\*]\s*[^:<]+:\s*<\/\1>/gi, '');

      return (
        <div 
          className="journal-compact-content"
          style={{ fontSize: '0.82rem', lineHeight: 1.35, color: 'var(--text)', wordBreak: 'break-word' }}
          dangerouslySetInnerHTML={{ 
            __html: `<style>.journal-compact-content p, .journal-compact-content div { margin: 0; padding: 0; line-height: 1.35; } .journal-compact-content ul, .journal-compact-content ol { margin: 2px 0 2px 14px; padding: 0; } .journal-compact-content li { margin-bottom: 2px; line-height: 1.35; }</style>${cleanedHtml}` 
          }}
        />
      );
    }

    const lines = text.split('\n');
    const hasPopulatedLine = lines.some(l => {
      const t = l.trim();
      return t && !isBlankTemplateItem(t);
    });

    const displayLines = hasPopulatedLine
      ? lines.filter(l => !isBlankTemplateItem(l.trim()))
      : lines;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.82rem', lineHeight: 1.35, color: 'var(--text)' }}>
        {displayLines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={idx} style={{ height: '3px' }} />;
          }
          if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', paddingLeft: '2px', lineHeight: 1.35 }}>
                <span style={{ color: 'var(--accent-light)', fontWeight: 800, userSelect: 'none' }}>•</span>
                <span>{renderInlineMarkdown(trimmed.substring(2))}</span>
              </div>
            );
          }
          const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
          if (numMatch) {
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', paddingLeft: '2px', lineHeight: 1.35 }}>
                <span style={{ color: 'var(--accent-light)', fontWeight: 700, minWidth: '16px', userSelect: 'none' }}>{numMatch[1]}.</span>
                <span>{renderInlineMarkdown(numMatch[2])}</span>
              </div>
            );
          }
          if (trimmed.startsWith('☐ ') || trimmed.startsWith('[ ] ')) {
            const content = trimmed.startsWith('☐ ') ? trimmed.substring(2) : trimmed.substring(4);
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', paddingLeft: '2px', lineHeight: 1.35 }}>
                <span style={{ color: 'var(--text-muted)', userSelect: 'none', fontSize: '0.9rem' }}>☐</span>
                <span>{renderInlineMarkdown(content)}</span>
              </div>
            );
          }
          if (trimmed.startsWith('☑ ') || trimmed.startsWith('[x] ') || trimmed.startsWith('[X] ')) {
            const content = trimmed.startsWith('☑ ') ? trimmed.substring(2) : trimmed.substring(4);
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', paddingLeft: '2px', lineHeight: 1.35 }}>
                <span style={{ color: 'var(--profit)', userSelect: 'none', fontSize: '0.9rem' }}>☑</span>
                <span style={{ textDecoration: 'line-through', opacity: 0.75 }}>{renderInlineMarkdown(content)}</span>
              </div>
            );
          }
          return <div key={idx} style={{ lineHeight: 1.35 }}>{renderInlineMarkdown(line)}</div>;
        })}
      </div>
    );
  };

  const getRelativeDayLabel = (dateStr: string) => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (dateStr === todayStr) return 'Today';

    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    if (dateStr === yesterdayStr) return 'Yesterday';

    return null;
  };

  // =========================================================================
  // UNIFIED JOURNAL DAYS: Day-End Notes & Trade Log Notes
  // =========================================================================
  const journalDays = useMemo(() => {
    const datesSet = new Set<string>();

    // 1. Add dates from dailyNotes (that have non-empty content)
    Object.values(dailyNotes || {}).forEach(n => {
      if (n && (n.notes?.trim() || n.lessons?.trim() || n.planForTomorrow?.trim())) {
        datesSet.add(n.date);
      }
    });

    // 2. Add dates from accountTrades
    accountTrades.forEach(t => {
      const d = t.exitDate || t.date;
      if (d) datesSet.add(d);
    });

    // 3. Map each date into a clean day journal card
    const dayEntries = Array.from(datesSet).map(date => {
      const noteTrades = accountTrades.filter(t => (t.exitDate || t.date) === date);
      const dayNetPnL = noteTrades.reduce((sum, t) => sum + (t.netPnL || 0), 0);
      const tradesCount = noteTrades.length;

      // Consolidate paired spreads and filter duplicate hedge legs
      const groupedPositions = groupHedgedTrades(noteTrades);
      const strategyNotesForDay: Array<{
        id: string;
        strategy: string;
        note: string;
        tradePnL: number;
        broker: string;
        brokerAccountId: string;
        accountName: string;
        brokerDisplayName: string;
      }> = [];
      const seenEntries = new Set<string>();

      for (const pos of groupedPositions) {
        // Skip orphan hedge leg if it's already redundant
        if (!pos.isHedgedSpread && isHedgeLeg(pos.leg1)) {
          continue;
        }

        const rawNote = pos.notes || pos.leg1.notes || pos.leg2?.notes || '';
        const cleaned = cleanHedgeNote(rawNote).trim();

        // Include only if a trade note actually exists
        if (!cleaned) {
          continue;
        }

        const stratName = pos.strategy || pos.leg1.strategy || pos.leg2?.strategy || pos.leg1.symbol || 'General Trade';
        const dedupeKey = `${pos.id}:::${cleaned.toLowerCase()}`;
        if (seenEntries.has(dedupeKey)) continue;
        seenEntries.add(dedupeKey);

        const tradePnL = pos.combinedNetPnL;
        const brokerAccountId = pos.leg1.brokerAccountId || (pos.leg2 && pos.leg2.brokerAccountId) || '';
        const broker = pos.broker || pos.leg1.broker || 'Other';
        const matchedAcc = brokerAccounts.find(a => a.id === brokerAccountId) || brokerAccounts.find(a => a.broker?.toLowerCase() === broker.toLowerCase());
        const accountName = matchedAcc ? matchedAcc.accountName : '';
        const brokerDisplayName = matchedAcc ? `${matchedAcc.broker} (${matchedAcc.accountName})` : broker;

        strategyNotesForDay.push({
          id: pos.id,
          strategy: stratName,
          note: cleaned,
          tradePnL,
          broker,
          brokerAccountId,
          accountName,
          brokerDisplayName
        });
      }

      const dNote = dailyNotes?.[date];
      const hasDayNotes = Boolean(dNote && (dNote.notes?.trim() || dNote.lessons?.trim() || dNote.planForTomorrow?.trim()));
      const hasTradeNotes = strategyNotesForDay.length > 0;

      const dateObj = (() => {
        try {
          const parts = date.split('-');
          return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        } catch {
          return new Date();
        }
      })();

      const formattedDate = dateObj.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      return {
        date,
        formattedDate,
        relativeLabel: getRelativeDayLabel(date),
        dailyNote: dNote,
        hasDayNotes,
        tradesCount,
        dayNetPnL,
        strategyNotes: strategyNotesForDay,
        hasTradeNotes
      };
    });

    // Only include days with actual journal notes or trade notes
    return dayEntries.filter(d => d.hasDayNotes || d.hasTradeNotes);
  }, [dailyNotes, accountTrades]);

  // Months available
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    journalDays.forEach(d => {
      if (d.date && d.date.length >= 7) {
        set.add(d.date.substring(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [journalDays]);

  // Filtered Journal Days based on Search, Pills, Month, and Sort
  const filteredJournalDays = useMemo(() => {
    return journalDays.filter(day => {
      // Type pill filter
      if (typeFilter === 'notes' && !day.hasDayNotes && day.strategyNotes.length === 0) return false;
      if (typeFilter === 'losses' && day.dayNetPnL >= 0) return false;

      // Month filter
      if (selectedMonth !== 'All' && !day.date.startsWith(selectedMonth)) return false;

      // Account filter
      if (selectedAccountFilter !== 'All') {
        const hasMatchingTradeNotes = day.strategyNotes.some(
          n => n.brokerAccountId === selectedAccountFilter || n.broker === selectedAccountFilter
        );
        if (!hasMatchingTradeNotes && !day.hasDayNotes) return false;
      }

      // Search query (date, reflections, lessons, plan, strategy, notes)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inDate = day.date.toLowerCase().includes(q) || day.formattedDate.toLowerCase().includes(q);
        const inDayNotes = (day.dailyNote?.notes || '').toLowerCase().includes(q) ||
                           (day.dailyNote?.lessons || '').toLowerCase().includes(q) ||
                           (day.dailyNote?.planForTomorrow || '').toLowerCase().includes(q);
        const inStrat = day.strategyNotes.some(s => 
          s.strategy.toLowerCase().includes(q) || 
          s.note.toLowerCase().includes(q)
        );
        if (!inDate && !inDayNotes && !inStrat) return false;
      }

      // V11: Mistake tag filter
      if (selectedMistakeTag) {
        const hasTag = accountTrades.some(
          (t) => (t.exitDate || t.date) === day.date && getTradeMistakes(t).includes(selectedMistakeTag)
        );
        if (!hasTag) return false;
      }

      return true;
    }).sort((a, b) => {
      return sortOrder === 'desc' 
        ? b.date.localeCompare(a.date) 
        : a.date.localeCompare(b.date);
    });
  }, [journalDays, typeFilter, selectedMonth, selectedAccountFilter, searchQuery, sortOrder, selectedMistakeTag, accountTrades]);

  // Metric counts for filter pills
  const notedDaysCount = useMemo(() => journalDays.filter(d => d.hasDayNotes || d.strategyNotes.length > 0).length, [journalDays]);
  const lossDaysCount = useMemo(() => journalDays.filter(d => d.dayNetPnL < 0).length, [journalDays]);

  return (
    <div className="glass-card animate-tab-panel" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* V11: Mistake Tags Horizontal Bar Chart + Click Filter */}
      {mistakeTagStats.length > 0 && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-subtle)',
            border: '1px solid var(--border)',
            marginBottom: '4px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)' }}>
                Mistake Tags Breakdown
              </span>
              {selectedMistakeTag && (
                <button
                  type="button"
                  onClick={() => setSelectedMistakeTag(null)}
                  className="tdp-badge tdp-badge--loss"
                  style={{ cursor: 'pointer', fontSize: '0.68rem' }}
                  title="Clear mistake tag filter"
                >
                  Filtered: {selectedMistakeTag} <X size={11} />
                </button>
              )}
            </div>
            <div className="tdp-tabs">
              <button
                type="button"
                role="tab"
                ref={mistakeChartMetric === 'count' ? slideSelection : undefined} data-slide="soft"
                aria-selected={mistakeChartMetric === 'count'}
                className="tdp-tab-btn"
                onClick={() => setMistakeChartMetric('count')}
              >
                By Count
              </button>
              <button
                type="button"
                role="tab"
                ref={mistakeChartMetric === 'loss' ? slideSelection : undefined} data-slide="soft"
                aria-selected={mistakeChartMetric === 'loss'}
                className="tdp-tab-btn"
                onClick={() => setMistakeChartMetric('loss')}
              >
                By Net Loss
              </button>
            </div>
          </div>

          <div style={{ height: Math.max(120, mistakeTagStats.length * 28), width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={mistakeTagStats}
                layout="vertical"
                margin={{ top: 2, right: 24, left: 8, bottom: 2 }}
              >
                <XAxis
                  type="number"
                  stroke="var(--dim)"
                  fontSize={10}
                  tickLine={false}
                  tickFormatter={(v) =>
                    mistakeChartMetric === 'loss'
                      ? (isPnlVisible ? `₹${Math.round(v)}` : '••')
                      : String(v)
                  }
                />
                <YAxis
                  type="category"
                  dataKey="tag"
                  width={120}
                  stroke="var(--muted)"
                  fontSize={11}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: any) => [
                    mistakeChartMetric === 'loss'
                      ? (isPnlVisible ? `₹${Math.round(Number(value)).toLocaleString('en-IN')}` : '••••')
                      : `${value} trades`,
                    mistakeChartMetric === 'loss' ? 'Total Net Loss' : 'Occurrences',
                  ]}
                  contentStyle={{
                    background: 'var(--surface-elevated)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '8px',
                    color: 'var(--text)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey={mistakeChartMetric === 'count' ? 'count' : 'totalLoss'}
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry: any) => {
                    const tag = entry?.tag || entry?.payload?.tag;
                    if (tag) {
                      setSelectedMistakeTag((prev) => (prev === tag ? null : tag));
                    }
                  }}
                >
                  {mistakeTagStats.map((entry) => (
                    <Cell
                      key={entry.tag}
                      fill={selectedMistakeTag === entry.tag ? 'var(--accent)' : 'var(--loss)'}
                      fillOpacity={selectedMistakeTag && selectedMistakeTag !== entry.tag ? 0.35 : 0.85}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      {/* 1. Header Bar: Title, Day Count Badge, and Action Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ 
            width: '28px', 
            height: '28px', 
            borderRadius: '8px', 
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.2) 0%, rgba(99, 102, 241, 0.2) 100%)', 
            color: 'var(--accent-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid rgba(56, 189, 248, 0.3)'
          }}>
            <BookOpenCheck size={16} color="#38bdf8" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, letterSpacing: '-0.01em', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Journal & Notes</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-dim)', background: 'rgba(255, 255, 255, 0.05)', padding: '1px 7px', borderRadius: '9999px', border: '1px solid var(--border-color)' }}>
                {journalDays.length} Days
              </span>
            </h2>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button 
            onClick={togglePnlVisibility}
            className="btn btn-secondary"
            style={{ padding: '4px 9px', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
            title={isPnlVisible ? "Hide P&L Numbers" : "Show P&L Numbers"}
          >
            {isPnlVisible ? <EyeOff size={13} /> : <Eye size={13} color="var(--primary)" />}
            <span>{isPnlVisible ? 'Hide P&L' : 'Show P&L'}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="btn btn-secondary"
            style={{ padding: '4px 9px', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
            title="Print or Export Journal to PDF"
          >
            <Printer size={13} />
            <span className="hide-mobile">Print / PDF</span>
          </button>
        </div>
      </div>

      {/* 2. Unified Action & Filter Toolbar */}
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '8px',
          padding: '6px 10px',
          background: 'rgba(255, 255, 255, 0.02)',
          borderRadius: '8px',
          border: '1px solid var(--border-color)'
        }}
      >
        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '300px' }}>
          <Search 
            size={13} 
            color="var(--text-dim)" 
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} 
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search in notes, lessons, plan, strategies..."
            style={{
              width: '100%',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              padding: '4px 10px 4px 28px',
              fontSize: '0.76rem',
              outline: 'none'
            }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Quick Filter Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          <button
            ref={typeFilter === 'all' ? slideSelection : undefined}
            onClick={() => setTypeFilter('all')}
            className="btn"
            style={{
              padding: '2px 9px',
              fontSize: '0.72rem',
              fontWeight: 700,
              borderRadius: '9999px',
              background: typeFilter === 'all' ? 'var(--primary)' : 'rgba(255,255,255,0.04)',
              color: typeFilter === 'all' ? '#fff' : 'var(--text-muted)',
              border: '1px solid ' + (typeFilter === 'all' ? 'var(--primary)' : 'var(--border-color)')
            }}
          >
            All Days ({journalDays.length})
          </button>

          <button
            ref={typeFilter === 'notes' ? slideSelection : undefined}
            onClick={() => setTypeFilter('notes')}
            className="btn"
            style={{
              padding: '2px 9px',
              fontSize: '0.72rem',
              fontWeight: 700,
              borderRadius: '9999px',
              background: typeFilter === 'notes' ? 'var(--primary)' : 'rgba(255,255,255,0.04)',
              color: typeFilter === 'notes' ? '#fff' : 'var(--text-muted)',
              border: '1px solid ' + (typeFilter === 'notes' ? 'var(--primary)' : 'var(--border-color)')
            }}
          >
            📝 Notes ({notedDaysCount})
          </button>

          <button
            ref={typeFilter === 'losses' ? slideSelection : undefined}
            onClick={() => setTypeFilter('losses')}
            className="btn"
            style={{
              padding: '2px 9px',
              fontSize: '0.72rem',
              fontWeight: 700,
              borderRadius: '9999px',
              background: typeFilter === 'losses' ? '#f87171' : 'rgba(255,255,255,0.04)',
              color: typeFilter === 'losses' ? '#fff' : 'var(--text-muted)',
              border: '1px solid ' + (typeFilter === 'losses' ? '#f87171' : 'var(--border-color)')
            }}
          >
            🔴 Losses ({lossDaysCount})
          </button>
        </div>

        {/* Month, Layout, Sort, and + Write Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Account Filter dropdown */}
          {availableJournalAccounts.length > 1 && (
            <select
              value={selectedAccountFilter}
              onChange={(e) => setSelectedAccountFilter(e.target.value)}
              className="form-select"
              style={{ padding: '3px 7px', fontSize: '0.72rem', height: '28px', width: 'auto', borderRadius: '5px', background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', outline: 'none' }}
              title="Filter notes by Broker Account"
            >
              <option value="All">All Accounts ({availableJournalAccounts.length})</option>
              {availableJournalAccounts.map(acc => (
                <option key={acc.id} value={acc.id}>{acc.label}</option>
              ))}
            </select>
          )}

          {availableMonths.length > 1 && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="form-select"
              style={{ padding: '3px 7px', fontSize: '0.72rem', height: '28px', width: 'auto', borderRadius: '5px', background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', outline: 'none' }}
            >
              <option value="All">All Months</option>
              {availableMonths.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          )}

          {/* Sort button */}
          <button
            onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
            className="btn btn-secondary"
            style={{ padding: '4px 8px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px' }}
            title="Sort Newest / Oldest"
          >
            <ArrowUpDown size={11} />
            <span>{sortOrder === 'desc' ? 'Newest' : 'Oldest'}</span>
          </button>

          {/* + Write Day Note button */}
          <button
            onClick={() => onOpenNoteModal?.(formatLocalYYYYMMDD())}
            className="btn btn-primary"
            style={{
              padding: '4px 9px',
              fontSize: '0.74rem',
              fontWeight: 700,
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} />
            <span>Write Day Note</span>
          </button>
        </div>
      </div>

      {/* 3. Merged Day Cards Feed (List View) */}
      {filteredJournalDays.length === 0 ? (
        <div 
          style={{ 
            padding: '50px 20px', 
            textAlign: 'center', 
            borderRadius: '14px',
            border: '1px dashed var(--border-color)',
            background: 'rgba(255, 255, 255, 0.01)'
          }}
        >
          <BookOpenCheck size={40} color="var(--text-dim)" style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
            {searchQuery ? 'No journal notes matched your search' : 'No Journal Notes Found'}
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: '380px', margin: '0 auto 16px' }}>
            Log trade notes or record day reflections to see them organized here.
          </p>
          <button
            onClick={() => onOpenNoteModal?.(formatLocalYYYYMMDD())}
            className="btn btn-primary"
            style={{ padding: '7px 16px', fontSize: '0.82rem', fontWeight: 650, borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={15} />
            <span>Write Today's Note</span>
          </button>
        </div>
      ) : (
        <div 
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '8px' 
          }}
        >
          {filteredJournalDays.map(day => {
            const isProfit = day.dayNetPnL >= 0;
            const hasBothColumns = day.hasDayNotes && day.hasTradeNotes;

            // Dynamically proportion columns based on actual data volume in each column
            let leftRatio = 50;
            if (hasBothColumns) {
              const stripHtml = (html?: string) => (html || '').replace(/<[^>]*>/g, '').trim();
              const leftText = stripHtml(day.dailyNote?.notes) + ' ' + (day.dailyNote?.lessons || '') + ' ' + (day.dailyNote?.planForTomorrow || '');
              const leftLength = leftText.trim().length;

              const rightText = day.strategyNotes.map(s => `${s.strategy} ${s.note}`).join(' ');
              const rightLength = rightText.trim().length;

              const total = leftLength + rightLength;
              if (total > 0) {
                // Clamped between 26% and 65% so columns automatically grow/shrink to fit data
                const calculatedPercent = (leftLength / total) * 100;
                leftRatio = Math.round(Math.min(Math.max(calculatedPercent, 26), 65));
              }
            }

            return (
              <div
                key={day.date}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
                }}
              >
                {/* Day Card Header Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={13} color="var(--primary)" />
                      <span>{day.formattedDate}</span>
                    </span>

                    {day.relativeLabel && (
                      <span style={{ fontSize: '0.65rem', fontWeight: 750, padding: '1px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-light)' }}>
                        {day.relativeLabel}
                      </span>
                    )}

                    {/* Trade Count & Day PnL */}
                    {day.tradesCount > 0 ? (
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span>•</span>
                        <span>{day.tradesCount}T</span>
                        <span>•</span>
                        <span style={{ 
                          fontWeight: 700, 
                          color: isProfit ? '#10b981' : '#f87171',
                          fontFamily: 'var(--font-mono)'
                        }}>
                          {isPnlVisible ? `${isProfit ? '+' : ''}₹${Math.round(day.dayNetPnL).toLocaleString('en-IN')}` : '••••'}
                        </span>
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                        • 0 trades
                      </span>
                    )}
                  </div>

                  {/* Actions: Edit / Write Day Note & Delete */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      onClick={() => onOpenNoteModal?.(day.date)}
                      className="btn btn-secondary"
                      style={{
                        padding: '2px 7px',
                        fontSize: '0.7rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                        color: 'var(--accent-light)',
                        borderColor: 'rgba(56, 189, 248, 0.3)',
                        background: 'rgba(56, 189, 248, 0.06)'
                      }}
                      title={day.hasDayNotes ? "Edit Day Note" : "Write Day Note for this date"}
                    >
                      <Edit3 size={11} />
                      <span>{day.hasDayNotes ? 'Edit Note' : '+ Day Note'}</span>
                    </button>

                    {day.hasDayNotes && (
                      <button
                        onClick={() => handleDeleteDailyNote(day.date)}
                        className="btn btn-secondary"
                        style={{
                          padding: '2px 5px',
                          fontSize: '0.7rem',
                          color: 'var(--loss)',
                          borderColor: 'rgba(239, 68, 68, 0.3)',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                        title="Delete Day Note"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Card Content: Dynamic Column Widths according to data volume */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: hasBothColumns ? `minmax(220px, ${leftRatio}%) minmax(0, 1fr)` : '1fr',
                    gap: '10px',
                    alignItems: 'start'
                  }}
                >
                  {/* Left Column: Day-End Reflections */}
                  {day.hasDayNotes && day.dailyNote && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                      {/* Body Reflections */}
                      {day.dailyNote.notes && (
                        <div 
                          style={{ 
                            background: 'var(--surface-elevated)',
                            padding: '6px 10px', 
                            borderRadius: '6px', 
                            border: '1px solid rgba(255, 255, 255, 0.04)',
                            maxHeight: '190px',
                            overflowY: 'auto'
                          }}
                        >
                          {renderFormattedNoteText(day.dailyNote.notes)}
                        </div>
                      )}

                      {/* Lesson */}
                      {day.dailyNote.lessons && (
                        <div 
                          style={{ 
                            padding: '4px 8px', 
                            borderRadius: '6px', 
                            background: 'rgba(56, 189, 248, 0.05)', 
                            borderLeft: '3px solid #38bdf8',
                            fontSize: '0.76rem',
                            lineHeight: 1.35,
                            color: 'var(--text-main)',
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: '5px'
                          }}
                        >
                          <span style={{ fontWeight: 700, color: 'var(--accent-light)', whiteSpace: 'nowrap' }}>💡 Lesson:</span>
                          <span style={{ whiteSpace: 'pre-wrap' }}>{day.dailyNote.lessons}</span>
                        </div>
                      )}

                      {/* Tomorrow's Plan */}
                      {day.dailyNote.planForTomorrow && (
                        <div 
                          style={{ 
                            padding: '4px 8px', 
                            borderRadius: '6px', 
                            background: 'rgba(168, 85, 247, 0.05)', 
                            borderLeft: '3px solid #a855f7',
                            fontSize: '0.76rem',
                            lineHeight: 1.35,
                            color: 'var(--text-main)',
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: '5px'
                          }}
                        >
                          <span style={{ fontWeight: 700, color: 'var(--violet)', whiteSpace: 'nowrap' }}>🎯 Tomorrow:</span>
                          <span style={{ whiteSpace: 'pre-wrap' }}>{day.dailyNote.planForTomorrow}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Right Column: Trade Log Notes (Account/Broker Separated) */}
                  {day.hasTradeNotes && (() => {
                    const activeNotes = selectedAccountFilter === 'All' 
                      ? day.strategyNotes 
                      : day.strategyNotes.filter(n => n.brokerAccountId === selectedAccountFilter || n.broker === selectedAccountFilter);

                    if (activeNotes.length === 0) return null;

                    // Group notes by Account/Broker
                    const accMap = new Map<string, {
                      accountKey: string;
                      broker: string;
                      accountName: string;
                      displayName: string;
                      netPnL: number;
                      notes: typeof day.strategyNotes;
                    }>();

                    activeNotes.forEach(item => {
                      const key = item.brokerAccountId || item.brokerDisplayName || item.broker || 'Other';
                      const existing = accMap.get(key);
                      if (existing) {
                        existing.netPnL += item.tradePnL;
                        existing.notes.push(item);
                      } else {
                        accMap.set(key, {
                          accountKey: key,
                          broker: item.broker || 'Other',
                          accountName: item.accountName || '',
                          displayName: item.brokerDisplayName || item.broker || 'Account',
                          netPnL: item.tradePnL,
                          notes: [item]
                        });
                      }
                    });

                    const groupedAccounts = Array.from(accMap.values());

                    return (
                      <div 
                        style={{ 
                          padding: '6px 8px', 
                          borderRadius: '6px', 
                          background: 'var(--surface-subtle)',
                          border: '1px solid rgba(255, 255, 255, 0.04)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          maxHeight: '260px',
                          overflowY: 'auto',
                          minWidth: 0
                        }}
                      >
                        {groupedAccounts.length === 1 ? (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1px' }}>
                              <span style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Trade Log Notes ({activeNotes.length}):
                              </span>
                              <span 
                                style={{ 
                                  fontSize: '0.68rem', 
                                  fontWeight: 700, 
                                  color: 'var(--accent-light)',
                                  background: 'rgba(56, 189, 248, 0.08)', 
                                  border: '1px solid rgba(56, 189, 248, 0.22)', 
                                  padding: '1px 6px', 
                                  borderRadius: '4px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <span>🎯 {groupedAccounts[0].displayName}</span>
                                <span style={{ color: groupedAccounts[0].netPnL >= 0 ? '#10b981' : '#f87171' }}>
                                  ({isPnlVisible ? `${groupedAccounts[0].netPnL >= 0 ? '+' : ''}₹${Math.round(groupedAccounts[0].netPnL).toLocaleString('en-IN')}` : '••••'})
                                </span>
                              </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              {groupedAccounts[0].notes.map(item => (
                                <div 
                                  key={item.id}
                                  style={{ 
                                    display: 'flex', 
                                    alignItems: 'baseline',
                                    flexWrap: 'wrap',
                                    gap: '5px', 
                                    fontSize: '0.78rem', 
                                    lineHeight: 1.35,
                                    padding: '1px 2px'
                                  }}
                                >
                                  <span style={{ color: 'var(--accent-light)', fontWeight: 800, userSelect: 'none', fontSize: '0.8rem' }}>•</span>
                                  <span style={{ fontWeight: 700, color: 'var(--accent-light)', overflowWrap: 'anywhere', fontSize: '0.72rem' }}>
                                    {item.strategy}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: '0.67rem',
                                      fontWeight: 700,
                                      fontFamily: 'var(--font-mono)',
                                      color: item.tradePnL >= 0 ? '#10b981' : '#f87171',
                                      background: item.tradePnL >= 0 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                      padding: '0 4px',
                                      borderRadius: '3px',
                                      whiteSpace: 'nowrap'
                                    }}
                                    title={`Trade PnL for ${item.strategy}`}
                                  >
                                    {isPnlVisible ? `${item.tradePnL >= 0 ? '+' : ''}₹${Math.round(item.tradePnL).toLocaleString('en-IN')}` : '••••'}
                                  </span>
                                  <span style={{ color: 'var(--muted)', fontSize: '0.72rem' }}>:</span>
                                  <span style={{ color: 'var(--text)', flex: 1, wordBreak: 'break-word' }}>
                                    {item.note}
                                  </span>
                                  {onEditTrade && (
                                    <button
                                      onClick={() => onEditTrade(item.id)}
                                      style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: 'var(--text-dim)',
                                        cursor: 'pointer',
                                        padding: '0 2px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        opacity: 0.7
                                      }}
                                      title="Edit Trade in TradeLogger"
                                    >
                                      <ExternalLink size={10} />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1px' }}>
                              <span style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Trade Log Notes ({activeNotes.length}) • {groupedAccounts.length} Accounts:
                              </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {groupedAccounts.map(accGroup => (
                                <div 
                                  key={accGroup.accountKey}
                                  style={{
                                    background: 'rgba(255, 255, 255, 0.02)',
                                    border: '1px solid rgba(255, 255, 255, 0.05)',
                                    borderRadius: '6px',
                                    padding: '4px 7px'
                                  }}
                                >
                                  {/* Account Sub-Header */}
                                  <div 
                                    style={{ 
                                      display: 'flex', 
                                      justifyContent: 'space-between', 
                                      alignItems: 'center', 
                                      paddingBottom: '3px', 
                                      marginBottom: '3px',
                                      borderBottom: '1px dashed rgba(255, 255, 255, 0.06)' 
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ fontSize: '0.72rem', fontWeight: 750, color: 'var(--accent-light)' }}>
                                        🎯 {accGroup.displayName}
                                      </span>
                                      <span style={{ fontSize: '0.64rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                                        ({accGroup.notes.length} note{accGroup.notes.length > 1 ? 's' : ''})
                                      </span>
                                    </div>
                                    <span 
                                      style={{ 
                                        fontSize: '0.68rem', 
                                        fontWeight: 750, 
                                        fontFamily: 'var(--font-mono)', 
                                        color: accGroup.netPnL >= 0 ? '#10b981' : '#f87171' 
                                      }}
                                    >
                                      {isPnlVisible ? `${accGroup.netPnL >= 0 ? '+' : ''}₹${Math.round(accGroup.netPnL).toLocaleString('en-IN')}` : '••••'}
                                    </span>
                                  </div>

                                  {/* Account Notes Items */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                    {accGroup.notes.map(item => (
                                      <div 
                                        key={item.id}
                                        style={{ 
                                          display: 'flex', 
                                          alignItems: 'baseline',
                                    flexWrap: 'wrap',
                                          gap: '5px', 
                                          fontSize: '0.78rem', 
                                          lineHeight: 1.35,
                                          padding: '1px 2px'
                                        }}
                                      >
                                        <span style={{ color: 'var(--accent-light)', fontWeight: 800, userSelect: 'none', fontSize: '0.8rem' }}>•</span>
                                        <span style={{ fontWeight: 700, color: 'var(--accent-light)', overflowWrap: 'anywhere', fontSize: '0.72rem' }}>
                                          {item.strategy}
                                        </span>
                                        <span
                                          style={{
                                            fontSize: '0.67rem',
                                            fontWeight: 700,
                                            fontFamily: 'var(--font-mono)',
                                            color: item.tradePnL >= 0 ? '#10b981' : '#f87171',
                                            background: item.tradePnL >= 0 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                            padding: '0 4px',
                                            borderRadius: '3px',
                                            whiteSpace: 'nowrap'
                                          }}
                                          title={`Trade PnL for ${item.strategy}`}
                                        >
                                          {isPnlVisible ? `${item.tradePnL >= 0 ? '+' : ''}₹${Math.round(item.tradePnL).toLocaleString('en-IN')}` : '••••'}
                                        </span>
                                        <span style={{ color: 'var(--muted)', fontSize: '0.72rem' }}>:</span>
                                        <span style={{ color: 'var(--text)', flex: 1, wordBreak: 'break-word' }}>
                                          {item.note}
                                        </span>
                                        {onEditTrade && (
                                          <button
                                            onClick={() => onEditTrade(item.id)}
                                            style={{
                                              background: 'transparent',
                                              border: 'none',
                                              color: 'var(--text-dim)',
                                              cursor: 'pointer',
                                              padding: '0 2px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              opacity: 0.7
                                            }}
                                            title="Edit Trade in TradeLogger"
                                          >
                                            <ExternalLink size={10} />
                                          </button>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
