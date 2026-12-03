import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

// Okunmamış mesaj sayısı: her kulüp için "en son ne zaman baktım" bu cihazda saklanır, sunucuda
// okundu kaydı tutulmaz. Başka bir cihazda okunan mesajlar burada yine okunmamış görünür.

const key = (userId: string, clubId: string) => `kafadar.chat.lastRead.${userId}.${clubId}`;

/** Kulübün sohbeti açıldığında ve açıkken yeni mesaj geldiğinde çağrılır */
export async function markClubRead(userId: string, clubId: string): Promise<void> {
  await AsyncStorage.setItem(key(userId, clubId), new Date().toISOString());
}

/**
 * Kulüp başına, son bakıştan sonra başkalarının yazdığı mesaj sayısı. Kulübe bu cihazda ilk kez
 * bakılıyorsa sayım şimdiden başlar: eski sohbetin tamamı okunmamış sayılmaz.
 */
export async function fetchUnreadCounts(userId: string, clubIds: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(
    clubIds.map(async (clubId): Promise<[string, number]> => {
      const lastRead = await AsyncStorage.getItem(key(userId, clubId));
      if (!lastRead) {
        await markClubRead(userId, clubId);
        return [clubId, 0];
      }
      const { count, error } = await supabase
        .from('chat_messages')
        .select('id', { count: 'exact', head: true })
        .eq('club_id', clubId)
        .gt('created_at', lastRead)
        .neq('sender_id', userId)
        .is('deleted_at', null);
      if (error) throw error;
      return [clubId, count ?? 0];
    }),
  );
  return Object.fromEntries(entries);
}
