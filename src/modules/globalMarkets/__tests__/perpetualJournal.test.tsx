import {venueContracts, VENUE_TEMPLATES} from '../templates';
import {previewRoundTrip} from '../calculations';
import {includeFunding,matchFunding,splitYears,totals,riskMetrics,fetchReportingRate} from '../reporting';
import { VenueLogo } from '../VenueLogo';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { useGlobalMarketsStore } from '../useGlobalMarketsStore';
import { computeWalletBalance } from '../calculations';
import { buildStatement, DEFAULT_CSV_MAP, GENERIC_SAMPLE_CSV, previewCsvImport } from '../csv';
import { FOREX_TEMPLATES, PERP_QUICK_PICK_TEMPLATES, SHARK_EXCHANGE_FEE_SCHEDULE as fee } from '../templates';
import { getGmStateKey, readGmQueue } from '../storage';
import { flushGmSyncQueue } from '../cloudSync';
import { MarketScopeSelector } from '../MarketScopeSelector';
import { GlobalMarketsWorkspace } from '../GlobalMarketsWorkspace';

const fake = vi.hoisted(() => ({from: vi.fn(), auth: { getUser: vi.fn() }}));
vi.mock('../../../utils/supabaseClient', () => ({getSupabaseClient: () => fake, isCloudWriteAllowed: () => true}));
// SSR reads Zustand's initial snapshot by default. Render each synthetic store snapshot instead.
vi.mock('../useGlobalMarketsStore', async original => {
  const mod = await original<typeof import('../useGlobalMarketsStore')>();
  const store = mod.useGlobalMarketsStore;
  return { useGlobalMarketsStore: Object.assign((select = (s: unknown) => s) => select(store.getState()), store) };
});

const get = useGlobalMarketsStore.getState;
const user = 'synthetic-a';
const now = '2027-01-02T12:00:00Z';
const spec = PERP_QUICK_PICK_TEMPLATES[0];
const trade = () => ({
  accountId: get().accounts[0].id, contract: spec, feeSchedule: fee, direction: 'long',
  rawQty: '0.01', entryPrice: '60000', exitPrice: '61000', entryLiquidity: 'maker',
  exitLiquidity: 'taker', signedFunding: '-0.50', leverage: '10', sourceTimezone: 'Asia/Kolkata',
  openedAtUtc: now, closedAtUtc: now,
} as const);

beforeEach(() => {
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: vi.fn((k: string,v: string) => { data.set(k,v); }),
  });
  get().unloadUser();
  get().loadForUser(user);
  expect(get().saveAccount({
    venueId: 'shark_exchange', venueName: 'Shark Exchange', nickname: 'Main', marketType: 'perpetual_futures',
    accountCurrency: 'USDT', timezone: 'Asia/Kolkata', isDefault: true, archived: false,
    activeFeeScheduleId: fee.id, feeHistory: [fee],
  }).ok).toBe(true);
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('does not write storage when switching scopes, filtering or rendering any journal tab', () => {
  expect(get().logSimpleRoundTrip(trade()).ok).toBe(true);
  vi.mocked(localStorage.setItem).mockClear();
  get().setActiveScope('perpetual_futures');
  get().setFilters({account: trade().accountId});
  const selector = renderToStaticMarkup(<MarketScopeSelector value="indian" onChange={vi.fn()} />);
  expect(selector).toContain('Indian Markets');
  expect(selector).toContain('Perpetual Futures');
  expect(selector).not.toMatch(/Forex|All Markets/i);
  for (const tab of ['quick','dashboard','calendar','daybook','logs','mistakes','ledger','account','taxation','contractNotes','strategies']) {
    const html = renderToStaticMarkup(<GlobalMarketsWorkspace scope="perpetual_futures" userId={user}
      activeAppTab={tab} openQuickLogNonce={tab === 'quick' ? 1 : 0}
      onLogs={vi.fn()} onBack={vi.fn()} onQuickLog={vi.fn()} />);
    expect(html).toContain('Perpetual Futures Journal');
    expect(html).not.toMatch(/Currency pairs|Swap Paid|USDJPY|NIFTY|Custom Forex|All Markets Summary/i);
    if (tab === 'quick') {
      expect(html).toMatch(/BTCUSDT.*Gold.*Silver/);
      expect(html).toContain('Perpetual futures account');
      expect(html).toContain('Intraday');
      expect(html).toContain('Positional');
      expect(html).toContain('Save closed trade');
      expect(html).toContain('Trade summary');
      expect(html).toContain('Fees &amp; funding');
    }
    if (tab === 'logs') expect(html).toContain('BTCUSDT');
  }
  get().setActiveScope('indian');
  expect(get().filters.account).toBe('');
  expect(localStorage.setItem).not.toHaveBeenCalled();
});

