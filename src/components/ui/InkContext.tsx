import { createContext, useContext } from 'react';

/**
 * Renkli bir zeminin (kulüp kapağı, afiş) üstündeki yazı rengi. Zemin kendi koyu tonunu buradan
 * verir; içindeki `AppText tone="ink"` ve `Chip tone="onMedia"` onu kullanır. Zemin yoksa null:
 * yazı temanın kendi rengine döner.
 */
export type Ink = { ink: string; inkMuted: string };

export const InkContext = createContext<Ink | null>(null);

export function useInk(): Ink | null {
  return useContext(InkContext);
}
