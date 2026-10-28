import type { ChatMessage } from '../api';
import { buildChatRows, type ChatRow } from '../timeline';

const at = (day: number, hour: number, minute: number) => new Date(2026, 9, day, hour, minute).toISOString();

const message = (id: string, senderId: string, createdAt: string): ChatMessage => ({
  id,
  clubId: 'club',
  senderId,
  kind: 'text',
  body: id,
  createdAt,
  deletedAt: null,
  sender: null,
  pending: false,
});

const describeRow = (row: ChatRow) =>
  row.type === 'day'
    ? `gün:${row.label}`
    : `${row.key}${row.isMine ? ' (ben)' : ''}${row.startsGroup ? ' ilk' : ''}${row.endsGroup ? ' son' : ''} ${row.time}`;

describe('buildChatRows', () => {
  const now = new Date(2026, 9, 28, 15, 0).getTime();

  it('aynı kişinin 5 dakika içindeki mesajlarını gruplar ve her günün üstüne ayırıcı koyar', () => {
    // En yeniden eskiye
    const messages = [
      message('m4', 'ada', at(28, 14, 20)),
      message('m3', 'bora', at(28, 14, 12)),
      message('m2', 'bora', at(28, 14, 10)),
      message('m1', 'bora', at(27, 23, 58)),
    ];

    expect(buildChatRows(messages, 'ada', now).map(describeRow)).toEqual([
      'm4 (ben) ilk son 14:20',
      'm3 son 14:12',
      'm2 ilk 14:10',
      'gün:Bugün',
      'm1 ilk son 23:58',
      'gün:Dün',
    ]);
  });

  it('aynı kişinin aralıklı mesajları ayrı gruplardır', () => {
    const messages = [message('m2', 'bora', at(28, 14, 30)), message('m1', 'bora', at(28, 14, 10))];
    expect(buildChatRows(messages, 'ada', now).map(describeRow)).toEqual(['m2 ilk son 14:30', 'm1 ilk son 14:10', 'gün:Bugün']);
  });
});
