type Dated = { id: string; createdAt: string };

export type TimelineEntry<M, C> = { id: string; createdAt: string; message: M; card?: undefined } | { id: string; createdAt: string; card: C; message?: undefined };

export function mergeTimeline<M extends Dated, C extends Dated>(messages: M[], cards: C[]): TimelineEntry<M, C>[] {
  const waiting = [...cards].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const out: TimelineEntry<M, C>[] = [];
  const addCards = (before: number) => {
    while (waiting.length > 0 && Date.parse(waiting[0].createdAt) < before) {
      const card = waiting.shift()!;
      out.push({ id: card.id, createdAt: card.createdAt, card });
    }
  };
  for (const message of messages) {
    addCards(Date.parse(message.createdAt));
    out.push({ id: message.id, createdAt: message.createdAt, message });
  }
  addCards(Infinity);
  return out;
}
