// Test sürümü (EAS "preview" profili, APP_VARIANT=preview) geliştirme sürümüyle aynı telefona yan yana
// kurulabilsin diye ayrı paket adı, ad ve bağlantı şemasıyla derlenir. Diğer her şey app.json'dan gelir.
// https://docs.expo.dev/tutorial/eas/multiple-app-variants/
//
// WEB_BASE_URL verilirse web sürümü bir alt yoldan sunulacak şekilde derlenir
// (GitHub Pages: /kafadar, bkz. `npm run web:pages`).
const IS_PREVIEW = process.env.APP_VARIANT === 'preview';
const WEB_BASE_URL = process.env.WEB_BASE_URL;

export default ({ config }) => {
  let out = config;
  if (IS_PREVIEW) {
    out = {
      ...out,
      name: 'Kafadar Test',
      scheme: 'kafadar-test',
      android: { ...out.android, package: 'com.kafadar.app.preview' },
    };
  }
  if (WEB_BASE_URL) out = { ...out, experiments: { ...out.experiments, baseUrl: WEB_BASE_URL } };
  return out;
};
