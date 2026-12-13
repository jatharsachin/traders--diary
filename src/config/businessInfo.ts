export interface BusinessInfoConfig {
  productName: string;
  websiteUrl: string;
  legalEntityName: string;
  registeredAddress: string;
  gstin: string;
  supportEmail: string;
  supportHours: string;
  jurisdictionCity: string;
  needsOwnerConfirmation: string[];
}

/**
 * Centralized business & legal configuration.
 * Owner must confirm placeholder fields before commercial launch.
 */
export const BUSINESS_INFO: BusinessInfoConfig = {
  productName: 'TradeDiary Pro',
  websiteUrl: 'https://tradersdiary-pro.vercel.app',
  legalEntityName: '[Owner / Legal Entity Name — Confirm Before Launch]',
  registeredAddress: '[Registered Business Address — Confirm Before Launch]',
  gstin: '[GSTIN (if applicable) — Confirm Before Launch]',
  supportEmail: '[Official Support Email — Confirm Before Launch]',
  supportHours: 'Monday to Friday, 10:00 AM – 6:00 PM IST (via in-app & web inquiry form)',
  jurisdictionCity: '[Jurisdiction City, India — Confirm Before Launch]',
  needsOwnerConfirmation: [
    'Legal entity / proprietor name',
    'Registered business address',
    'Official support email address',
    'GST registration status / GSTIN (if applicable)',
    'Governing jurisdiction city in India',
    'Final refund window & duplicate-payment turnaround SLA',
  ],
};

export const NON_ADVISORY_DISCLAIMER =
  'TradeDiary Pro is strictly a personal trading journal, record-keeping, and analytics software application. It does NOT provide investment advice, buy or sell recommendations, trading signals, tips, guaranteed returns, portfolio management services (PMS), or automated trade execution. TradeDiary Pro is not registered with or certified by SEBI. All market decisions and tax filings remain the sole responsibility of the user.';
