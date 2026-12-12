export function resolveProfilePhoto(uploaded: string | null | undefined, user?: { imageUrl?: string | null } | null): string | null {
  return uploaded || user?.imageUrl || null;
}
