// Test sürümü (EAS "preview" profili, APP_VARIANT=preview) geliştirme sürümüyle aynı telefona yan yana
// kurulabilsin diye ayrı paket adı, ad ve bağlantı şemasıyla derlenir. Diğer her şey app.json'dan gelir.
// https://docs.expo.dev/tutorial/eas/multiple-app-variants/
const IS_PREVIEW = process.env.APP_VARIANT === 'preview';

export default ({ config }) =>
  IS_PREVIEW
    ? {
        ...config,
        name: 'Kafadar Test',
        scheme: 'kafadar-test',
        android: { ...config.android, package: 'com.kafadar.app.preview' },
      }
    : config;
