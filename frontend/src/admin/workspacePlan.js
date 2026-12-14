const SECTIONS = {
  overview: {
    id: 'overview',
    labelKey: 'workspace.sections.overview.label',
    descriptionKey: 'workspace.sections.overview.description',
    icon: '▦',
    roles: ['admin', 'owner'],
  },
  products: {
    id: 'products',
    labelKey: 'workspace.sections.products.label',
    descriptionKey: 'workspace.sections.products.description',
    icon: '▣',
    roles: ['admin', 'owner'],
  },
  categories: {
    id: 'categories',
    labelKey: 'workspace.sections.categories.label',
    descriptionKey: 'workspace.sections.categories.description',
    icon: '▤',
    roles: ['admin', 'owner'],
  },
  orders: {
    id: 'orders',
    labelKey: 'workspace.sections.orders.label',
    descriptionKey: 'workspace.sections.orders.description',
    icon: '◫',
    roles: ['admin', 'owner'],
  },
  accounts: {
    id: 'accounts',
    labelKey: 'workspace.sections.accounts.label',
    descriptionKey: 'workspace.sections.accounts.description',
    icon: '◎',
    roles: ['owner'],
  },
  discounts: {
    id: 'discounts',
    labelKey: 'workspace.sections.discounts.label',
    descriptionKey: 'workspace.sections.discounts.description',
    icon: '%',
    roles: ['admin', 'owner'],
  },
  vouchers: {
    id: 'vouchers',
    labelKey: 'workspace.sections.vouchers.label',
    descriptionKey: 'workspace.sections.vouchers.description',
    icon: '🎟',
    roles: ['admin', 'owner'],
  },
  wallet: {
    id: 'wallet',
    labelKey: 'workspace.sections.wallet.label',
    descriptionKey: 'workspace.sections.wallet.description',
    icon: '▣',
    roles: ['admin', 'owner'],
  },
  credits: {
    id: 'credits',
    labelKey: 'workspace.sections.credits.label',
    descriptionKey: 'workspace.sections.credits.description',
    icon: '◆',
    roles: ['admin', 'owner'],
  },
  membership: {
    id: 'membership',
    labelKey: 'workspace.sections.membership.label',
    descriptionKey: 'workspace.sections.membership.description',
    icon: '♛',
    roles: ['admin', 'owner'],
  },
};

const ROLE_PLANS = {
  admin: {
    role: 'admin',
    eyebrowKey: 'workspace.plans.admin.eyebrow',
    titleKey: 'workspace.plans.admin.title',
    subtitleKey: 'workspace.plans.admin.subtitle',
    defaultSection: 'overview',
    summaryKey: 'workspace.plans.admin.summary',
  },
  owner: {
    role: 'owner',
    eyebrowKey: 'workspace.plans.owner.eyebrow',
    titleKey: 'workspace.plans.owner.title',
    subtitleKey: 'workspace.plans.owner.subtitle',
    defaultSection: 'overview',
    summaryKey: 'workspace.plans.owner.summary',
  },
};

export function buildWorkspacePlan(role, t = key => key) {
  const rolePlan = ROLE_PLANS[role];
  if (!rolePlan) return null;

  const sections = Object.values(SECTIONS)
    .filter(section => section.roles.includes(role))
    .map(section => ({
      id: section.id,
      icon: section.icon,
      roles: section.roles,
      label: t(section.labelKey),
      description: t(section.descriptionKey),
    }));

  const ids = new Set(sections.map(section => section.id));

  return {
    role: rolePlan.role,
    eyebrow: t(rolePlan.eyebrowKey),
    title: t(rolePlan.titleKey),
    subtitle: t(rolePlan.subtitleKey),
    summary: t(rolePlan.summaryKey),
    defaultSection: rolePlan.defaultSection,
    sections,
    capabilities: {
      viewDashboard: ids.has('overview'),
      manageProducts: ids.has('products'),
      manageCategories: ids.has('categories'),
      manageOrders: ids.has('orders'),
      manageAccounts: ids.has('accounts'),
      manageDiscounts: ids.has('discounts'),
      manageVouchers: ids.has('vouchers'),
      manageWallet: ids.has('wallet'),
      manageCredits: ids.has('credits'),
      manageMembership: ids.has('membership'),
    },
  };
}

export const WORKSPACE_SECTIONS = SECTIONS;
