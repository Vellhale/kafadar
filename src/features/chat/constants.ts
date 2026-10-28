/** Veritabanındaki CHECK kısıtıyla aynı (chat_messages.body 1–2000 karakter) */
export const MESSAGE_MAX_LENGTH = 2000;

/** Sohbet geçmişi bu büyüklükte sayfalarla, en yeniden eskiye yüklenir */
export const MESSAGE_PAGE_SIZE = 30;

/** Aynı kişinin bu süre içindeki ardışık mesajları tek balon grubunda gösterilir */
export const MESSAGE_GROUP_WINDOW_MS = 5 * 60 * 1000;
