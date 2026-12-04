// Görseller Metro'da modül olarak içe aktarılır (tsconfig'te `types` yalnızca jest olduğu için burada tanımlı)
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';

  const source: ImageSourcePropType;
  export default source;
}
