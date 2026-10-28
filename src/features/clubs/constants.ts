// Veritabanındaki kurallarla aynı tutulmalı (supabase/migrations/*_open_clubs.sql).

/** Kulüp kapasitesi (club_members_enforce_capacity) */
export const MAX_CLUB_MEMBERS = 6;

/** Kulübün aktifleşmesi için gereken üye sayısı (private.sync_club_status) */
export const MIN_ACTIVE_MEMBERS = 4;

/** Kişi başı aktif kulüp sınırı (private.max_active_clubs) */
export const MAX_ACTIVE_CLUBS = 3;
