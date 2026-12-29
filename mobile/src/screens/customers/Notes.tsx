import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { FileText, Forward, ListTodo, Paperclip, Pause, Play, Star } from 'lucide-react-native';
import { imageSource } from '../../api/client';
import { fileLink } from '../../api/media';
import type { Message } from '../../api/messages';
import { FileGrid } from '../../components/FileGrid';
import { PhotoViewer } from '../../components/PhotoViewer';
import { Text } from '../../components/Text';
import { dayLabel, followsOn, startsDay, type ChatEntry } from '../../lib/chat';
import { openFile } from '../../lib/files';
import { formatTime } from '../../lib/format';
import { stopPlaying, togglePlay } from '../../lib/voice';
import { colors, fonts, radius, shadow, space, type } from '../../theme/tokens';
import { TaskStatus, WorkState } from '../chat/work';

export function useVoicePlayer() {
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => () => {
    stopPlaying().catch(() => undefined);
  }, []);
  const play = (m: Message) => {
    const path = m.audioUrl;
    if (path) togglePlay(m.id, () => fileLink({ path }), setPlaying).catch(() => undefined);
  };
  return { playing, play };
}

type RowProps = {
  entry: ChatEntry;
  before?: ChatEntry;
  myId: string;
  nameOf: (userId: string | null) => string;
  voice: ReturnType<typeof useVoicePlayer>;
  onLongPress?: () => void;
  onOpenCustomer?: (id: string, name: string) => void;
};

