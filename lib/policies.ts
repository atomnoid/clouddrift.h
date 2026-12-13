import { site } from './site';
export const policies = {
  terms: { title: 'Terms', description: 'Account, purchase, and access terms for the archive.', text: process.env.ARCHIVE_TERMS },
  privacy: { title: 'Privacy', description: 'How the archive handles accounts, order data, and analytics.', text: process.env.ARCHIVE_PRIVACY },
  refunds: { title: 'Refunds', description: 'Refund eligibility and how to request help with an order.', text: process.env.ARCHIVE_REFUNDS },
  license: { title: 'Source license', description: 'Commercial use, reuse, and redistribution of the archive files.', text: process.env.ARCHIVE_LICENSE },
};
export const policiesReady = process.env.APPROVED_POLICY_VERSION?.trim() && Object.values(policies).every(policy => policy.text?.trim()) && site.support && Boolean(process.env.CREATOR_NAME);
