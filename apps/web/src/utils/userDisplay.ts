export interface UserNameLike {
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  accountFullName?: string | null;
}

/** Keep the editable name separate from the Seeker title used by the interface. */
export function getProfileFullName(profile?: UserNameLike | null, user?: UserNameLike | null): string {
  const candidates = [profile?.displayName, user?.accountFullName, user?.fullName,
    [user?.firstName, user?.lastName].filter(Boolean).join(' ')];
  for (const candidate of candidates) {
    const name = candidate?.trim().replace(/^(?:seeker\s+)+/i, '').trim();
    if (name && !/^seeker$/i.test(name)) return name;
  }
  return '';
}

export function extractUsername(
  profile?: UserNameLike | null,
  user?: UserNameLike | null
): string {
  const rawProfile = profile?.displayName?.trim() || '';
  const rawUser = [user?.firstName, user?.lastName]
    .filter(Boolean)
    .map((s) => String(s).trim())
    .join(' ')
    .trim();

  const raw = rawProfile || rawUser;
  if (!raw) return 'Seeker';

  const stripped = raw.replace(/^seeker(?:\s+|$)/i, '').trim();
  if (stripped) return stripped;

  const fallbackFirst = user?.firstName?.trim();
  if (fallbackFirst && !/^seeker$/i.test(fallbackFirst)) {
    return fallbackFirst;
  }
  return raw;
}

export function formatSeekerProfileName(
  profile?: UserNameLike | null,
  user?: UserNameLike | null
): string {
  const username = extractUsername(profile, user);
  if (/^seeker$/i.test(username)) return 'Seeker';
  const firstNameOnly = username.split(/\s+/)[0] || username;
  const formattedName =
    firstNameOnly.charAt(0).toUpperCase() + firstNameOnly.slice(1).toLowerCase();
  return `Seeker ${formattedName}`;
}

export function formatDigitalTwinName(
  profile?: UserNameLike | null,
  user?: UserNameLike | null
): string {
  const username = extractUsername(profile, user);
  return `${username} 2.0`;
}
