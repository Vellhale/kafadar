// Veritabanındaki kurallarla aynı tutulmalı (supabase/migrations/*_open_clubs.sql, *_ad_rewards.sql).

/** Kulüp kapasitesi (club_members_enforce_capacity) */
export const MAX_CLUB_MEMBERS = 6;

/** Kulübün aktifleşmesi için gereken üye sayısı (private.sync_club_status) */
export const MIN_ACTIVE_MEMBERS = 4;

/** Ücretsiz planda kişi başı aktif kulüp sınırı (private.max_active_clubs) */
export const BASE_CLUB_LIMIT = 3;

/** Ödüllü reklamla kişi başı bir kez kazanılan ek kulüp hakkı (ad_rewards → private.max_active_clubs) */
export const AD_REWARD_CLUB_BONUS = 1;

/** Katılma isteğindeki notun üst sınırı (club_join_requests.note CHECK) */
export const JOIN_NOTE_MAX_LENGTH = 200;
