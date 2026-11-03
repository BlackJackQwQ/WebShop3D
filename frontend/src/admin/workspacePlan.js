const SECTIONS = {
  overview: {
    id: 'overview',
    label: 'Overview',
    description: 'Plan summary, catalogue health and quick actions.',
    icon: '▦',
    roles: ['admin', 'owner'],
  },
  products: {
    id: 'products',
    label: 'Products',
    description: 'Edit catalogue names, prices, categories and images.',
    icon: '▣',
    roles: ['admin', 'owner'],
  },
  accounts: {
    id: 'accounts',
    label: 'Accounts & Roles',
    description: 'Manage people, roles and account access.',
    icon: '◎',
    roles: ['owner'],
  },
};

const ROLE_PLANS = {
  admin: {
    role: 'admin',
    eyebrow: 'Admin workspace',
    title: 'Admin Dashboard',
    subtitle: 'Manage the catalogue and keep the storefront up to date.',
    defaultSection: 'overview',
    summary: 'The admin plan covers catalogue operations. Account and role management stays with the owner.',
  },
  owner: {
    role: 'owner',
    eyebrow: 'Owner workspace',
    title: 'Owner Dashboard',
    subtitle: 'Manage the catalogue plus the people and roles behind the store.',
    defaultSection: 'overview',
    summary: 'The owner plan includes everything an admin can do, plus account and role management.',
  },
};

export function buildWorkspacePlan(role) {
  const rolePlan = ROLE_PLANS[role];
  if (!rolePlan) return null;

  const sections = Object.values(SECTIONS).filter(section => section.roles.includes(role));
  const ids = new Set(sections.map(section => section.id));

  return {
    ...rolePlan,
    sections,
    capabilities: {
      viewDashboard: ids.has('overview'),
      manageProducts: ids.has('products'),
      manageAccounts: ids.has('accounts'),
    },
  };
}

export const WORKSPACE_SECTIONS = SECTIONS;
