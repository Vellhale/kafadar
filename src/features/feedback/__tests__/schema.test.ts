import { FEEDBACK_MAX_LENGTH, feedbackSchema } from '../schema';

describe('feedbackSchema', () => {
  it('türü ve kırpılmış metni kabul eder', () => {
    expect(feedbackSchema.parse({ category: 'bug', body: '  Sohbet donuyor  ' })).toEqual({
      category: 'bug',
      body: 'Sohbet donuyor',
    });
  });

  it('tür seçilmemişse tür alanında hata verir', () => {
    const result = feedbackSchema.safeParse({ category: null, body: 'Geçerli bir mesaj' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['category']);
    expect(result.error?.issues[0]?.message).toBe('Ne hakkında olduğunu seç.');
  });

  it('çok kısa ve çok uzun metni reddeder (veritabanıyla aynı sınırlar)', () => {
    expect(feedbackSchema.safeParse({ category: 'idea', body: '  a ' }).success).toBe(false);
    expect(feedbackSchema.safeParse({ category: 'idea', body: 'x'.repeat(FEEDBACK_MAX_LENGTH + 1) }).success).toBe(false);
    expect(feedbackSchema.safeParse({ category: 'idea', body: 'x'.repeat(FEEDBACK_MAX_LENGTH) }).success).toBe(true);
  });
});