it('round trips charges and counts linked funding once, without requeueing on reload', () => {
  expect(get().logSimpleRoundTrip(trade()).ok).toBe(true);
  get().unloadUser();
  get().loadForUser(user);
  const {positions, cashEvents} = get();
  expect(positions[0].realizedNet).toBe('9.0988');
  expect(computeWalletBalance(cashEvents, 'USDT', positions).balance).toBe('9.0988');
  expect(readGmQueue(user).map(q => q.entity)).toEqual(['account','position','fill','fill','cash_event']);
  const backup = JSON.parse(get().exportBackupJson());
  backup.data.fills[0].userId = 'other';
  expect(get().restoreFromBackup(JSON.stringify(backup),'merge').ok).toBe(false);
});

it('rejects spot, swaps, mismatched currency and incomplete metal drafts before persistence', () => {
  const saved = localStorage.getItem(getGmStateKey(user));
  for (const contract of [FOREX_TEMPLATES[0], ...PERP_QUICK_PICK_TEMPLATES.slice(1,3),
    {...spec, contractType: 'spot_fx' as const}, {...spec, settlementCurrency: 'INR'}]) {
    expect(get().logSimpleRoundTrip({...trade(),contract}).ok).toBe(false);
  }
  expect(get().logSimpleRoundTrip({...trade(),signedSwap:'-1'}).ok).toBe(false);
  expect(localStorage.getItem(getGmStateKey(user))).toBe(saved);
});

it('imports only matching perpetual fills, handles duplicates and preserves earlier logs on undo', () => {
  get().logSimpleRoundTrip(trade());
  const existing = get().positions[0];
  const account = get().accounts[0];
  const preview = (csv: string) => previewCsvImport(csv, DEFAULT_CSV_MAP, get().fills, [], account.id);
  const batch = preview(GENERIC_SAMPLE_CSV);
  expect(batch.validCount).toBe(3);
  const {positions, fills} = buildStatement(batch.rows, account, fee, [spec], now);
  expect(positions[0].realizedGross).toBe('10');
  expect(positions[0].status).toBe('closed');
  get().recordImportBatch({accountId: account.id, fileName:'fixture.csv',fillCount:2,cashEventCount:0,skippedDuplicates:0},fills,[],positions);
  expect(preview(GENERIC_SAMPLE_CSV).duplicateCount).toBe(2);
  get().undoImportBatch(get().importBatches[0].id);
  expect(get().positions).toEqual([existing]);
  expect(() => buildStatement(batch.rows,account,fee,[FOREX_TEMPLATES[0]],now)).toThrow();
  expect(preview(GENERIC_SAMPLE_CSV.replace('row_type','row_type,market').replaceAll(',fill',',fill,spot')).errorCount).toBeGreaterThan(0);
});

it('rolls back the pending queue on quota failure and preserves unreadable local data', () => {
  const queue = readGmQueue(user);
  const key = getGmStateKey(user);
  const write = vi.mocked(localStorage.setItem).getMockImplementation()!;
  vi.mocked(localStorage.setItem).mockImplementation((k,v) => { if (k === key) throw Error('quota'); write(k,v); });
  expect(get().logSimpleRoundTrip(trade()).ok).toBe(false);
  expect(get().positions).toHaveLength(0);
  expect(readGmQueue(user)).toEqual(queue);
  write(key, '{corrupt');
  get().unloadUser();
  get().loadForUser(user);
  expect(get().loadedForUser).toBeNull();
  expect(localStorage.getItem(key)).toBe('{corrupt');
});

it('refuses a different cloud owner and retains edits made during upload', async () => {
  fake.auth.getUser.mockResolvedValueOnce({data:{user:{id:'other'}}});
  await flushGmSyncQueue(user);
  expect(fake.from).not.toHaveBeenCalled();
  fake.auth.getUser.mockResolvedValueOnce({data:{user:{id:user}}});
  fake.from.mockReturnValue({upsert: async () => ({error:null})});
  const uploading = flushGmSyncQueue(user);
  get().logSimpleRoundTrip(trade());
  await uploading;
  expect(fake.from).toHaveBeenCalledWith('gm_accounts');
  expect(readGmQueue(user).map(q => q.entity)).toEqual(['position','fill','fill','cash_event']);
});