function MessageBody({ m, tint, sub, voice, onLongPress }: { m: Message; tint: string; sub: string; voice: RowProps['voice']; onLongPress?: () => void }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const playing = voice.playing === m.id;
  return (
    <>
      {m.isForwarded ? (
        <View style={styles.inline}>
          <Forward size={12} color={sub} />
          <Text style={[styles.meta, { color: sub }]}>Forwarded</Text>
        </View>
      ) : null}
      {m.imageUrls.length ? (
        <View style={styles.images}>
          {m.imageUrls.map((u, i) => (
            <Pressable key={u} accessibilityRole="button" accessibilityLabel={`Open photo ${i + 1} of ${m.imageUrls.length}`} onPress={() => setViewing(i)} onLongPress={onLongPress} delayLongPress={350}>
              <Image source={imageSource(u)} style={styles.image} />
            </Pressable>
          ))}
          <PhotoViewer photos={m.imageUrls.map((url) => ({ id: url, url, name: '', at: m.createdAt }))} index={viewing} onClose={() => setViewing(null)} />
        </View>
      ) : null}
      {m.kind === 'voice' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Stop voice note' : 'Play voice note'}
          disabled={!m.audioUrl}
          onPress={() => voice.play(m)}
          onLongPress={onLongPress}
          delayLongPress={350}
          style={[styles.inline, styles.tapRow]}
        >
          <View style={[styles.play, { borderColor: tint }]}>
            {playing ? <Pause size={14} color={tint} strokeWidth={2} /> : <Play size={14} color={tint} strokeWidth={2} />}
          </View>
          <Text style={[type.body, { color: tint }]}>
            Voice note{m.durationSec ? ` · ${Math.floor(m.durationSec / 60)}:${String(Math.round(m.durationSec % 60)).padStart(2, '0')}` : ''}
          </Text>
        </Pressable>
      ) : null}
      {m.kind === 'pdf' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${m.pdfName ?? 'PDF'}`}
          onPress={() => openFile(m.pdfUrl ? { path: m.pdfUrl } : { message: m.id })}
          onLongPress={onLongPress}
          delayLongPress={350}
          style={[styles.inline, styles.tapRow]}
        >
          <FileText size={16} color={tint} strokeWidth={1.5} />
          <Text style={[type.body, styles.flexShrink, styles.link, { color: tint }]} numberOfLines={1}>{m.pdfName ?? 'PDF'}</Text>
        </Pressable>
      ) : null}
      {m.text ? <Text style={[type.body, { color: tint }]}>{m.text}</Text> : null}
    </>
  );
}

export function ChatRow({ entry, before, myId, nameOf, voice, onLongPress, onOpenCustomer }: RowProps) {
  const { message: m, card } = entry;
  const day = startsDay(entry, before) ? <Text style={styles.day}>{dayLabel(entry.createdAt)}</Text> : null;

  if (m?.kind === 'system') {
    return (
      <View style={styles.block}>
        {day}
        <View style={styles.system}>
          <Text style={styles.systemText}>{m.text}</Text>
          <Text style={styles.meta}>{formatTime(m.createdAt)}</Text>
        </View>
      </View>
    );
  }

  const mine = entry.by === myId;
  const follows = followsOn(entry, before);
  const tint = mine ? colors.white : colors.text;
  const sub = mine ? colors.onPrimaryMuted : colors.textSecondary;
  const given = m && !onOpenCustomer && entry.tasks.length === 0 ? (m.mentionedUserIds ?? []).filter((u) => u !== m.senderId) : [];
  const hasWork = !!card || entry.tasks.length > 0;
  const service = card?.type === 'service';
  const description = card?.type === 'task' ? card.description : '';

  return (
    <View style={styles.block}>
      {day}
      <View style={[styles.bubbleRow, mine ? styles.right : styles.left, hasWork && styles.workRow, follows && styles.follows]}>
        {!mine && !follows ? <Text style={styles.sender}>{nameOf(entry.by)}</Text> : null}
        <Pressable
          onLongPress={onLongPress}
          disabled={!onLongPress}
          delayLongPress={350}
          accessibilityHint={onLongPress ? 'Long-press for reply and more' : undefined}
          style={[styles.bubble, mine ? styles.mine : styles.theirs, hasWork && styles.withWork]}
        >
          {entry.customerName && !follows ? (
            <Text
              style={[styles.customer, { color: mine ? colors.white : colors.primary }]}
              numberOfLines={1}
              accessibilityRole={entry.customerId && onOpenCustomer ? 'link' : undefined}
              onPress={entry.customerId && onOpenCustomer ? () => onOpenCustomer(entry.customerId!, entry.customerName) : undefined}
            >
              {entry.customerName}
            </Text>
          ) : null}
          {entry.quote !== undefined ? (
            <View style={[styles.quote, mine ? styles.quoteMine : styles.quoteTheirs]}>
              <Text style={[styles.quoteName, { color: mine ? colors.white : colors.primary }]} numberOfLines={1}>
                {entry.quote ? (entry.quote.by === myId ? 'You' : nameOf(entry.quote.by)) : 'Reply'}
              </Text>
              <Text style={[styles.meta, { color: sub }]} numberOfLines={2}>{entry.quote ? entry.quote.text : 'Original message was deleted'}</Text>
            </View>
          ) : null}
          {m ? <MessageBody m={m} tint={tint} sub={sub} voice={voice} onLongPress={onLongPress} /> : null}
          {card ? <Text style={[type.body, { color: tint }]}>{card.type === 'task' ? card.title : card.work}</Text> : null}
          {description ? <Text style={[type.small, { color: sub }]} numberOfLines={4}>{description}</Text> : null}
          {card?.files.length ? (
            service || entry.customerName ? (
              <FileGrid files={card.files} at={card.createdAt} />
            ) : (
              <View style={styles.inline}>
                <Paperclip size={13} color={sub} />
                <Text style={[type.small, { color: sub }]}>{card.files.length} {card.files.length === 1 ? 'file' : 'files'}</Text>
              </View>
            )
          ) : null}
          {given.length ? (
            <View style={styles.chips}>
              {given.map((u) => (
                <View key={u} style={[styles.chip, mine && styles.chipMine]} accessibilityLabel={`A task was given to ${nameOf(u)}`}>
                  <ListTodo size={11} color={mine ? colors.white : colors.primary} />
                  <Text style={[styles.chipText, { color: mine ? colors.white : colors.primary }]}>Task → {nameOf(u)}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {hasWork ? (
            <View style={[styles.work, !mine && styles.workTheirs]}>
              {card ? <WorkState card={card} nameOf={nameOf} /> : entry.tasks.map((t) => <TaskStatus key={t.id} card={t} nameOf={nameOf} />)}
            </View>
          ) : null}
          <View style={[styles.inline, styles.time]}>
            {m?.starred ? <Star size={11} color={sub} fill={sub} accessibilityLabel="Starred" /> : null}
            <Text style={[styles.meta, { color: sub }]}>
              {formatTime(entry.createdAt)}
              {m?.editedAt ? ' · edited' : ''}
            </Text>
          </View>
        </Pressable>
        {m?.reactions.length ? (
          <View style={styles.reactions}>
            {m.reactions.map((r) => (
              <View key={r.emoji} style={[styles.reaction, r.reactedByMe && styles.reactionMine]}>
                <Text style={styles.reactionText}>
                  {r.emoji} {r.count}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function NotesList({ entries, myId, nameOf, onLongPress }: {
  entries: ChatEntry[];
  myId: string;
  nameOf: (userId: string | null) => string;
  onLongPress: (m: Message) => void;
}) {
  const voice = useVoicePlayer();
  return (
    <View style={styles.list}>
      {entries.map((e, i) => (
        <ChatRow key={e.id} entry={e} before={entries[i - 1]} myId={myId} nameOf={nameOf} voice={voice} onLongPress={e.message ? () => onLongPress(e.message!) : undefined} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  block: { gap: space.md },
  follows: { marginTop: -space.sm },
  workRow: { width: '84%' },
  withWork: { alignSelf: 'stretch' },
  work: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: space.sm + 2, paddingVertical: space.xs + 2, marginTop: 2, gap: space.xs },
  workTheirs: { backgroundColor: colors.background },
  tapRow: { minHeight: 32 },
  customer: { fontSize: 13, fontWeight: '600', fontFamily: fonts.body },
  day: { ...type.small, alignSelf: 'center', marginTop: space.sm, fontWeight: '600' },
  bubbleRow: { maxWidth: '84%', gap: 4 },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  sender: { ...type.small, marginLeft: space.sm },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm + 2, gap: space.xs },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: radius.sm / 2 },
  theirs: { backgroundColor: colors.card, borderBottomLeftRadius: radius.sm / 2, ...shadow },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flexShrink: { flexShrink: 1 },
  link: { textDecorationLine: 'underline' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, backgroundColor: colors.primaryTint },
  chipMine: { backgroundColor: colors.onBlackButton },
  chipText: { fontSize: 11, fontWeight: '600', fontFamily: fonts.body },
  meta: { fontSize: 11, color: colors.textSecondary, fontFamily: fonts.body },
  time: { alignSelf: 'flex-end' },
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  image: { width: 140, height: 140, borderRadius: radius.md, backgroundColor: colors.greyTint },
  play: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  quote: { borderLeftWidth: 3, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 4, gap: 1 },
  quoteMine: { borderLeftColor: colors.white, backgroundColor: colors.onBlackButton },
  quoteTheirs: { borderLeftColor: colors.primary, backgroundColor: colors.primaryTint },
  quoteName: { fontSize: 12, fontWeight: '600', fontFamily: fonts.body },
  reactions: { flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' },
  reaction: {
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reactionMine: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  reactionText: { fontSize: 12 },
  system: { alignSelf: 'center', alignItems: 'center', gap: 2, backgroundColor: colors.greyTint, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.xs + 2, maxWidth: '90%' },
  systemText: { ...type.small, color: colors.grey, textAlign: 'center' },
});
