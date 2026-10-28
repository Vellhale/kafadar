import { Chip } from '@/components/ui';

import { MEMBERSHIPS } from '../catalog';
import { useActiveMembership } from '../queries';

/** Profilde adın altında (simüle) üyelik rozeti; üyelik yoksa hiçbir şey */
export function MembershipBadge() {
  const membership = useActiveMembership();
  if (!membership) return null;
  return <Chip label={MEMBERSHIPS[membership.tier].badge} icon="diamond" tone="solid" />;
}
