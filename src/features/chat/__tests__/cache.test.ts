import type { ChatMessage } from '../api';
import { markMessageDeleted, removeMessage, upsertMessage, type MessagePages } from '../cache';

const message = (id: string, createdAt: string, overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  clubId: 'club',
  senderId: 'ada',
  kind: 'text',
  body: `mesaj ${id}`,
  createdAt,
  deletedAt: null,
  sender: null,
  pending: false,
  ...overrides,
});

const cacheOf = (...pages: ChatMessage[][]): MessagePages => ({
  pages,
  pageParams: pages.map((_, index) => (index === 0 ? null : `cursor-${index}`)),
});

const ids = (data: MessagePages | undefined) => data?.pages.map((page) => page.map((item) => item.id));

describe('upsertMessage', () => {
  const recent = message('b', '2026-10-28T14:10:00.000000+00:00');
  const older = message('a', '2026-10-28T14:00:00.000000+00:00');

  it('yeni mesajı en yeni sayfanın başına ekler', () => {
    const next = upsertMessage(cacheOf([recent], [older]), message('c', '2026-10-28T14:20:00Z'), { insertIfMissing: true });
    expect(ids(next)).toEqual([['c', 'b'], ['a']]);
  });

  it('iyimser mesajı sunucu yanıtıyla değiştirir ve sorgudan gelen gönderen bilgisini korur', () => {
    const sender = { username: 'ada', displayName: 'Ada', avatarPath: null };
    const optimistic = message('c', '2026-10-28T14:20:00.000Z', { pending: true, sender });
    const fromServer = message('c', '2026-10-28T14:19:59.900123+00:00');

    const next = upsertMessage(cacheOf([optimistic, recent]), fromServer, { insertIfMissing: true });
    expect(next?.pages[0]).toEqual([{ ...fromServer, sender }, recent]);
  });

  it('yüklenmemiş eski bir mesajın değişikliğini yok sayar', () => {
    const data = cacheOf([recent]);
    expect(upsertMessage(data, message('z', '2026-01-01T00:00:00Z'), { insertIfMissing: false })).toBe(data);
  });

  it('önbellek henüz yoksa dokunmaz', () => {
    expect(upsertMessage(undefined, recent, { insertIfMissing: true })).toBeUndefined();
  });
});

describe('removeMessage ve markMessageDeleted', () => {
  const data = cacheOf([message('b', '2026-10-28T14:10:00Z')], [message('a', '2026-10-28T14:00:00Z')]);

  it('mesajı hangi sayfadaysa kaldırır', () => {
    expect(ids(removeMessage(data, 'a'))).toEqual([['b'], []]);
  });

  it('silinen mesajın metnini boşaltıp silinme zamanını doldurur', () => {
    const deleted = markMessageDeleted(data, 'b')?.pages[0][0];
    expect(deleted?.body).toBe('');
    expect(deleted?.deletedAt).not.toBeNull();
  });
});
