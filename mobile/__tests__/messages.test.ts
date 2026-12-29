import { api } from '../src/api/client';
import { sendDraft, type ChatDraft } from '../src/api/messages';

jest.mock('../src/api/client', () => ({ api: jest.fn(async () => ({})) }));
jest.mock('../src/api/upload', () => ({ uploadFile: jest.fn(async (_path: string, f: { name: string }) => `crm/c1/${f.name}`) }));

const photo = { uri: 'file://a', type: 'image/jpeg', name: 'a.jpg' };
const pdf = { uri: 'file://p', type: 'application/pdf', name: 'p.pdf', size: 10 };
const draft = (over: Partial<ChatDraft>): ChatDraft => ({ text: '@Asha check this', photos: [], pdfs: [], mentionedUserIds: ['asha'], ...over });

const sent = async (d: ChatDraft) => {
  (api as jest.Mock).mockClear();
  await sendDraft('c1', d);
  return (api as jest.Mock).mock.calls.map(([, options]) => options.body);
};

test('an @name on a photo caption is sent with the photos, once', async () => {
  const bodies = await sent(draft({ photos: [photo], pdfs: [pdf] }));
  expect(bodies.map((b) => [b.kind, b.mentionedUserIds ?? []])).toEqual([['image', ['asha']], ['pdf', []]]);
  expect(bodies[0]).toMatchObject({ text: '@Asha check this', imageKeys: ['crm/c1/a.jpg'] });
});

test('text on a PDF goes as its own message with the @name', async () => {
  const bodies = await sent(draft({ pdfs: [pdf] }));
  expect(bodies.map((b) => [b.kind, b.mentionedUserIds ?? []])).toEqual([['pdf', []], ['chat', ['asha']]]);
});
