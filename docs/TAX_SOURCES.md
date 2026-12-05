# Indian Income Tax & ICAI Audit Sources

Verified official references used by `src/data/taxRules.ts` and `src/utils/taxationSummary.ts`:

1. **Section 115BAC New Tax Regime Slabs & Section 87A Rebate (FY 2023-24, FY 2024-25, FY 2025-26, FY 2026-27)**
   - Income Tax Department of India (Tax Slabs / Sec 115BAC): https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1
   - Income Tax India Act & Rules: https://incometaxindia.gov.in/pages/acts/income-tax-act.aspx
   - Verified rules:
     - FY 2023-24: 0-3L (0%), 3-6L (5%), 6-9L (10%), 9-12L (15%), 12-15L (20%), >15L (30%); Sec 87A limit ₹7,00,000 (max ₹25,000).
     - FY 2024-25: 0-3L (0%), 3-7L (5%), 7-10L (10%), 10-12L (15%), 12-15L (20%), >15L (30%); Sec 87A limit ₹7,00,000 (max ₹25,000).
     - FY 2025-26 & FY 2026-27: 0-4L (0%), 4-8L (5%), 8-12L (10%), 12-16L (15%), 16-20L (20%), 20-24L (25%), >24L (30%); Sec 87A limit ₹12,00,000 (max ₹60,000).
     - Health & Education Cess: 4%; New Regime Surcharge: 10% (>₹50L), 15% (>₹1Cr), 25% (>₹2Cr), with Sec 111A/112A capital gains surcharge capped at 15%.

2. **Section 111A (STCG) & Section 112A (LTCG) Rates and Finance (No. 2) Act, 2024 Date Split**
   - Income Tax India (Capital Gains / Budget 2024): https://incometaxindia.gov.in/
   - Press Information Bureau (Finance Act 2024 Capital Gains): https://pib.gov.in/
   - Verified rules:
     - FY 2023-24: STCG 111A = 15%, LTCG 112A = 10%, LTCG exemption = ₹1,00,000.
     - FY 2024-25: Effective **23 July 2024 (`2024-07-23`)**:
       - Transfers before 23 July 2024: STCG 111A = 15%, LTCG 112A = 10%.
       - Transfers on/after 23 July 2024: STCG 111A = 20%, LTCG 112A = 12.5%.
       - LTCG 112A exemption = ₹1,25,000 for FY 2024-25.
     - FY 2025-26 & FY 2026-27: STCG 111A = 20%, LTCG 112A = 12.5%, LTCG exemption = ₹1,25,000.

3. **Section 44AB Tax Audit & ICAI Guidance Note on Derivatives Turnover**
   - ICAI Guidance Note on Tax Audit under Section 44AB: https://www.icai.org/
   - Verified notes:
     - Sum of absolute favourable and unfavourable differences (profits and losses) forms derivative turnover.
     - Option sale premium: ICAI revised Guidance Note avoids double-counting premium when already factored into net settlement differences; whether gross trade difference vs `netPnL` or separate option sale premium applies is marked **"Method needs CA review"** in the app.
     - Section 44AB thresholds: ₹1 Crore general, ₹10 Crore where cash receipts/payments are <= 5% of total; presumptive taxation u/s 44AD may also apply depending on eligibility.