it('handles BTC short contracts, partial exit, funding, zero fee override and full close', () => {
  const common = {sourceTimezone:'Asia/Kolkata', executedAtUtc:now, actualTax:'0', actualFee:'0', liquidity:'taker'} as const;
  const opened = get().openPositionWithFill({...common, accountId:trade().accountId,
    contract:{...spec, quantityMode:'contracts', unitsPerContract:'0.001'}, rawQty:'10', price:'60000', direction:'short'});
  expect(opened.ok).toBe(true);
  const part = {...common, positionId:opened.positionId!, price:'59000',rawQty:'4',signedFunding:'-0.25'} as const;
  expect(get().addFillToPosition({...part,effect:'reduce',rawQty:'10'}).ok).toBe(false);
  expect(get().addFillToPosition({...part,effect:'close'}).ok).toBe(false);
  expect(get().addFillToPosition({...part,effect:'reduce'}).ok).toBe(true);
  expect(get().positions[0]).toMatchObject({remainingUnits:'0.006',realizedNet:'3.75'});
  expect(get().addFillToPosition({...part,effect:'close',rawQty:'6',price:'60500',signedFunding:'0.10'}).ok).toBe(true);
  const {cashEvents, positions} = get();
  expect(positions[0]).toMatchObject({status:'closed',realizedGross:'1',realizedFunding:'-0.15',realizedNet:'0.85'});
  expect(computeWalletBalance(cashEvents,'USDT',positions).balance).toBe('0.85');
});

it('preserves a more recent local snapshot when a stale tab tries to save', () => {
  const key = getGmStateKey(user);
  const stored = JSON.stringify({...JSON.parse(localStorage.getItem(key)!),updatedAt:'2030-01-01T00:00:00Z'});
  localStorage.setItem(key,stored);
  expect(get().logSimpleRoundTrip(trade()).ok).toBe(false);
  expect(localStorage.getItem(key)).toBe(stored);
});

it('uses local exchange icons, prefers uploaded art and ignores external image URLs', () => {
  const logo = (venueName: string, logoDataUrl?: string) =>
    renderToStaticMarkup(<VenueLogo venue={{venueName, logoDataUrl}} />);
  for (const name of ['Shark Exchange','Delta Exchange India','CoinDCX']) {
    expect(logo(name)).toContain('<img');
  }
  expect(logo('Shark Exchange','data:image/png;base64,AAAA')).toContain('data:image/png;base64,AAAA');
  expect(logo('Custom Venue','https://example.org/test.png')).not.toContain('<img');
  expect(logo('Custom Venue')).toContain('CV');
});

it('uses Delta INR settlement for price moves, both fees, risk and margin, without leverage on profit',()=>{
  const [btc,gold,silver]=venueContracts('delta_india','INR','85');
  expect([btc,gold,silver].map(c=>[c.venueSymbol,c.unitsPerContract])).toEqual([
    ['BTCUSD','0.001'],['XAUTUSD','0.001'],['SLVONUSD','0.1']]);
  const input={...trade(),contract:btc,feeSchedule:VENUE_TEMPLATES.find(v=>v.id==='delta_india')!.defaultFeeSchedule,
    rawQty:'10',stopLoss:'59500',signedFunding:'-5'};
  const result=previewRoundTrip(input);
  expect(result).toMatchObject({valid:true,grossPnL:'850',entryFee:'10.2',exitFee:'25.925',feeTax:'6.5025',
    estimatedMargin:'5100',netPnL:'802.3725',plannedRisk:'425'});
  expect(previewRoundTrip({...input,contract:{...btc,settlementRate:''}}).valid).toBe(false);
  expect(previewRoundTrip({...input,rawQty:'0.5'}).valid).toBe(false);
  expect(riskMetrics('60000','59500','61000','850','5100','425')).toEqual({rr:'2',r:'2',roi:'16.67'});
});

