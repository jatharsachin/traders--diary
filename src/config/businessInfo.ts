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
  legalEntityName: 'TradeDiary Pro (Independent Developer)',
  registeredAddress: 'India (Online SaaS)',
  gstin: 'Not Applicable',
  supportEmail: 'In-app & Web Contact Inquiry Form',
  supportHours: 'Monday to Friday, 10:00 AM – 6:00 PM IST (via Contact Inquiry Form)',
  jurisdictionCity: 'India',
  needsOwnerConfirmation: [
    'Optional dedicated support email address when applying for Razorpay merchant KYC',
  ],
};

export const NON_ADVISORY_DISCLAIMER =
  'TradeDiary Pro is strictly a personal trading journal, record-keeping, and analytics software application. It does NOT provide investment advice, buy or sell recommendations, trading signals, tips, guaranteed returns, portfolio management services (PMS), or automated trade execution. TradeDiary Pro is not registered with or certified by SEBI. All market decisions and tax filings remain the sole responsibility of the user.';
