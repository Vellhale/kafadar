import type { ActionSheetOption } from '@/components/ui';
import type { Enums } from '@/types/database.types';

/** Alt sayfanın içeriği; ekranlar tek bir ActionSheet'in içeriğini değiştirerek adım adım ilerler. */
export type SheetContent = {
  title?: string;
  message?: string;
  options: ActionSheetOption[];
};

/** Veritabanındaki report_reason değerlerinin tamamı (eksik kalırsa tip hatası verir) */
const REPORT_REASON_LABELS: Record<Enums<'report_reason'>, string> = {
  harassment: 'Taciz ya da zorbalık',
  hate_speech: 'Nefret söylemi',
  spam: 'Spam ya da reklam',
  spoiler: 'Uyarısız spoiler',
  inappropriate: 'Uygunsuz içerik',
  other: 'Başka bir sebep',
};

export function reportSheet(onSelect: (reason: Enums<'report_reason'>) => void): SheetContent {
  return {
    title: 'Neden raporluyorsun?',
    message: 'Raporun kayda geçer; raporlanan kişi kimin raporladığını göremez.',
    options: (Object.keys(REPORT_REASON_LABELS) as Enums<'report_reason'>[]).map((reason) => ({
      label: REPORT_REASON_LABELS[reason],
      onPress: () => onSelect(reason),
    })),
  };
}

export function blockSheet(name: string, onConfirm: () => void): SheetContent {
  return {
    title: `${name} engellensin mi?`,
    message:
      'Mesajlarını artık görmezsin ve bundan sonra aynı kulübe katılamazsınız. Engeli istediğin zaman kişi sayfasından kaldırabilirsin.',
    options: [{ label: 'Engelle', icon: 'ban-outline', destructive: true, onPress: onConfirm }],
  };
}
