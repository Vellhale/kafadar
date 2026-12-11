// Web sürümünü GitHub Pages için derler: bulut Supabase'e bağlı, /kafadar alt yolundan sunulur.
// Bulut adresi ve publishable anahtar eas.json'daki "preview" profilinden okunur (yerel .env'e bakılmaz).
// Çıktı: dist/ (gh-pages dalına konur). Kullanım: npm run web:pages
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const env = JSON.parse(readFileSync('eas.json', 'utf8')).build.preview.env;
execSync('npx expo export --platform web --clear', {
  stdio: 'inherit',
  env: {
    ...process.env,
    WEB_BASE_URL: '/kafadar',
    EXPO_PUBLIC_SUPABASE_URL: env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
});
// Tek sayfalık uygulama: GitHub Pages bilinmeyen yollarda 404.html'i sunar, o da uygulamayı açar
copyFileSync('dist/index.html', 'dist/404.html');
// Jekyll, alt çizgiyle başlayan klasörleri (_expo) yok saymasın
writeFileSync('dist/.nojekyll', '');
console.log('Web sürümü dist/ klasöründe.');
