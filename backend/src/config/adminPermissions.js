export const STAFF_ROLES = ['superAdmin', 'admin', 'productManager', 'orderManager'];

const PERMISSIONS = {
  superAdmin: ['*'],
  // Existing full-access Admin accounts retain their authority as the legacy Super Admin role.
  admin: ['*'],
  productManager: ['dashboard:read', 'catalog:manage', 'content:manage'],
  orderManager: ['dashboard:read', 'orders:manage', 'customers:read', 'enquiries:manage'],
};

export const hasAdminPermission = (user, permission) =>
  STAFF_ROLES.includes(user?.role) && (PERMISSIONS[user.role]?.includes('*') || PERMISSIONS[user.role]?.includes(permission));

export const getAdminPermissions = (role) => PERMISSIONS[role] || [];
