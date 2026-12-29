import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Clipboard, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, Copy, MessagesSquare, Reply, Trash2, Users } from 'lucide-react-native';
import { listUsers } from '../../api/customers';
import { deleteTeamMessage, sendTeamMessage, sendTeamVoice, type TeamTarget } from '../../api/team-chat';
import { useUser } from '../../auth/AuthProvider';
import { GlassBackdrop } from '../../components/glass';
import { Text } from '../../components/Text';
import { Button, Card, EmptyState, Notice, Sheet, SkeletonRow } from '../../components/ui';
import { entryText, teamEntries, type ChatEntry } from '../../lib/chat';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, shadow, space, type } from '../../theme/tokens';
import { ChatComposer } from '../customers/ChatComposer';
import { ActionRow } from '../customers/MessageActions';
import { ChatRow, useVoicePlayer } from '../customers/Notes';
import { useMarkTeamRead, useTeamFeed } from './hooks';

type Props = NativeStackScreenProps<RootStackParamList, 'TeamChat'>;

const JUMP = 44;
const FAR = 240;

function replyTarget(e: ChatEntry | null): TeamTarget {
  if (!e) return {};
  if (e.card) return e.card.type === 'task' ? { replyToTaskId: e.id } : { replyToServiceId: e.id };
  return { replyToId: e.id };
}

