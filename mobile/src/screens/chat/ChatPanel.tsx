import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ListChecks, MessagesSquare, SearchX } from 'lucide-react-native';
import type { ChatPreview } from '@shared/team-chat';
import { listCustomers } from '../../api/customers';
import { useUser } from '../../auth/AuthProvider';
import { Text } from '../../components/Text';
import { Avatar, Card, Chips, EmptyState, Notice, SearchField, SkeletonRow, useTabBarSpace } from '../../components/ui';
import { lastSeen, pendingWork } from '../../lib/chat';
import { usePullRefresh } from '../../lib/usePullRefresh';
import { useTabBarScroll } from '../../navigation/tabBarScroll';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, space, type } from '../../theme/tokens';
import { useUserNames } from '../tasks/taskParts';
import { usePendingWork, useTeamCustomers } from './hooks';
import { PendingRow, WorkSheet } from './work';

export type ChatView = 'chats' | 'pending' | 'mine';

type ChatLine = { id: string; name: string; last?: ChatPreview | null; hint?: string; pending?: number; unread?: number };

function Line({ line, byName, onOpen }: { line: ChatLine; byName: (id: string | null) => string | null; onOpen: () => void }) {
  const by = line.last ? byName(line.last.by)?.split(' ')[0] : null;
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
      {line.id ? <Avatar name={line.name} size={46} /> : <View style={styles.team}><MessagesSquare size={22} color={colors.white} strokeWidth={1.75} /></View>}
      <View style={styles.lineText}>
        <View style={styles.lineTop}>
          <Text style={[type.body, styles.name]} numberOfLines={1}>{line.name}</Text>
          {line.last ? <Text style={type.small}>{lastSeen(line.last.at)}</Text> : null}
        </View>
        <View style={styles.lineTop}>
          <Text style={[type.small, styles.preview]} numberOfLines={1}>{line.last ? `${by ? `${by}: ` : ''}${line.last.text}` : line.hint}</Text>
          {line.unread ? (
            <View style={styles.unread} accessibilityLabel={`${line.unread} new`}><Text style={styles.unreadText}>{line.unread > 99 ? '99+' : line.unread}</Text></View>
          ) : null}
          {line.pending ? (
            <View style={styles.pending} accessibilityLabel={`${line.pending} pending`}>
              <ListChecks size={12} color={colors.warningText} />
              <Text style={styles.pendingText}>{line.pending}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ChatPanel({ view, onView, unread }: { view: ChatView; onView: (view: ChatView) => void; unread: number }) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const focused = useIsFocused();
  const bottomSpace = useTabBarSpace();
  const onScroll = useTabBarScroll();
  const me = useUser();
  const userName = useUserNames();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const chats = view === 'chats';
  const list = useTeamCustomers(focused && chats);
  const work = usePendingWork(focused);
  const q = query.trim().toLowerCase();
  const everyone = useQuery({ queryKey: ['customers'], queryFn: listCustomers, enabled: chats && !!q, staleTime: 5 * 60_000 });
  const pull = usePullRefresh(() => Promise.all([list.refetch(), work.refetch()]));

  const all = useMemo(() => pendingWork(work.data ?? []), [work.data]);
  const mine = useMemo(() => pendingWork(work.data ?? [], { personId: me.id }), [work.data, me.id]);
  const cards = useMemo(() => pendingWork(work.data ?? [], { personId: view === 'mine' ? me.id : undefined, search: query }), [work.data, view, me.id, query]);
  const nameOf = (id: string | null) => (id && userName(id)) || 'Team member';

  const lines = useMemo<ChatLine[]>(() => {
    const active = (list.data?.customers ?? []).filter((c) => c.name.toLowerCase().includes(q));
    if (!q) return [{ id: '', name: 'All team', last: list.data?.last, hint: 'Messages, tasks and services', unread }, ...active];
    const known = new Set(list.data?.customers.map((c) => c.id));
    const quiet = (everyone.data ?? []).filter((c) => !known.has(c.id) && c.name.toLowerCase().includes(q));
    return [...active, ...quiet.map((c) => ({ id: c.id, name: c.name, hint: c.city || 'No messages yet' }))];
  }, [list.data, everyone.data, q, unread]);

  const openChat = (id: string, name: string) => {
    setOpenId(null);
    if (id) nav.navigate('CustomerDetail', { id, name, chat: 'team' });
    else nav.navigate('TeamChat');
  };

  const active = chats ? list : work;
  const listProps = {
    onScroll,
    scrollEventThrottle: 32,
    keyboardShouldPersistTaps: 'handled' as const,
    contentContainerStyle: [styles.body, { paddingBottom: bottomSpace }],
    refreshControl: <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.primary} colors={[colors.primary]} />,
    ListHeaderComponent: active.error ? <Notice text={(active.error as Error).message} /> : undefined,
  };
  const empty = active.isLoading ? (
    <Card><SkeletonRow /><SkeletonRow /><SkeletonRow /></Card>
  ) : active.error ? undefined : q ? (
    <Card><EmptyState icon={SearchX} title="Nothing found" text={chats ? 'No customer has that name.' : 'No pending work matches.'} /></Card>
  ) : (
    <Card><EmptyState icon={CheckCircle2} title="Nothing is pending" text={view === 'mine' ? 'Work given to you shows here until it is done.' : 'Open tasks and services show here until they are done.'} /></Card>
  );

  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <SearchField value={query} onChangeText={setQuery} placeholder={chats ? 'Search customers' : 'Search pending work'} />
        <Chips<ChatView>
          options={[
            { key: 'chats', label: 'Chats' },
            { key: 'pending', label: 'Pending', count: work.data ? all.length : undefined },
            { key: 'mine', label: 'My pending', count: work.data ? mine.length : undefined },
          ]}
          value={view}
          onChange={onView}
        />
      </View>
      {chats ? (
        <FlatList
          {...listProps}
          data={list.isLoading ? [] : lines}
          keyExtractor={(l) => l.id || 'team'}
          renderItem={({ item }) => <Line line={item} byName={(id) => (id ? userName(id) : null)} onOpen={() => openChat(item.id, item.name)} />}
          ItemSeparatorComponent={Separator}
          ListEmptyComponent={empty}
        />
      ) : (
        <FlatList
          {...listProps}
          data={cards}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <PendingRow card={item} nameOf={nameOf} onOpen={() => setOpenId(item.id)} />}
          ItemSeparatorComponent={Gap}
          ListEmptyComponent={empty}
        />
      )}
      <WorkSheet card={all.find((c) => c.id === openId) ?? null} nameOf={nameOf} onClose={() => setOpenId(null)} onOpenChat={openChat} />
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;
const Gap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: space.screen, paddingTop: space.md, gap: space.md, paddingBottom: space.sm },
  body: { paddingHorizontal: space.screen, paddingTop: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  pressed: { opacity: 0.6 },
  team: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, gap: 3 },
  lineTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, fontWeight: '600' },
  preview: { flex: 1, fontSize: 13 },
  unread: { minWidth: 22, borderRadius: radius.pill, backgroundColor: colors.primary, paddingHorizontal: 6, paddingVertical: 2, alignItems: 'center' },
  unreadText: { ...type.small, color: colors.white, fontWeight: '600' },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, backgroundColor: colors.warningTint, paddingHorizontal: 7, paddingVertical: 2 },
  pendingText: { ...type.small, color: colors.warningText, fontWeight: '600' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 46 + space.md },
  gap: { height: space.sm + 2 },
});
