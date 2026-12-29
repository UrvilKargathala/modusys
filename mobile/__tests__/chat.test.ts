import type { TaskCard } from '@shared/team-chat';
import type { Message } from '../src/api/messages';
import type { TeamMessage } from '../src/api/team-chat';
import { nameWithType } from '../src/api/team-chat';
import { entryText, followsOn, matchesEntry, pendingWork, startsDay, teamEntries, ticketEntries, tickable, waitingFor } from '../src/lib/chat';

const at = (time: string) => `2026-12-28T${time}:00.000Z`;

const task = (over: Partial<TaskCard> = {}): TaskCard => ({
  type: 'task', id: 't1', title: 'Call the client', description: '', dueDate: '', priority: 'normal', createdById: 'a',
  customerId: 'c1', customerName: 'Mehta', createdAt: at('10:00'), files: [],
  people: [{ taskId: 't1', assigneeId: 'b', completed: false, completedAt: null }], ...over,
});

const ticket = (over: Partial<Message> = {}): Message => ({
  id: 'm1', customerId: 'c1', kind: 'chat', senderId: 'a', text: 'Hello', imageUrls: [], isForwarded: false, reactions: [], createdAt: at('09:00'), ...over,
});

const team = (over: Partial<TeamMessage> = {}): TeamMessage => ({
  type: 'message', id: 'x1', kind: 'chat', senderId: 'a', text: 'Hi all', mentionedUserIds: [], imageUrls: [], createdAt: at('09:00'),
  customerId: null, customerName: '', replyTo: null, canDelete: true, tasks: [], ...over,
});

test('a task made by an @name stays inside its message, other tasks sit by date', () => {
  const made = ticket({ id: 'm2', text: 'Call the client', mentionedUserIds: ['b'], createdAt: at('10:00') });
  const entries = ticketEntries([ticket(), made], [task(), task({ id: 't2', title: 'Measure', createdAt: at('09:30') })]);
  expect(entries.map((e) => e.id)).toEqual(['m1', 't2', 'm2']);
  expect(entries[2].tasks[0].id).toBe('t1');
});

test('replies show who and what, also when the first message is gone', () => {
  const [first, reply, orphan] = ticketEntries([ticket(), ticket({ id: 'm2', replyToMessageId: 'm1' }), ticket({ id: 'm3', replyToMessageId: 'gone' })], []);
  expect(first.quote).toBeUndefined();
  expect(reply.quote).toEqual({ by: 'a', text: 'Hello' });
  expect(orphan.quote).toBeNull();
  expect(teamEntries([team({ replyTo: { senderId: 'b', kind: 'image' } })])[0].quote).toEqual({ by: 'b', text: 'Photo' });
});

test('rows by one person within five minutes are grouped, a new day is not', () => {
  const rows = teamEntries([
    team(),
    team({ id: 'x2', createdAt: at('09:04') }),
    team({ id: 'x3', createdAt: at('09:20') }),
    team({ id: 'x4', senderId: 'b', createdAt: at('09:21') }),
    team({ id: 'x5', senderId: 'b', customerName: 'Mehta', createdAt: at('09:22') }),
  ]);
  expect(rows.map((r, i) => followsOn(r, rows[i - 1]))).toEqual([false, true, false, false, false]);
  const [a, b] = teamEntries([team({ createdAt: at('18:29') }), team({ id: 'x2', createdAt: at('18:31') })]);
  expect(startsDay(b, a)).toBe(true);
  expect(followsOn(b, a)).toBe(false);
});

test('pending work is newest first and can be filtered by person and text', () => {
  const service = { type: 'service' as const, id: 's1', customerId: null, customerName: 'Shah', work: 'Hinge loose\nKitchen', date: '', status: 'open' as const, assigneeId: 'c', createdById: 'a', createdAt: at('11:00'), files: [] };
  const finished = task({ id: 't9', people: [{ taskId: 't9', assigneeId: 'b', completed: true, completedAt: at('12:00') }] });
  const items = [team(), task(), finished, service];
  expect(pendingWork(items).map((c) => c.id)).toEqual(['s1', 't1']);
  expect(pendingWork(items, { personId: 'b' }).map((c) => c.id)).toEqual(['t1']);
  expect(pendingWork(items, { search: ' shah ' }).map((c) => c.id)).toEqual(['s1']);
  expect(waitingFor(service)).toEqual(['c']);
  expect(entryText(teamEntries([service])[0])).toBe('Hinge loose');
});

test('the tick on a pending row finishes my part, or the only part left', () => {
  const two = task({ people: [{ taskId: 't1', assigneeId: 'b', completed: false, completedAt: null }, { taskId: 't2', assigneeId: 'c', completed: false, completedAt: null }] });
  expect(tickable(two, 'c', (id) => id === 'c')).toBe('t2');
  expect(tickable(two, 'z', () => true)).toBeNull();
  expect(tickable(task(), 'z', () => true)).toBe('t1');
  expect(tickable(task(), 'z', () => false)).toBeNull();
});

test('search looks in messages, files and cards', () => {
  const [m] = teamEntries([team({ pdfName: 'Plan.pdf' })]);
  expect(matchesEntry(m, 'plan')).toBe(true);
  expect(matchesEntry(teamEntries([task({ description: 'Bring tiles' })])[0], 'TILES')).toBe(true);
  expect(matchesEntry(m, 'zzz')).toBe(false);
});

test('files without an ending get one the server accepts', () => {
  expect(nameWithType({ uri: '', type: 'application/pdf', name: 'quotation' })).toBe('quotation.pdf');
  expect(nameWithType({ uri: '', type: 'image/jpeg', name: 'IMG_1.JPG' })).toBe('IMG_1.JPG');
});
