import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type KeyboardAvoidingContainerProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Klavye açılınca alta, klavyenin bu kabı örttüğü kadar boşluk ekler: altta duran mesaj
 * kutusu ve form butonları klavyenin üstüne çıkar.
 *
 * Android'de uygulama kenardan kenara (edge-to-edge) çizildiği için pencere klavyeyle
 * küçülmez; KeyboardAvoidingView ise konumunu üst bileşene göre hesapladığından başlıklı
 * ekranlarda eksik kaydırır. Burada kabın ekrandaki yeri klavye açıldığı anda ölçülür.
 * Pencere yine de küçülürse (eski Android sürümleri) örtüşme sıfır çıkar, boşluk iki kez eklenmez.
 *
 * measureInWindow değil measure: Android'de measureInWindow konumu durum çubuğunun altından
 * başlatır (RootViewUtil.getViewportOffset), klavyenin üst kenarı (screenY) ise ekranın
 * tepesinden ölçülür; fark kadar eksik kalır. measure'ın pageY değeri kök görünüme göredir ve
 * uygulama kenardan kenara çizildiği için o da ekranın tepesidir.
 */
export function KeyboardAvoidingContainer({ children, style }: KeyboardAvoidingContainerProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    // Android yalnızca "did" olaylarını yayınlar; iOS'ta "will" klavyeyle aynı anda gelir
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (event) => {
      const keyboardTop = event.endCoordinates.screenY;
      ref.current?.measure((_x, _y, _width, height, _pageX, pageY) => {
        setOverlap(Math.max(0, Math.round(pageY + height - keyboardTop)));
      });
    });
    const hide = Keyboard.addListener(hideEvent, () => setOverlap(0));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View ref={ref} style={[styles.fill, style, overlap > 0 && { paddingBottom: overlap }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
