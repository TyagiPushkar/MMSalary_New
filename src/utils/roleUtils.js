const SUPER_ADMIN_TYPES = new Set([
  "super",
  "super_admin",
  "superadmin",
  "super admin",
  "owner",
]);

const PROTECTED_INACTIVE_ROLES = new Set([
  "manager",
  "supervisor",
  "tl",
  "team leader",
  "team lead",
]);

export function isSuperAdminUser(userType) {
  return SUPER_ADMIN_TYPES.has(String(userType ?? "").trim().toLowerCase());
}

export function isProtectedInactiveRole(role) {
  return PROTECTED_INACTIVE_ROLES.has(String(role ?? "").trim().toLowerCase());
}

export function formatInactiveByName(value) {
  if (value == null || value === "") return "—";
  const cleaned = String(value).replace(/\s*\([^)]*@[^)]*\)\s*$/, "").trim();
  return cleaned || "—";
}
