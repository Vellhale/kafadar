// LiveKit webhook'larını veritabanına iletir: katılımcı odaya girdi / çıktı, oda kapandı.
//
// Bu fonksiyon isteği doğrulamaz ve içeriğini yorumlamaz. Ham gövdeyi ve Authorization
// başlığını public.record_room_event'e verir; imzayı ve gövde özetini veritabanı, Vault'taki
// LiveKit anahtarıyla doğrular (supabase/migrations/20261128170000_room_stays.sql). Böylece
// LiveKit anahtarı burada ayrıca saklanmaz ve kurallar veritabanı testleriyle denenir.
//
// Gövde bayt bayt aynı kalmalı: imza gövdenin SHA-256 özetini taşır. Bu yüzden JSON olarak
// ayrıştırılıp yeniden yazılmaz, metin olarak iletilir.
//
// LiveKit teslimatı yanıt koduna göre yeniden dener. Geçersiz imza 401 döner (yeniden
// denemenin anlamı yok); veritabanına ulaşılamazsa 500 döner ki LiveKit tekrar göndersin.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Yeni projelerde gizli anahtarlar SUPABASE_SECRET_KEYS içinde (JSON); eskilerde service_role anahtarı
function serverKey(): string {
  const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeys) {
    const key = (JSON.parse(secretKeys) as Record<string, string>).default;
    if (key) return key;
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('Sunucu anahtarı bulunamadı');
  return legacy;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  }

  const authorization = req.headers.get('Authorization');
  if (!authorization) {
    return new Response('Unauthorized', { status: 401 });
  }
  const body = await req.text();

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc('record_room_event', {
    p_body: body,
    p_authorization: authorization,
  });

  if (error) {
    if (error.message.includes('INVALID_WEBHOOK')) {
      return new Response('Unauthorized', { status: 401 });
    }
    console.error('record_room_event başarısız:', error.code, error.message);
    return new Response('Internal Server Error', { status: 500 });
  }
  return Response.json({ result: data });
});
