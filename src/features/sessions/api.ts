import { parseTimestamp } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { SESSION_DURATIONS } from './constants';
import { sessionEnd } from './format';

export type ClubSession = {
  id: string;
  clubId: string;
  /** Başlangıç (ms) */
  startsAt: number;
  durationMinutes: number;
  topic: string | null;
  createdBy: string | null;
};

const LONGEST_SESSION_MS = Math.max(...SESSION_DURATIONS) * 60 * 1000;

/** Kulübün yaklaşan ya da süren oturumu; kulübün aynı anda en fazla bir tane olur (schedule_session). */
export async function fetchUpcomingSession(clubId: string): Promise<ClubSession | null> {
  const now = Date.now();
  const { data, error } = await supabase
    .from('club_sessions')
    .select('id, club_id, starts_at, duration_minutes, topic, created_by')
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
      createdBy: row.created_by,
    }),
  );
  return sessions.find((session) => sessionEnd(session.startsAt, session.durationMinutes) > now) ?? null;
}

export type ScheduleSessionInput = {
  clubId: string;
  startsAt: number;
  durationMinutes: number;
  topic: string | null;
};

/** Oturumu planlar; kuralları (aktif kulüp, zaman aralığı, tek yaklaşan oturum) sunucu uygular. */
export async function scheduleSession({ clubId, startsAt, durationMinutes, topic }: ScheduleSessionInput): Promise<string> {
  const { data, error } = await supabase.rpc('schedule_session', {
    p_club_id: clubId,
    p_starts_at: new Date(startsAt).toISOString(),
    p_duration_minutes: durationMinutes,
    p_topic: topic ?? undefined,
  });
  if (error) throw error;
  return data;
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
