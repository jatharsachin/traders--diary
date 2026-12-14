import { selectableRow, SelectionActions } from './ui/SelectionActions';
import { slideSelection } from '../utils/motion';
import { useState, useMemo } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { filterTradesByFY, formatLocalYYYYMMDD } from '../utils/fyHelper';
import { groupHedgedTrades, cleanHedgeNote, isHedgeLeg } from '../utils/tradeGrouping';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';
import { getTradeMistakes } from '../types';
import { ChartBar, ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import './MistakesJournal.css';
import { 
  Calendar, Search, ArrowUpDown, X, Printer,
  BookOpenCheck, Plus,
  ExternalLink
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
    const map: Record<string, { tag: string; count: number; totalLoss: number }> = Object.create(null);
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
      .sort((a, b) => (!isPnlVisible || mistakeChartMetric === 'count' ? b.count - a.count : b.totalLoss - a.totalLoss));
  }, [accountTrades, mistakeChartMetric, isPnlVisible]);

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
      if (typeFilter === 'notes' && !day.hasDayNotes) return false;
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
        const q = searchQuery.trim().toLowerCase();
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
  const notedDaysCount = useMemo(() => journalDays.filter(d => d.hasDayNotes).length, [journalDays]);
  const lossDaysCount = useMemo(() => journalDays.filter(d => d.dayNetPnL < 0).length, [journalDays]);

  const [selectedDay, selectDay] = useState<string | null>(null);
  const pickedDay = filteredJournalDays.find(day => day.date === selectedDay);
  const [showMistakes, setShowMistakes] = useState(false);
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const allFolded = filteredJournalDays.every(day => folded.has(day.date));
  const byLoss = isPnlVisible && mistakeChartMetric === 'loss';
  const peak = Math.max(1, ...mistakeTagStats.map(t => byLoss ? t.totalLoss : t.count));
  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setSelectedAccountFilter('All');
    setSelectedMonth('All');
    setSelectedMistakeTag(null);
    selectDay(null);
  };

  return (
    <div className="journal-feed animate-tab-panel">
      <section className="glass-card jf-tools">
        <header>
          <h2><BookOpenCheck size={19}/>Journal &amp; Notes <small>{filteredJournalDays.length} of {journalDays.length} days</small></h2>
          <div className="jf-actions">
            {mistakeTagStats.length > 0 && <button className="btn btn-secondary" aria-expanded={showMistakes}
              onClick={() => setShowMistakes(v => !v)}><ChartBar size={14}/>Mistakes<ChevronDown size={14}/></button>}

          <button
            onClick={() => window.print()}
            className="btn btn-secondary"
            style={{ padding: '4px 9px', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
            aria-label="Print or export journal" title="Print or Export Journal to PDF"
          >
            <Printer size={13} />
            <span className="jf-print-label">Print / PDF</span>
          </button>
            <button className="btn btn-primary" onClick={() => onOpenNoteModal?.(formatLocalYYYYMMDD())}>
              <Plus size={14}/>Write day note
            </button>
          </div>
        </header>
        {showMistakes && mistakeTagStats.length > 0 && <div className="jf-mistakes">
          <div className="jf-actions">
            <strong>Mistakes · {selectedFY}</strong>
            <button className="btn btn-secondary" aria-pressed={!byLoss} onClick={()=>setMistakeChartMetric('count')}>Count</button>
            {isPnlVisible && <button className="btn btn-secondary" aria-pressed={byLoss} onClick={()=>setMistakeChartMetric('loss')}>Net loss</button>}
          </div>
          <div className="jf-bars">
            {mistakeTagStats.map(({tag,count,totalLoss}) => (
              <button key={tag} aria-pressed={selectedMistakeTag === tag} onClick={()=>setSelectedMistakeTag(tag === selectedMistakeTag ? null : tag)}>
                <span>{tag}</span>
                <strong className="font-mono">{byLoss ? '₹' + Math.round(totalLoss).toLocaleString('en-IN') : count}</strong>
                <i style={{width: ((byLoss ? totalLoss : count) / peak * 100) + '%'}}/>
              </button>
            ))}
          </div>
        </div>}
        <div className="jf-filters">
          <label className="jf-search"><Search size={15}/><input type="search" value={searchQuery} aria-label="Search journal"
            placeholder="Search notes, strategies or dates" onChange={e=>setSearchQuery(e.target.value)}/></label>
          <div className="jf-pills">
            {([['all','All days',journalDays.length],['notes','Day notes',notedDaysCount],['losses','Losses',lossDaysCount]] as const).map(([key,name,count]) =>
              <button key={key} className="btn" aria-pressed={typeFilter === key} ref={typeFilter === key ? slideSelection : undefined}
                onClick={()=>setTypeFilter(key)}>{name} · {count}</button>)}
          </div>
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
              aria-label="Month" value={selectedMonth}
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
        </div>
        <div className="jf-controls">
          {selectedMistakeTag && <button className="btn btn-secondary" onClick={()=>setSelectedMistakeTag(null)}>{selectedMistakeTag}<X size={12}/></button>}
          {(searchQuery || selectedMonth !== 'All' || typeFilter !== 'all' || selectedAccountFilter !== 'All' || selectedMistakeTag) &&
            <button className="btn btn-secondary" onClick={resetFilters}>Clear filters</button>}
          {filteredJournalDays.length > 0 && <>
            <button className="btn btn-secondary" onClick={()=>setFolded(new Set(allFolded ? [] : filteredJournalDays.map(day => day.date)))}>
              {allFolded ? <ChevronsUpDown size={14}/> : <ChevronsDownUp size={14}/>}{allFolded ? 'Expand all' : 'Collapse all'}
            </button>
            <SelectionActions label={pickedDay?.date} hint="Select a journal day" editText={pickedDay && !pickedDay.hasDayNotes ? 'Write note' : 'Edit note'}
              edit={() => pickedDay && onOpenNoteModal?.(pickedDay.date)} disableDelete={!pickedDay?.hasDayNotes}
              deleteText="Delete note" remove={() => pickedDay && handleDeleteDailyNote(pickedDay.date)} />
          </>}
        </div>
      </section>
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
            {journalDays.length ? 'No days match these filters' : 'No Journal Notes Found'}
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
                key={day.date} {...selectableRow(day.date, selectedDay, selectDay)}
                className="jf-day"
              >
                <header>
                  <button type="button" aria-label={'Toggle notes for ' + day.date} aria-expanded={!folded.has(day.date)}
                    onClick={() => setFolded(prev => {
                      const next = new Set(prev);
                      if (!next.delete(day.date)) next.add(day.date);
                      return next;
                    })}><ChevronDown size={15}/></button>
                  <Calendar size={14}/><strong>{day.formattedDate}</strong>
                  {day.relativeLabel && <small>{day.relativeLabel}</small>}
                  <span>{day.tradesCount} {day.tradesCount === 1 ? 'trade' : 'trades'}</span>
                  {day.tradesCount > 0 && <strong className="font-mono" style={{marginLeft:'auto', color:!isPnlVisible ? 'var(--text-muted)' : isProfit ? 'var(--color-win)' : 'var(--color-loss)'}}>
                          {isPnlVisible ? `${isProfit ? '+' : ''}₹${Math.round(day.dayNetPnL).toLocaleString('en-IN')}` : '••••'}
                  </strong>}
                </header>
                <div className="jf-body" hidden={folded.has(day.date)}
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
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Trade Log Notes ({activeNotes.length}):
                              </span>
                              <span 
                                style={{ 
                                  fontSize: '0.74rem',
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
                                <span style={{ color: groupedAccounts[0].netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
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
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      fontFamily: 'var(--font-mono)',
                                      color: item.tradePnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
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
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Trade Log Notes ({activeNotes.length}) • {groupedAccounts.length} Accounts:
                              </span>
                            </div>

                            <div className="jf-accounts">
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
                                        fontSize: '0.74rem',
                                        fontWeight: 750, 
                                        fontFamily: 'var(--font-mono)', 
                                        color: accGroup.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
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
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            fontFamily: 'var(--font-mono)',
                                            color: item.tradePnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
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
