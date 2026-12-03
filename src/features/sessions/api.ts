import type { Title } from '@/features/taste/api';
import { parseTimestamp } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { SESSION_DURATIONS } from './constants';
import { sessionEnd } from './format';

/** Kulübün oturumdan önce izleyip konuşacağı film */
export type SessionFilm = Pick<Title, 'id' | 'title' | 'original_title' | 'release_year' | 'poster_url' | 'kind'>;

export type ClubSession = {
  id: string;
  clubId: string;
  /** Başlangıç (ms) */
  startsAt: number;
  durationMinutes: number;
  topic: string | null;
  film: SessionFilm | null;
  createdBy: string | null;
};

const LONGEST_SESSION_MS = Math.max(...SESSION_DURATIONS) * 60 * 1000;

/** Kulübün yaklaşan ya da süren oturumu; kulübün aynı anda en fazla bir tane olur (schedule_session). */
export async function fetchUpcomingSession(clubId: string): Promise<ClubSession | null> {
  const now = Date.now();
  const { data, error } = await supabase
    .from('club_sessions')
    .select('id, club_id, starts_at, duration_minutes, topic, created_by, film:titles(id, title, original_title, release_year, poster_url, kind)')
    .eq('club_id', clubId)
    .in('status', ['scheduled', 'live'])
    // Daha erken başlamış olanlar en uzun oturum süresi içinde çoktan bitmiştir
    .gte('starts_at', new Date(now - LONGEST_SESSION_MS).toISOString())
    .order('starts_at', { ascending: true })
    .limit(3);
  if (error) throw error;

  const sessions = data.map(
    (row): ClubSession => ({
      id: row.id,
      clubId: row.club_id,
      startsAt: parseTimestamp(row.starts_at),
      durationMinutes: row.duration_minutes,
      topic: row.topic,
      film: row.film,
      createdBy: row.created_by,
    }),
  );
  return sessions.find((session) => sessionEnd(session.startsAt, session.durationMinutes) > now) ?? null;
}

export type MyNextSession = ClubSession & { clubName: string };

/** Üyesi olunan kulüplerdeki en yakın (yaklaşan ya da süren) oturum; Keşfet'in başındaki kart için. */
export async function fetchMyNextSession(clubIds: string[]): Promise<MyNextSession | null> {
  if (clubIds.length === 0) return null;
  const now = Date.now();
  const { data, error } = await supabase
    .from('club_sessions')
    .select(
      'id, club_id, starts_at, duration_minutes, topic, created_by, club:clubs(name), film:titles(id, title, original_title, release_year, poster_url, kind)',
    )
    .in('club_id', clubIds)
    .in('status', ['scheduled', 'live'])
    .gte('starts_at', new Date(now - LONGEST_SESSION_MS).toISOString())
    .order('starts_at', { ascending: true })
    .limit(clubIds.length * 3);
  if (error) throw error;

  const next = data.find((row) => sessionEnd(parseTimestamp(row.starts_at), row.duration_minutes) > now);
  if (!next) return null;
  return {
    id: next.id,
    clubId: next.club_id,
    startsAt: parseTimestamp(next.starts_at),
    durationMinutes: next.duration_minutes,
    topic: next.topic,
    film: next.film,
    createdBy: next.created_by,
    clubName: next.club?.name ?? 'Kulüp',
  };
}

export type ScheduleSessionInput = {
  clubId: string;
  startsAt: number;
  durationMinutes: number;
  topic: string | null;
  titleId: number | null;
};

/** Oturumu planlar; kuralları (aktif kulüp, zaman aralığı, tek yaklaşan oturum) sunucu uygular. */
export async function scheduleSession({
  clubId,
  startsAt,
  durationMinutes,
  topic,
  titleId,
}: ScheduleSessionInput): Promise<string> {
  const { data, error } = await supabase.rpc('schedule_session', {
    p_club_id: clubId,
    p_starts_at: new Date(startsAt).toISOString(),
    p_duration_minutes: durationMinutes,
    p_topic: topic ?? undefined,
    p_title_id: titleId ?? undefined,
  });
  if (error) throw error;
  return data;
}

/** Oturumun filmini izlemiş (puanlamış ya da "izlendi" kaydı olan) aktif üyeler; puanlar dönmez. */
export async function fetchSessionWatchers(sessionId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('get_session_watchers', { p_session_id: sessionId });
  if (error) throw error;
  return data.map((row) => row.user_id);
}

export async function cancelSession(sessionId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_session', { p_session_id: sessionId });
  if (error) throw error;
}

export type VoiceAccess = {
  /** LiveKit sunucusu; Vault'tan gelir, kendi sunucumuza geçince uygulama değişmeden güncellenir */
  serverUrl: string;
  /** Yalnızca bu oturumun odasına giren, yalnızca mikrofon yayınlayabilen erişim kodu */
  token: string;
  roomName: string;
  /** Oturumun bitişi (ms) */
  endsAt: number;
};

/** Oturum penceresi açıkken (başlamadan 10 dk önce → bitiş) sesli odaya erişim; kod sunucuda imzalanır. */
export async function fetchVoiceAccess(sessionId: string): Promise<VoiceAccess> {
  const { data, error } = await supabase.rpc('join_session', { p_session_id: sessionId });
  if (error) throw error;
  const [row] = data;
  if (!row) throw new Error('SESSION_NOT_FOUND');
  return { serverUrl: row.server_url, token: row.token, roomName: row.room_name, endsAt: parseTimestamp(row.ends_at) };
}
