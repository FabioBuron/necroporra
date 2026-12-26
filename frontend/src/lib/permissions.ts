import type { AuthUser, EditionDetail, Participant } from '../types';
import { normalizeText } from './format';

export function isAuthenticated(user: AuthUser | null | undefined): user is AuthUser {
  return Boolean(user && user.isActive);
}

export function isAdmin(user: AuthUser | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'admin');
}

export function isParticipantRole(user: AuthUser | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'participant');
}

export function matchesParticipantName(
  userParticipantName: string | null | undefined,
  targetName: string | null | undefined,
): boolean {
  const left = normalizeText(userParticipantName ?? '');
  const right = normalizeText(targetName ?? '');
  if (!left || !right) return false;
  return left === right;
}

export function isOwnParticipant(
  user: AuthUser | null | undefined,
  participant: Pick<Participant, 'name'> | null | undefined,
): boolean {
  if (!user || !user.isActive || !participant) return false;
  return matchesParticipantName(user.participantName, participant.name);
}

export function canManageEditions(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageUsers(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageBackupOrReset(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canApplyDraftOrder(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canRunDraft(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canAddAnyParticipant(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canDeleteParticipant(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canScorePick(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canEditParticipant(
  user: AuthUser | null | undefined,
  participant: Pick<Participant, 'name'> | null | undefined,
  edition: Pick<EditionDetail, 'status'> | null | undefined,
): boolean {
  if (!user || !user.isActive || !participant || !edition) return false;
  if (user.role === 'admin') return true;
  if (edition.status !== 'active' && edition.status !== 'draft') return false;
  return isOwnParticipant(user, participant);
}

export function canEditPickDetails(
  user: AuthUser | null | undefined,
  participant: Pick<Participant, 'name'> | null | undefined,
  edition: Pick<EditionDetail, 'status'> | null | undefined,
): boolean {
  return canEditParticipant(user, participant, edition);
}

export function canEditCandidates(
  user: AuthUser | null | undefined,
  participant: Pick<Participant, 'name'> | null | undefined,
  edition: Pick<EditionDetail, 'status'> | null | undefined,
): boolean {
  if (!user || !user.isActive || !participant || !edition) return false;
  if (user.role === 'admin') {
    return edition.status === 'draft' || edition.status === 'active';
  }
  if (edition.status !== 'draft') return false;
  return isOwnParticipant(user, participant);
}

export function canSelfEnroll(
  user: AuthUser | null | undefined,
  edition: Pick<EditionDetail, 'status' | 'participants'> | null | undefined,
): boolean {
  if (!user || !user.isActive || user.role !== 'participant' || !edition) {
    return false;
  }
  if (edition.status !== 'active' && edition.status !== 'draft') return false;
  const linkedName = user.participantName?.trim();
  if (!linkedName) return false;
  return !edition.participants.some((p) =>
    matchesParticipantName(linkedName, p.name),
  );
}
