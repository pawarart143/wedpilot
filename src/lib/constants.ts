export const ROLES = ['super_admin', 'business_admin', 'wedding_planner', 'project_manager', 'event_coordinator', 'team_member', 'vendor', 'client'] as const;
export type Role = (typeof ROLES)[number];

export const WEDDING_STATUS = ['inquiry', 'planning', 'in_progress', 'on_hold', 'completed', 'cancelled'] as const;
export const TASK_STATUS = ['not_started', 'in_progress', 'pending_approval', 'completed', 'on_hold', 'cancelled'] as const;
export const TASK_PRIORITY = ['low', 'medium', 'high', 'urgent'] as const;
export const TASK_CATEGORY = ['venue', 'decoration', 'catering', 'photography', 'videography', 'makeup_styling', 'bridal_wear', 'groom_wear', 'invitations', 'guest_management', 'transportation', 'accommodation', 'entertainment', 'lighting_sound', 'rituals_ceremonies', 'logistics', 'finance', 'other'] as const;
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'] as const;

export type WeddingStatus = (typeof WEDDING_STATUS)[number];
export type TaskStatus = (typeof TASK_STATUS)[number];
export type TaskPriority = (typeof TASK_PRIORITY)[number];
export type TaskCategory = (typeof TASK_CATEGORY)[number];

const SPECIAL: Record<string, string> = { makeup_styling: 'Makeup & Styling', lighting_sound: 'Lighting & Sound', rituals_ceremonies: 'Rituals & Ceremonies' };
export function label(v: string | null | undefined) {
  if (!v) return '';
  return SPECIAL[v] ?? v.split('_').map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

export const PERMISSIONS = {
  seeAllWeddings: ['super_admin', 'business_admin', 'wedding_planner'],
  createWeddings: ['super_admin', 'business_admin', 'wedding_planner'],
  finance: ['super_admin', 'business_admin', 'wedding_planner', 'project_manager'],
  manageTeam: ['super_admin', 'business_admin'],
  templates: ['super_admin', 'business_admin', 'wedding_planner', 'project_manager'],
  internal: ['super_admin', 'business_admin', 'wedding_planner', 'project_manager', 'event_coordinator', 'team_member'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;
export function can(role: Role | null | undefined, p: Permission) {
  return !!role && (PERMISSIONS[p] as readonly Role[]).includes(role);
}