export function TeamChatScreen({ navigation }: Props) {
  const user = useUser();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const feed = useTeamFeed(focused);
  const markRead = useMarkTeamRead();
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers, staleTime: 5 * 60_000 });
  const voice = useVoicePlayer();
  const nameOf = (id: string | null) => users.data?.find((u) => u.id === id)?.name ?? 'Team member';

  const entries = useMemo(() => teamEntries(feed.data?.items ?? []), [feed.data]);
  const newestFirst = useMemo(() => [...entries].reverse(), [entries]);
  const newest = entries[entries.length - 1]?.id;
  const latestMarkRead = useRef(markRead);
  latestMarkRead.current = markRead;
  useEffect(() => {
    if (newest && focused) latestMarkRead.current();
  }, [newest, focused]);

  const [acting, setActing] = useState<ChatEntry | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatEntry | null>(null);
  const [far, setFar] = useState(false);
  const listRef = useRef<FlatList<ChatEntry>>(null);
  const refresh = () => Promise.all(['team-chat', 'messages', 'customer-work', 'tasks'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const remove = useMutation({ mutationFn: deleteTeamMessage, onSuccess: () => closeActions(), onSettled: refresh });

  const closeActions = () => {
    setActing(null);
    setConfirming(false);
  };
  const openCustomer = (id: string, name: string) => navigation.navigate('CustomerDetail', { id, name, chat: 'team' });

  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [topOffset, setTopOffset] = useState(0);
  const target = replyTarget(replyTo);
  const copyable = acting?.message?.text ?? (acting?.card ? entryText(acting) : '');

  return (
    <SafeAreaView style={styles.fill} edges={['left', 'right', 'bottom']}>
      <GlassBackdrop />
      <View ref={rootRef} style={styles.fill} onLayout={() => rootRef.current?.measureInWindow((_x, y) => setTopOffset(y))}>
        <KeyboardAvoidingView style={styles.fill} behavior="padding" keyboardVerticalOffset={topOffset}>
          {feed.isLoading ? (
            <View style={styles.pad}><Card><SkeletonRow /><SkeletonRow /><SkeletonRow /></Card></View>
          ) : feed.error && !feed.data ? (
            <View style={styles.pad}>
              <Notice text={(feed.error as Error).message} />
              <Button label="Try again" variant="secondary" onPress={() => { feed.refetch(); }} />
            </View>
          ) : entries.length === 0 ? (
            <View style={styles.pad}><Card><EmptyState icon={MessagesSquare} title="No messages yet" text="Say hello to the team. Everyone can see this chat." /></Card></View>
          ) : (
            <>
              {feed.olderError ? <View style={styles.pad}><Notice text={feed.olderError} /></View> : null}
              <FlatList
                ref={listRef}
                inverted
                data={newestFirst}
                keyExtractor={(e) => e.id}
                renderItem={({ item, index }) => (
                  <ChatRow entry={item} before={newestFirst[index + 1]} myId={user.id} nameOf={nameOf} voice={voice} onLongPress={() => setActing(item)} onOpenCustomer={openCustomer} />
                )}
                ItemSeparatorComponent={Gap}
                contentContainerStyle={styles.body}
                keyboardShouldPersistTaps="handled"
                maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: FAR }}
                onScroll={(e) => setFar(e.nativeEvent.contentOffset.y > FAR)}
                scrollEventThrottle={64}
                onEndReached={() => { feed.loadOlder(); }}
                onEndReachedThreshold={0.4}
                ListFooterComponent={feed.loadingOlder ? <ActivityIndicator color={colors.primary} /> : undefined}
              />
              {far ? (
                <View style={styles.jumpRow} pointerEvents="box-none">
                  <Pressable accessibilityRole="button" accessibilityLabel="Go to newest" onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })} style={styles.jump}>
                    <ArrowDown size={20} color={colors.primary} strokeWidth={2} />
                  </Pressable>
                </View>
              ) : null}
            </>
          )}
          <ChatComposer
            onSend={(draft) => sendTeamMessage(draft, target)}
            onSendVoice={(uri, seconds) => sendTeamVoice(uri, seconds, target).then(() => setReplyTo(null))}
            myId={user.id}
            users={users.data ?? []}
            onSent={() => {
              refresh();
              listRef.current?.scrollToOffset({ offset: 0, animated: true });
            }}
            replyTo={replyTo ? { who: replyTo.by === user.id ? 'yourself' : nameOf(replyTo.by), snippet: entryText(replyTo) } : null}
            onCancelReply={() => setReplyTo(null)}
          />
        </KeyboardAvoidingView>
      </View>

      <Sheet visible={!!acting} onClose={closeActions}>
        {acting && confirming ? (
          <View style={styles.sheet}>
            <Text style={type.heading}>Delete for everyone?</Text>
            <Text style={type.body}>The message is removed for the whole team{acting.customerId ? ", and from this customer's chat" : ''}. This can't be undone.</Text>
            {remove.error ? <Notice text={(remove.error as Error).message} /> : null}
            <View style={styles.buttons}>
              <View style={styles.fillRow}><Button label="Cancel" variant="secondary" onPress={closeActions} /></View>
              <View style={styles.fillRow}><Button label="Delete" variant="danger" loading={remove.isPending} onPress={() => remove.mutate(acting.id)} /></View>
            </View>
          </View>
        ) : acting ? (
          <View style={styles.sheet}>
            <ActionRow icon={Reply} label="Reply" onPress={() => { setReplyTo(acting); closeActions(); }} />
            {copyable ? <ActionRow icon={Copy} label="Copy text" onPress={() => { Clipboard.setString(copyable); closeActions(); }} /> : null}
            {acting.customerId ? <ActionRow icon={Users} label={`Open ${acting.customerName}`} onPress={() => { const { customerId, customerName } = acting; closeActions(); openCustomer(customerId!, customerName); }} /> : null}
            {acting.canDelete ? <ActionRow icon={Trash2} label="Delete for everyone" danger onPress={() => { remove.reset(); setConfirming(true); }} /> : null}
          </View>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}

const Gap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  fillRow: { flex: 1 },
  pad: { padding: space.screen, gap: space.md },
  body: { paddingHorizontal: space.lg, paddingVertical: space.lg },
  gap: { height: space.md },
  jumpRow: { height: JUMP + space.lg, marginTop: -(JUMP + space.lg), paddingRight: space.lg, alignItems: 'flex-end', zIndex: 1 },
  jump: { width: JUMP, height: JUMP, borderRadius: radius.pill, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  sheet: { gap: space.xs, paddingHorizontal: space.screen, paddingBottom: space.lg },
  buttons: { flexDirection: 'row', gap: space.md, paddingTop: space.md },
});
