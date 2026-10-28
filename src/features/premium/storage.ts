import AsyncStorage from '@react-native-async-storage/async-storage';

import { EMPTY_ENTITLEMENTS, type Entitlements } from './entitlements';

// Faz 1: simüle satın almalar yalnızca bu cihazda, kullanıcıya göre saklanır.
// Faz 2: yetkiler sunucudaki entitlement tablosundan okunur; bu dosya kalkar.
const storageKey = (userId: string) => `kafadar.premium.simulated.v1.${userId}`;

export async function loadEntitlements(userId: string): Promise<Entitlements> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  if (!raw) return EMPTY_ENTITLEMENTS;
  try {
    return { ...EMPTY_ENTITLEMENTS, ...(JSON.parse(raw) as Partial<Entitlements>) };
  } catch {
    // Bozuk kayıt simülasyonu sıfırlar; gerçek bir ödeme kaybolmaz
    return EMPTY_ENTITLEMENTS;
  }
}

export async function saveEntitlements(userId: string, entitlements: Entitlements): Promise<void> {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(entitlements));
}

export async function clearEntitlements(userId: string): Promise<void> {
  await AsyncStorage.removeItem(storageKey(userId));
}
