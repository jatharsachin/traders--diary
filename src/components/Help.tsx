import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, Maximize2, Search, X } from 'lucide-react';
import '../styles/guides.css';

const destinations = {
  settings: 'Profile Settings', logger: 'Log Trade', logs: 'Logs', dashboard: 'Dashboard',
  calendar: 'Calendar', daybook: 'Day Book', mistakes: 'Journal & Notes', ledger: 'Ledger',
  account: 'Investments', strategies: 'Setups', taxation: 'Taxation', contractNotes: 'Contract Notes',
  shortcuts: 'Keyboard shortcuts',
};
export type GuideDestination = keyof typeof destinations;
interface Guide {
  title: string;
  target: GuideDestination;
  steps: string[];
  tip: string;
  image?: string;
}

const guides: Guide[] = [
  {
    title: 'Set up your account', target: 'settings', image: 'dashboard',
    steps: [
      'Open Profile & Accounts in Settings. Scroll to Broker Accounts and check whether your account is already listed.',
      'For a new account, select the broker and enter the account holder, starting capital and start date. Add the account once.',
      'Close Settings. At the top of the diary, select your account and financial year (FY). Choose All Segments to see every trade.',
    ],
    tip: 'Look at the filters above the sample dashboard. If a trade seems missing, check these before entering it again.',
  },
  {
    title: 'Log your first trade', target: 'logger', image: 'logger',
    steps: [
      'Select Log Trade or press N. Check the date, entry and exit times, product, segment and active account.',
      'Choose the symbol and Buy or Sell. For options, check the strike, expiry where applicable, call or put, and lot size. Confirm Total Quantity.',
      'Scroll down to enter the entry and exit prices from your broker. Check the charges. Use Full Form for extra details.',
      'Choose Save & Close once. Open Logs and check the saved row against your broker statement.',
    ],
    tip: 'For example, if the contract has 65 units per lot, enter 2 lots for 130 units. Always check the lot size for your contract.',
  },
  {
    title: 'Find or correct a trade', target: 'logs', image: 'logs',
    steps: [
      'Open Logs and select All Trades. Search for a symbol or setup. Clear More Filters if the result is empty.',
      'Match the date, time and broker. Open Edit on that row, correct the fields and select Update Log.',
      'Check the updated row. Use Columns to show any hidden details.',
    ],
    tip: 'Importing a file? Check the account, dates and existing rows for duplicates first. Export a backup before a bulk import.',
  },
  {
    title: 'Review performance', target: 'dashboard', image: 'dashboard',
    steps: [
      'Choose one broker account or a combined view. On Overview, select a period above the equity curve.',
      'Open Performance. Group trades by strategy to compare results and check how many trades each group contains.',
      'Use Customize on Overview to choose which widgets you see.',
    ],
    tip: 'Win rate is the share of winning trades. Expectancy is the average result per trade. Drawdown measures a fall from a previous peak.',
  },
  {
    title: 'Find a trading day', target: 'calendar',
    steps: ['Select a month in Calendar. Switch between Tile View and Row View.', 'Select a date to see its trades. Check the year and account filters if the list is empty.'],
    tip: 'Use Day Book when you want to follow the sequence of entries and see the running balance.',
  },
  {
    title: 'Check your day book', target: 'daybook',
    steps: ['Choose the day or period you want to review.', 'Follow the Timeline Ledger from opening to closing balance. Use Trade Replay for the executions.', 'For a daily note, check the date on Save Note before clicking it.'],
    tip: 'Day Book notes are local to this browser. Keep a separate copy of important notes.',
  },
  {
    title: 'Learn from mistakes', target: 'mistakes', image: 'psychology',
    steps: ['In the trade form, choose an emotion and any mistake tags. Use + to add a missing tag or checklist rule.', 'In Journal & Notes, find the date and write what you planned, what happened and what to change.', 'Review the mistake breakdown at the end of the week. Pick one recurring habit to focus on.'],
    tip: 'Example note — I entered before the retest. Next time I will wait for my checklist before placing the order.',
  },
  {
    title: 'Track money transfers', target: 'ledger', image: 'ledger',
    steps: ['Open Ledger and choose the broker and month. Check the opening balance.', 'For money moved to or from the broker, use Log Pay-In/Out. Check the direction, date and amount before saving.', 'Review Bank Ledger for bank movements and Subscriptions & Expenses for recurring costs.'],
    tip: 'A pay-in adds funds to the broker account. A pay-out takes funds out. Avoid counting starting capital again as a pay-in.',
  },
  {
    title: 'Compare broker charges', target: 'contractNotes',
    steps: ['Choose the account and date matching the contract note from your broker.', 'Compare brokerage, taxes and other charges with the statement. Check the trades for missing or duplicate executions first.'],
    tip: 'Find your broker’s charge settings under Profile Settings → Charges Master.',
  },
  {
    title: 'Organise your setups', target: 'strategies',
    steps: ['Look for your strategy in Setups before creating another one.', 'Use the same setup name when logging similar trades. Compare them under Dashboard → Performance.'],
    tip: 'A specific name like Opening Range Retest makes the setup easier to find later.',
  },
  {
    title: 'Record an investment', target: 'account',
    steps: ['Open Investments and check your holdings for the asset.', 'For a new purchase, enter the asset, purchase date, quantity and price. Review the details before saving.'],
    tip: 'Check that you have not already recorded the same purchase elsewhere in your diary.',
  },
  {
    title: 'Review annual reports', target: 'taxation', image: 'taxation',
    steps: ['Select the financial year and relevant broker accounts.', 'Open Taxation and compare the turnover and profit or loss summaries with broker reports.', 'Use Print / Save as PDF to share the report with your accountant.'],
    tip: 'These figures are estimates. Verify the underlying records before relying on a report.',
  },
  {
    title: 'Backup and security', target: 'settings',
    steps: ['Open Backup & Spreadsheet in Profile Settings. Select Export JSON Snapshot.', 'Confirm that the file was downloaded and keep it private. Avoid restoring a backup just to inspect it.', 'Under Security, choose Enable 2FA and follow the authenticator steps.'],
    tip: 'Export before importing records or changing devices. Never share your verification codes.',
  },
  {
    title: 'Use keyboard shortcuts', target: 'shortcuts',
    steps: ['Click outside any text field. Press N to open Log Trade.', 'Use Ctrl + K or Command + K to find a command. Press ? for the shortcut list.'],
    tip: 'Check for unsaved changes before closing a form with Escape.',
  },
];

