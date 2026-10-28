import { MAX_CLUB_MEMBERS, MIN_ACTIVE_MEMBERS } from './constants';

/** "Dolu", "Aktif" ya da aktifleşmek için eksik kişi sayısı */
export function clubStatusLabel(memberCount: number): string {
  if (memberCount >= MAX_CLUB_MEMBERS) return 'Dolu';
  if (memberCount >= MIN_ACTIVE_MEMBERS) return 'Aktif';
  return `${MIN_ACTIVE_MEMBERS - memberCount} kişi daha`;
}
