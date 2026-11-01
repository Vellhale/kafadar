import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Profil fotoğrafının kenarı (px): Storage'a ~50–100 KB'lık bir JPEG gider, mobil veri az harcanır */
export const AVATAR_IMAGE_SIZE = 512;

/**
 * Galeriden bir fotoğraf seçtirir (Android'de kare kırpma ekranıyla), kareye kırpıp küçültür ve JPEG
 * olarak kaydeder. Dosyanın yerel adresini döner; vazgeçilirse null.
 */
export async function pickAvatarImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  const side = Math.min(asset.width, asset.height);
  if (side === 0) {
    // Boyutlar bilinmiyorsa kırpılmaz; Avatar zaten kareyi doldurarak gösterir
    context.resize({ width: AVATAR_IMAGE_SIZE });
  } else {
    // Web'de kırpma ekranı yok: kare değilse ortadan kırp
    if (asset.width !== asset.height) {
      context.crop({ originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side });
    }
    if (side > AVATAR_IMAGE_SIZE) context.resize({ width: AVATAR_IMAGE_SIZE, height: AVATAR_IMAGE_SIZE });
  }

  const image = await context.renderAsync();
  try {
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return saved.uri;
  } finally {
    image.release();
    context.release();
  }
}
