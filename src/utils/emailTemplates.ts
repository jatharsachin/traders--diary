import { BUSINESS_INFO } from '../config/businessInfo';

export type EmailTemplateKind =
  | 'welcome'
  | 'email_verification'
  | 'trial_activation'
  | 'trial_expiry_reminder'
  | 'subscription_activation'
  | 'payment_confirmation'
  | 'payment_failure'
  | 'renewal_reminder'
  | 'refund_confirmation'
  | 'password_reset'
  | 'support_inquiry_ack';

export interface RenderedEmailTemplate {
  subject: string;
  previewText: string;
  textBody: string;
  htmlBody: string;
}

export interface EmailTemplatePayload {
  userName?: string;
  userEmail?: string;
  trialDays?: number;
  daysRemaining?: number;
  planName?: string;
  amountInr?: number;
  expiryDate?: string;
  paymentId?: string;
  actionUrl?: string;
  inquiryTopic?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapHtml(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#0b0d12;color:#e5e7eb;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#111622;border:1px solid #242b3d;border-radius:12px;padding:24px;">
    <div style="font-size:16px;font-weight:700;color:#ffffff;margin-bottom:14px;">${escapeHtml(BUSINESS_INFO.productName)}</div>
    <h1 style="font-size:18px;margin:0 0 12px;color:#ffffff;">${escapeHtml(title)}</h1>
    <div style="font-size:14px;line-height:1.6;color:#cbd5e1;">${bodyHtml}</div>
    <hr style="border:none;border-top:1px solid #242b3d;margin:20px 0;" />
    <div style="font-size:12px;color:#94a3b8;">
      ${escapeHtml(BUSINESS_INFO.productName)} • ${escapeHtml(BUSINESS_INFO.websiteUrl)}<br/>
      Personal trading journal &amp; analytics software (non-advisory). Support: ${escapeHtml(BUSINESS_INFO.supportEmail)}
    </div>
  </div>
</body>
</html>`;
}

export function renderEmailTemplate(
  kind: EmailTemplateKind,
  payload: EmailTemplatePayload = {}
): RenderedEmailTemplate {
  const name = escapeHtml(payload.userName || 'Trader');
  const plan = escapeHtml(payload.planName || 'Pro');
  const expiry = escapeHtml(payload.expiryDate || 'N/A');
  const url = payload.actionUrl || BUSINESS_INFO.websiteUrl;
  const days = payload.daysRemaining ?? 0;
  const trialDays = payload.trialDays ?? 30;
  const amount = payload.amountInr ? `₹${payload.amountInr.toLocaleString('en-IN')}` : '₹0';

  switch (kind) {
    case 'welcome':
      return {
        subject: `Welcome to ${BUSINESS_INFO.productName}`,
        previewText: `Your ${trialDays}-day Free Trial workspace is ready.`,
        textBody: `Hi ${payload.userName || 'Trader'},\n\nWelcome to ${BUSINESS_INFO.productName}. Your ${trialDays}-day Free Trial is active with no card or auto-debit.\nOpen workspace: ${url}`,
        htmlBody: wrapHtml('Welcome to TradeDiary Pro', `<p>Hi ${name},</p><p>Your trading journal workspace is ready with a <strong>${trialDays}-day Free Trial</strong> (no card required, no auto-debit).</p><p><a href="${escapeHtml(url)}" style="color:#10b981;">Open TradeDiary Pro</a></p>`),
      };
    case 'email_verification':
      return {
        subject: `Verify your email for ${BUSINESS_INFO.productName}`,
        previewText: 'Confirm your email address to activate your workspace.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nPlease verify your email address to complete registration: ${url}`,
        htmlBody: wrapHtml('Verify Your Email', `<p>Hi ${name},</p><p>Confirm your email address to secure your TradeDiary Pro account and start your ${trialDays}-day Free Trial.</p><p><a href="${escapeHtml(url)}" style="color:#10b981;">Verify Email</a></p>`),
      };
    case 'trial_activation':
      return {
        subject: `Your ${trialDays}-day Free Trial is active`,
        previewText: 'Full access unlocked with no automatic charges.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nYour ${trialDays}-day Free Trial is active until ${payload.expiryDate || 'expiry'}. No card is on file.`,
        htmlBody: wrapHtml('Free Trial Activated', `<p>Hi ${name},</p><p>Your <strong>${trialDays}-day Free Trial</strong> is now active until <strong>${expiry}</strong>. No credit card or automatic debit applies.</p>`),
      };
    case 'trial_expiry_reminder':
      return {
        subject: days === 0 ? 'Your TradeDiary Pro Free Trial ends today' : `Your Free Trial ends in ${days} day${days === 1 ? '' : 's'}`,
        previewText: 'Your historical trading records always remain safe.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nYour Free Trial ends in ${days} day(s). After expiry, your account switches to Read-Only Mode and your data remains safe and exportable.`,
        htmlBody: wrapHtml('Free Trial Reminder', `<p>Hi ${name},</p><p>Your Free Trial has <strong>${days} day${days === 1 ? '' : 's'}</strong> remaining. After expiry, your account switches to Read-Only Mode — your historical trades are never deleted.</p>`),
      };
    case 'subscription_activation':
      return {
        subject: `${plan} Subscription Activated`,
        previewText: `Active until ${payload.expiryDate || 'next renewal'}.`,
        textBody: `Hi ${payload.userName || 'Trader'},\n\nYour ${payload.planName || 'Pro'} subscription is active until ${payload.expiryDate || 'N/A'}.`,
        htmlBody: wrapHtml('Subscription Activated', `<p>Hi ${name},</p><p>Your <strong>${plan}</strong> subscription is active until <strong>${expiry}</strong>. Renewal is manual — no automatic debit.</p>`),
      };
    case 'payment_confirmation':
      return {
        subject: `Payment Receipt — ${amount} (${BUSINESS_INFO.productName})`,
        previewText: `Payment ID ${payload.paymentId || ''}`,
        textBody: `Hi ${payload.userName || 'Trader'},\n\nWe received ${amount} for ${payload.planName || 'Pro'} (Payment ID: ${payload.paymentId || 'N/A'}). Valid until ${payload.expiryDate || 'N/A'}.`,
        htmlBody: wrapHtml('Payment Confirmation', `<p>Hi ${name},</p><p>Amount received: <strong>${escapeHtml(amount)}</strong><br/>Plan: <strong>${plan}</strong><br/>Payment ID: <code>${escapeHtml(payload.paymentId || 'N/A')}</code><br/>Valid until: <strong>${expiry}</strong></p>`),
      };
    case 'payment_failure':
      return {
        subject: `Payment could not be completed — ${BUSINESS_INFO.productName}`,
        previewText: 'No subscription changes were made.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nYour payment attempt of ${amount} could not be verified. If an amount was debited, it will be reconciled or refunded per bank/Razorpay timelines.`,
        htmlBody: wrapHtml('Payment Not Completed', `<p>Hi ${name},</p><p>Your payment attempt of <strong>${escapeHtml(amount)}</strong> did not complete. Your existing records remain untouched.</p>`),
      };
    case 'renewal_reminder':
      return {
        subject: days === 0 ? `Your ${plan} plan expires today` : `Renewal reminder: ${days} day${days === 1 ? '' : 's'} left`,
        previewText: 'Manual renewal preserves remaining validity.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nYour ${payload.planName || 'Pro'} subscription expires in ${days} day(s) on ${payload.expiryDate || 'N/A'}. Renew manually anytime.`,
        htmlBody: wrapHtml('Manual Renewal Reminder', `<p>Hi ${name},</p><p>Your <strong>${plan}</strong> plan expires in <strong>${days} day${days === 1 ? '' : 's'}</strong> (${expiry}). Renew manually whenever you are ready.</p>`),
      };
    case 'refund_confirmation':
      return {
        subject: `Refund Processed — ${amount} (${BUSINESS_INFO.productName})`,
        previewText: `Reference ${payload.paymentId || ''}`,
        textBody: `Hi ${payload.userName || 'Trader'},\n\nA refund of ${amount} for Payment ID ${payload.paymentId || 'N/A'} has been processed.`,
        htmlBody: wrapHtml('Refund Confirmation', `<p>Hi ${name},</p><p>Your refund of <strong>${escapeHtml(amount)}</strong> (Payment ID: <code>${escapeHtml(payload.paymentId || 'N/A')}</code>) has been processed.</p>`),
      };
    case 'password_reset':
      return {
        subject: `Reset your ${BUSINESS_INFO.productName} password`,
        previewText: 'Use this link to set a new password.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nReset your password here: ${url}`,
        htmlBody: wrapHtml('Password Reset', `<p>Hi ${name},</p><p>Click below to reset your password:</p><p><a href="${escapeHtml(url)}" style="color:#10b981;">Reset Password</a></p>`),
      };
    case 'support_inquiry_ack':
      return {
        subject: `We received your inquiry — ${BUSINESS_INFO.productName}`,
        previewText: 'Our support team will respond during business hours.',
        textBody: `Hi ${payload.userName || 'Trader'},\n\nThank you for contacting ${BUSINESS_INFO.productName}. We received your message (${payload.inquiryTopic || 'Support'}) and will reply during ${BUSINESS_INFO.supportHours}.`,
        htmlBody: wrapHtml('Support Inquiry Received', `<p>Hi ${name},</p><p>We received your inquiry regarding <strong>${escapeHtml(payload.inquiryTopic || 'General Support')}</strong>. Support hours: ${escapeHtml(BUSINESS_INFO.supportHours)}.</p>`),
      };
  }
}
