import { useState } from 'react';
import shark from '../../assets/brokers/shark-exchange.png';
import delta from '../../assets/brokers/delta-exchange.png';
import coindcx from '../../assets/brokers/coindcx.png';

type Venue = { venueName: string; logoDataUrl?: string };

const logos = new Map([
  ['shark', shark], ['sharkexchange', shark], ['sharkexchangeindia', shark],
  ['delta', delta], ['deltaexchange', delta], ['deltaexchangeindia', delta],
  ['coindcx', coindcx], ['coindcxindia', coindcx],
]);

export function VenueLogo({ venue, size = 22 }: { venue?: Venue; size?: number }) {
  const [failed, setFailed] = useState<string>();
  if (!venue) return null;
  const name = venue.venueName.trim();
  const builtin = logos.get(name.toLowerCase().replace(/[\s._-]/g, ''));
  const custom = venue.logoDataUrl;
  const src = custom && custom !== failed && /^data:image\/(png|webp|jpeg);base64,/i.test(custom) ? custom : builtin;
  const style = { width:size, height:size, borderRadius:size / 4, flexShrink:0, verticalAlign:'middle' };
  if (src && src !== failed) return <img src={src} alt="" title={name} width={size} height={size}
    style={{...style, objectFit:'contain'}} onError={() => setFailed(src)} />;
  const words = name.split(/\s+/);
  const initials = words.length > 1 ? words[0][0] + words[1][0] : name.slice(0,2);
  return <span title={name} aria-hidden="true" style={{...style, display:'inline-grid', placeItems:'center',
    background:'var(--accent-subtle)', color:'var(--accent)', fontSize:size * 0.4, fontWeight:700}}>
    {initials.toUpperCase() || '?'}
  </span>;
}