export function Help({ onOpen }: { onOpen: (target: GuideDestination) => void }) {
  const [query, setQuery] = useState('');
  const [selected, select] = useState<Guide | undefined>(guides[0]);
  const zoom = useRef<HTMLDialogElement>(null);
  const term = query.trim().toLowerCase();
  const primary = (g: Guide) => (g.title + ' ' + destinations[g.target]).toLowerCase().includes(term);
  const matches = guides.filter(g => primary(g) || [...g.steps, g.tip].join(' ').toLowerCase().includes(term))
    .sort((a, b) => Number(primary(b)) - Number(primary(a)));
  const guide = selected && matches.includes(selected) ? selected : matches[0];
  const index = guides.indexOf(guide);
  const next = matches[matches.indexOf(guide) + 1];
  const choose = (g: Guide) => {
    select(g);
    document.getElementById('guide-reader')?.scrollIntoView({block:'start'});
  };
  return (
    <section className="guides">
      <header>
        <h1><BookOpen size={22}/> Help &amp; Guides</h1>
        <label><Search size={16}/><input type="search" value={query} onChange={e => { setQuery(e.target.value); select(e.target.value ? undefined : guides[0]); }}
          aria-label="Search guides" placeholder="Search guides, e.g. backup" /></label>
      </header>
      {!guide ? <div className="glass-card guide-empty" role="status">No matching guides. <button className="btn btn-secondary" onClick={() => setQuery('')}>Clear search</button></div> :
        <div className="guide-layout">
          <select aria-label="Choose a guide" value={guide.title} onChange={e => choose(matches[e.target.selectedIndex])}>
            {matches.map(g => <option key={g.title}>{g.title}</option>)}
          </select>
          <nav className="glass-card" aria-label="Guide topics">
            {matches.map(g => <button key={g.title} aria-current={g === guide ? 'step' : undefined} onClick={() => choose(g)}>
              <span>{String(guides.indexOf(g)+1).padStart(2,'0')}</span>{g.title}
            </button>)}
          </nav>
          <article className="glass-card" id="guide-reader">
            <div className="guide-body">
              <div>
                <small>{index < 3 ? 'GETTING STARTED' : 'GUIDE'} · {index+1} / {guides.length}</small>
                <h2>{guide.title}</h2>
                <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
                <aside>{guide.tip}</aside>
              </div>
              {guide.image && <button className="guide-image" onClick={() => zoom.current?.showModal()}>
                <img src={'/screenshots/'+guide.image+'.png'} alt={destinations[guide.target]+' example'} />
                <span><Maximize2 size={14}/> Enlarge sample screen</span>
              </button>}
            </div>
            <footer>
              <button className="btn btn-primary" onClick={() => onOpen(guide.target)}>Open {destinations[guide.target]}</button>
              {next && <button className="btn btn-secondary" onClick={() => choose(next)}>Next · {next.title} <ArrowRight size={15}/></button>}
            </footer>
          </article>
        </div>}
      <dialog ref={zoom} aria-label="Sample screen" onClick={e => {if(e.target === zoom.current) zoom.current.close()}}>
        <form method="dialog"><button className="btn btn-secondary" aria-label="Close sample"><X size={18}/></button></form>
        {guide?.image && <img src={'/screenshots/'+guide.image+'.png'} className={guide.image === "logger" ? "portrait" : ""} alt={destinations[guide.target]+' sample screen'} />}
      </dialog>
    </section>
  );
}
