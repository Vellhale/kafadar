// Veritabanındaki kurallarla aynı (20261028200000_session_scheduling.sql: private.session_rules
// ve club_sessions CHECK kısıtları). Arayüz bunların bir alt kümesini sunar.

/** Oturum süresi seçenekleri (dakika); veritabanı 45–60 arasını kabul eder */
export const SESSION_DURATIONS = [45, 60] as const;
export const SESSION_MIN_LEAD_MINUTES = 15;
export const SESSION_MAX_DAYS_AHEAD = 30;
export const SESSION_TOPIC_MAX_LENGTH = 80;

/** Sesli odaya başlamadan bu kadar önce girilebilir */
export const SESSION_JOIN_EARLY_MINUTES = 10;

/** Planlama ekranındaki seçenekler: önümüzdeki 7 gün, 10:00–23:30 arası yarım saatte bir */
export const SESSION_DAYS_SHOWN = 7;
export const SESSION_FIRST_SLOT_MINUTES = 10 * 60;
export const SESSION_LAST_SLOT_MINUTES = 23 * 60 + 30;
export const SESSION_SLOT_STEP_MINUTES = 30;
export const SESSION_DEFAULT_SLOT = '21:00';