it('selects commodity fees and preserves historical snapshots after editing rates',()=>{
  const [btc,gold,silver]=venueContracts('coindcx','USDT','');
  const feeSchedule=VENUE_TEMPLATES.find(v=>v.id==='coindcx')!.defaultFeeSchedule;
  for(const contract of [gold,silver]) {
    expect(previewRoundTrip({...trade(),contract,feeSchedule}).entryFee).toBe('0.06');
  }
  expect(previewRoundTrip({...trade(),contract:btc,feeSchedule}).entryFee).toBe('0.12');
  get().logSimpleRoundTrip(trade());
  const original=JSON.stringify(get().fills);
  get().addFeeScheduleVersion(trade().accountId,{...fee,makerPct:'0.03'});
  expect(JSON.stringify(get().fills)).toBe(original);
  const newFee=get().accounts[0].feeHistory[1];
  expect(get().logSimpleRoundTrip({...trade(),feeSchedule:newFee}).ok).toBe(true);
  expect(get().fills.at(-2)?.feeEstimated).toBe('0.18');
});

it('splits partial exits and actual costs at the IST FY boundary and reconciles standalone funding exactly once',()=>{
  const open='2027-03-31T12:00:00Z', cut='2027-03-31T18:29:59Z', close='2027-03-31T18:30:00Z';
  const common={sourceTimezone:'Asia/Kolkata',actualFee:'1',actualTax:'0',liquidity:'maker'} as const;
  const id=get().openPositionWithFill({...common,accountId:trade().accountId,direction:'long',contract:spec,
    rawQty:'2',price:'100',executedAtUtc:open}).positionId!;
  expect(get().addFillToPosition({...common,positionId:id,price:'110',rawQty:'1',effect:'reduce',executedAtUtc:cut}).ok).toBe(true);
  expect(get().addFillToPosition({...common,positionId:id,price:'120',rawQty:'1',effect:'close',executedAtUtc:close,signedFunding:'2'}).ok).toBe(true);
  const original=JSON.stringify(get().positions);
  const event={accountId:trade().accountId,positionId:id,type:'funding_paid',currency:'USDT',amount:'-3',
    sourceTimezone:'UTC',isActual:true,occurredAtUtc:cut} as const;
  expect(get().addCashEvent(event).ok).toBe(true);
  expect(get().addCashEvent(event).ok).toBe(false);
  const {positions,cashEvents,fills}=get();
  expect(JSON.stringify(positions)).toBe(original);
  expect(matchFunding(positions,'BTCUSDT',cut)).toBe(id);
  expect(matchFunding([...positions,...positions],'BTCUSDT',cut)).toBeUndefined();
  const adjusted=includeFunding(positions,cashEvents);
  const parts=splitYears(adjusted,fills,cashEvents);
  expect(parts.map(p=>p.position.realizedNet)).toEqual(['5','21']);
  expect(parts[0].fy).not.toEqual(parts[1].fy);
  expect(computeWalletBalance(cashEvents,'USDT',adjusted).balance).toBe('26');
  expect(totals(adjusted,cashEvents)[0]).toMatchObject({net:'26',funding:'-1',fees:'3'});
});

it('isolates currencies and rejects wrong-side stop and target',()=>{
  expect(get().logSimpleRoundTrip({...trade(),target:'50000'}).ok).toBe(false);
  expect(get().logSimpleRoundTrip({...trade(),direction:'short',stopLoss:'59999'}).ok).toBe(false);
  get().logSimpleRoundTrip(trade());
  const p=get().positions[0];
  expect(totals([p,{...p,currency:'INR'}],[]).map(r=>r.cur)).toEqual(['USDT','INR']);
});

it('keeps USD and USDT distinct and rejects stale FX feeds',async()=>{
  const today=new Date().toISOString().slice(0,10);
  const request=vi.fn().mockResolvedValueOnce({ok:true,json:async()=>({date:today,usd:{inr:83}})})
    .mockResolvedValueOnce({ok:true,json:async()=>({date:today,usdt:{inr:84}})})
    .mockResolvedValueOnce({ok:true,json:async()=>({date:'2001-01-01',usdt:{inr:84}})});
  vi.stubGlobal('fetch',request);
  const signal=new AbortController().signal;
  expect((await fetchReportingRate('USD',signal)).rate).toBe('83');
  expect((await fetchReportingRate('USDT',signal)).rate).toBe('84');
  await expect(fetchReportingRate('USDT',signal)).rejects.toThrow();
});
