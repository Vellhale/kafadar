import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { MAX_CSV_BYTES } from '../constants';

export type PickedCsv = { name: string; text: string };

export class CsvTooLargeError extends Error {
  constructor() {
    super('CSV_TOO_LARGE');
    this.name = 'CsvTooLargeError';
  }
}

/** Kullanıcıya bir CSV seçtirir ve içeriğini okur. Vazgeçilirse null döner. */
export async function pickCsvFile(): Promise<PickedCsv | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Bazı Android dosya yöneticileri CSV'yi farklı MIME türleriyle bildirir; içerik zaten ayrıştırılırken doğrulanır.
    type: ['text/*', 'application/csv', 'application/vnd.ms-excel', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (asset.size !== undefined && asset.size > MAX_CSV_BYTES) throw new CsvTooLargeError();

  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return { name: asset.name, text };
}
