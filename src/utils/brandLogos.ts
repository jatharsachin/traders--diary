import type { CSSProperties } from 'react';
import zerodha from '../assets/brokers/zerodha.png';
import groww from '../assets/brokers/groww.png';
import angelOne from '../assets/brokers/angel-one.png';
import upstox from '../assets/brokers/upstox.png';
import fyers from '../assets/brokers/fyers.png';
import dhan from '../assets/brokers/dhan.png';
import kotakNeo from '../assets/brokers/kotak-neo.png';

export const BROKER_LOGOS: Record<string, string> = {
  Zerodha: zerodha,
  Groww: groww,
  'Angel One': angelOne,
  Upstox: upstox,
  Fyers: fyers,
  Dhan: dhan,
  'Kotak Neo': kotakNeo,
  'Other': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%23475569"/><rect x="26" y="34" width="48" height="36" rx="6" fill="white"/><path d="M40 34 V26 C40 22 60 22 60 26 V34" fill="none" stroke="white" stroke-width="5"/></svg>`
};

// Only the local asset URL is exposed to CSS. Native option values stay unchanged.
export function brokerOption(name?: string) {
  const logo = name && Object.prototype.hasOwnProperty.call(BROKER_LOGOS, name) && BROKER_LOGOS[name];
  if (!logo || name === 'Other') return {};
  return {
    className: 'broker-option',
    style: { '--broker-icon': 'url("' + logo + '")' } as CSSProperties,
  };
}

export const BANK_LOGOS: Record<string, string> = {
  'sbi': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%230072bb"/><circle cx="50" cy="42" r="22" fill="white"/><rect x="44" y="42" width="12" height="44" fill="white"/></svg>`,
  'hdfc': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" rx="10" fill="%23003366"/><rect x="15" y="15" width="70" height="70" fill="white"/><rect x="30" y="30" width="40" height="40" fill="%23e01a22"/><rect x="42" y="15" width="16" height="70" fill="%23003366"/><rect x="15" y="42" width="70" height="16" fill="%23003366"/></svg>`,
  'icici': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%23ff9933"/><circle cx="50" cy="50" r="36" fill="%237b1a19"/><path d="M42 30 L42 70 M42 30 A 20 20 0 0 1 58 50 A 20 20 0 0 1 42 70" fill="none" stroke="%23ff9933" stroke-width="8" stroke-linecap="round"/></svg>`,
  'axis': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" rx="10" fill="%2397144a"/><path d="M50 20 L25 75 L42 75 L50 50 L58 75 L75 75 Z" fill="white"/></svg>`,
  'kotak': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%23e61c24"/><circle cx="30" cy="50" r="15" fill="%23013d7c"/><path d="M 31.5 39 L 28.5 61 H 31 L 34 39 Z" fill="%23e31e24"/><path d="M 30 50 C 27 45, 20 45, 20 50 C 20 55, 27 55, 30 50 C 33 45, 40 45, 40 50 C 40 55, 33 55, 30 50" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/><text x="47" y="56" fill="white" font-size="17" font-family="sans-serif" font-weight="900" letter-spacing="-0.5">kotak</text></svg>`,
  'punjab': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%23800020"/><circle cx="50" cy="50" r="32" fill="%23ffcc00"/><path d="M35 35 L65 35 L65 65 L35 65 Z" fill="none" stroke="%23800020" stroke-width="8"/></svg>`,
  'baroda': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%23ff6600"/><path d="M35 35 C42 25 58 25 65 35 C70 42 70 58 65 65 C58 75 42 75 35 65 Z" fill="white"/><circle cx="50" cy="50" r="10" fill="%23ff6600"/></svg>`,
  'other': `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="%233b82f6"/><path d="M50 20 L80 38 L80 48 L20 48 L20 38 Z" fill="white"/><rect x="26" y="48" width="8" height="24" fill="white"/><rect x="46" y="48" width="8" height="24" fill="white"/><rect x="66" y="48" width="8" height="24" fill="white"/><rect x="15" y="72" width="70" height="8" fill="white"/></svg>`
};

export const getBankLogoSvg = (bankName: string): string => {
  const name = bankName.toLowerCase().trim();
  if (name.includes('sbi') || name.includes('state bank')) return BANK_LOGOS.sbi;
  if (name.includes('hdfc')) return BANK_LOGOS.hdfc;
  if (name.includes('icici')) return BANK_LOGOS.icici;
  if (name.includes('axis')) return BANK_LOGOS.axis;
  if (name.includes('kotak')) return BANK_LOGOS.kotak;
  if (name.includes('punjab') || name.includes('pnb')) return BANK_LOGOS.punjab;
  if (name.includes('baroda') || name.includes('bob')) return BANK_LOGOS.baroda;
  return BANK_LOGOS.other;
};
