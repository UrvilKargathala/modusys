// Customer detail (M4, design v2 Prompt 6): header with Call / WhatsApp /
// Directions / Email, then Overview · Notes · Photos. Overview shows the same
// fields as the web's customer panel; Notes is the customer's chat from the
// web with a composer pinned above the keyboard; Photos is the customer's gallery.
// Admins (the roles that see Quotes on the web) also get the customer's quotes on Overview (M5),
// read-only: a quote opens on the web.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, ListPlus, Mail, MessageSquareText, Navigation, Pencil, Phone } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { fullName } from '@shared/mock/architects';
import { listCustomerQuotes } from '../../api/business';
import { changeStage, deleteCustomer, getCustomer, setStageDone, listArchitects, listCustomers, listUsers, type Customer } from '../../api/customers';
import { listMedia } from '../../api/media';
import { deleteMessage, editMessage, forwardMessage, listMessages, markNotesRead, reactToMessage, toggleStar, type Message } from '../../api/messages';
import { useUser } from '../../auth/AuthProvider';
import { Avatar, Button, Card, Chips, EmptyState, InfoRow, Notice, SearchField, SectionHeader, Segmented, Sheet, Skeleton, SkeletonRow, StageBadge } from '../../components/ui';
import { fullAddress, mapsUrl, telUrl } from '../../lib/customers';
import { formatDate, formatInrShort, formatMobile } from '../../lib/format';
import { stageOrFallback } from '../../lib/stages';
import { usePullRefresh } from '../../lib/usePullRefresh';
import { canSee } from '../../navigation/access';
import { GlassBackdrop } from '../../components/glass';
import type { RootStackParamList } from '../../navigation/types';
import { QuoteRow } from '../business/parts';
import { colors, space, touch, type } from '../../theme/tokens';
import { OptionSheet } from '../../components/form';
import { ChatComposer } from './ChatComposer';
import { MessageActions, type MessageAction } from './MessageActions';
import { EditMessageSheet, ForwardSheet, MessageInfoSheet } from './MessageSheets';
import { NotesList, snippet } from './Notes';
import { Photos } from './Photos';
import { useStages } from './useStages';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerDetail'>;
type Tab = 'overview' | 'notes' | 'photos';

/** A round action under the customer card: opens a link (call, WhatsApp...) or runs `onPress` (Add task). */
function Action({ icon: Icon, label, url, onPress }: { icon: LucideIcon; label: string; url?: string | null; onPress?: () => void }) {
  const off = !url && !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => (onPress ? onPress() : url && Linking.openURL(url).catch(() => undefined))}
      style={({ pressed }) => [styles.action, off && styles.off, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>
        <Icon size={20} color={colors.primary} strokeWidth={1.5} />
      </View>
      <Text style={type.small}>{label}</Text>
    </Pressable>
  );
}

function Overview({ customer }: { customer: Customer }) {
  const architects = useQuery({
    queryKey: ['architects'],
    queryFn: listArchitects,
    enabled: !!customer.architectId,
    staleTime: 5 * 60_000,
  });
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers, enabled: !!customer.siteManagerId, staleTime: 5 * 60_000 });
  const architect = architects.data?.find((a) => a.id === customer.architectId);
  // An architect added since the list was saved (on another phone or on the website): fetch the list again once,
  // instead of showing "Not associated" for up to 5 minutes.
  const missingArchitect = !!customer.architectId && architects.isSuccess && !architect;
  const refetchArchitects = architects.refetch;
  const refetchedFor = useRef<string | null>(null);
  useEffect(() => {
    if (missingArchitect && refetchedFor.current !== customer.architectId) {
      refetchedFor.current = customer.architectId;
      refetchArchitects().catch(() => undefined);
    }
  }, [missingArchitect, customer.architectId, refetchArchitects]);
  const siteManager = users.data?.find((u) => u.id === customer.siteManagerId);
  const birthday = [customer.birthdayDay, customer.birthdayMonth].filter(Boolean).join(' ');

  return (
    <>
      <Card style={styles.info}>
        <InfoRow
          label="Mobile"
          value={customer.mobile ? formatMobile(customer.mobile) : ''}
          empty="Not added"
          onPress={() => { const url = telUrl(customer.mobile); if (url) Linking.openURL(url).catch(() => undefined); }}
        />
        <InfoRow label="Email" value={customer.email} empty="Not added" />
        <InfoRow label="Address" value={fullAddress(customer)} empty="Not added" />
        <InfoRow label="GST No" value={customer.gst} />
        <InfoRow label="Birthday" value={birthday} />
      </Card>
      <Card style={styles.info}>
        <InfoRow
          label="Architect"
          value={architect ? fullName(architect) : customer.architectId && architects.isLoading ? 'Loading…' : ''}
          empty="Not associated"
        />
        <InfoRow
          label="Site manager"
          value={siteManager?.name ?? (customer.siteManagerId && users.isLoading ? 'Loading…' : '')}
          empty="Not assigned"
        />
        <InfoRow label="Final offer" value={customer.finalOfferLakh ? formatInrShort(customer.finalOfferLakh * 1e5) : ''} />
        <InfoRow label="In stage" value={`${customer.daysInStage} day${customer.daysInStage === 1 ? '' : 's'}`} />
        <InfoRow label="Last activity" value={formatDate(customer.lastActivity)} />
        <InfoRow label="Added" value={formatDate(customer.createdAt)} />
      </Card>
      <CustomerQuotes customerId={customer.id} />
    </>
  );
}

/** Super admin only, as the website: asks once, then hides the customer for everyone (the server keeps the row). */
function DeleteCustomer({ customer, onDeleted }: { customer: Customer; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const remove = useMutation({ mutationFn: () => deleteCustomer(customer.id), onSuccess: onDeleted });
  return (
    <>
      <Button label="Delete customer" variant="text" onPress={() => setAsking(true)} />
      <Sheet visible={asking} onClose={() => setAsking(false)}>
        <View style={styles.confirm}>
          <Text style={type.heading}>Delete {customer.name}?</Text>
          <Text style={type.body}>The customer, with their chat, photos and tasks, disappears from the website and the app for everyone.</Text>
          {remove.error ? <Notice text={(remove.error as Error).message} /> : null}
          <View style={styles.confirmButtons}>
            <View style={styles.flex}><Button label="Cancel" variant="secondary" onPress={() => setAsking(false)} /></View>
            <View style={styles.flex}><Button label="Delete" variant="danger" onPress={() => remove.mutate()} loading={remove.isPending} /></View>
          </View>
        </View>
      </Sheet>
    </>
  );
}

// The customer's quotes with their Final Offer Price, for admins only (staff don't see Quotes, same as the web nav).
function CustomerQuotes({ customerId }: { customerId: string }) {
  const user = useUser();
  const allowed = canSee('QuoteFigures', user.role);
  const quotes = useQuery({ queryKey: ['quotes', 'customer', customerId], queryFn: () => listCustomerQuotes(customerId), enabled: allowed });
  if (!allowed) return null;
  const list = quotes.data ?? [];
  return (
    <View style={styles.quotes}>
      <SectionHeader title={quotes.data ? `Quotes (${list.length})` : 'Quotes'} />
      {quotes.error ? <Notice text={(quotes.error as Error).message} /> : null}
      <Card style={styles.quoteRows}>
        {quotes.isLoading ? (
          <SkeletonRow />
        ) : list.length === 0 ? (
          <Text style={[type.small, styles.noQuotes]}>No quotes for this customer yet.</Text>
        ) : (
          list.map((q) => (
            <QuoteRow key={q.id} quote={q} showCustomer={false} />
          ))
        )}
      </Card>
    </View>
  );
}

function EditButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Edit customer" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.edit, pressed && styles.dim]}>
      <Pencil size={20} color={colors.primary} strokeWidth={1.75} />
    </Pressable>
  );
}

export function CustomerDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;

  const user = useUser();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [stageOpen, setStageOpen] = useState(false);
  const stages = useStages();
  const customer = useQuery({
    queryKey: ['customer', id],
    queryFn: () => getCustomer(id),
    // Show the row from the list straight away while the fresh copy loads.
    initialData: () => queryClient.getQueryData<Customer[]>(['customers'])?.find((c) => c.id === id),
    initialDataUpdatedAt: () => queryClient.getQueryState(['customers'])?.dataUpdatedAt,
  });
  const c = customer.data;
  const address = c ? fullAddress(c) : '';

  // Notes: the chat thread, refreshed every 15 s while the tab is open; opening it marks it read.
  // Photos: the customer's gallery, loaded when the tab opens.
  const photosOpen = tab === 'photos';
  const media = useQuery({ queryKey: ['media', id], queryFn: () => listMedia(id), enabled: photosOpen });

  const notesOpen = tab === 'notes';
  const messages = useQuery({
    queryKey: ['messages', id],
    queryFn: () => listMessages(id),
    enabled: notesOpen,
    refetchInterval: notesOpen ? 15_000 : false,
  });
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers, enabled: notesOpen, staleTime: 5 * 60_000 });
  useEffect(() => {
    if (notesOpen) markNotesRead(id).catch(() => undefined);
  }, [notesOpen, id]);
  const nameOf = (userId: string | null) => users.data?.find((u) => u.id === userId)?.name ?? 'Team member';

  // Long-press a message: react, reply, copy, star, delete (MessageActions). Reactions and stars show at once.
  const [acting, setActing] = useState<Message | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const putMessage = (m: Message) =>
    queryClient.setQueryData<Message[]>(['messages', id], (list) => list?.map((x) => (x.id === m.id ? m : x)));
  const act = useMutation({
    mutationFn: async ({ m, a }: { m: Message; a: MessageAction }) => {
      if (a.kind === 'react') return putMessage(await reactToMessage(id, m.id, a.emoji));
      if (a.kind === 'star') return putMessage(await toggleStar(id, m.id));
      if (a.kind === 'delete') {
        await deleteMessage(id, m.id, a.scope);
        queryClient.setQueryData<Message[]>(['messages', id], (list) => list?.filter((x) => x.id !== m.id));
      }
    },
    onMutate: () => setChatError(null),
    onError: (e) => setChatError(e instanceof Error ? e.message : "Couldn't do that. Try again."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['messages', id] }),
  });
  // Edit / Forward / Info open their own sheet (MessageSheets.tsx).
  const [editing, setEditing] = useState<Message | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const [inspecting, setInspecting] = useState<Message | null>(null);
  const allCustomers = useQuery({ queryKey: ['customers'], queryFn: listCustomers, enabled: !!forwarding, staleTime: 5 * 60_000 });
  const edit = useMutation({
    mutationFn: ({ m, text }: { m: Message; text: string }) => editMessage(id, m.id, text),
    onSuccess: (m) => {
      putMessage(m);
      setEditing(null);
    },
  });
  const forward = useMutation({
    mutationFn: ({ m, ids }: { m: Message; ids: string[] }) => forwardMessage(id, m.id, ids),
    onSuccess: () => setForwarding(null),
  });
  const onAction = (m: Message, a: MessageAction) => {
    if (a.kind === 'reply') setReplyTo(m);
    else if (a.kind === 'edit') { edit.reset(); setEditing(m); }
    else if (a.kind === 'forward') { forward.reset(); setForwarding(m); }
    else if (a.kind === 'info') setInspecting(m);
    else act.mutate({ m, a });
  };

  // Search in the chat and Starred only, as the website's chat header.
  const [chatQuery, setChatQuery] = useState('');
  const [chatView, setChatView] = useState<'all' | 'starred'>('all');
  const shownMessages = useMemo(() => {
    const q = chatQuery.trim().toLowerCase();
    return (messages.data ?? []).filter(
      (m) => (chatView === 'all' || m.starred) && (!q || (m.text ?? '').toLowerCase().includes(q) || (m.pdfName ?? '').toLowerCase().includes(q)),
    );
  }, [messages.data, chatQuery, chatView]);
  const filtering = chatView === 'starred' || !!chatQuery.trim();

  // Change stage: anyone signed in, as on the website's Pipeline board. The Notes get "Stage changed to …" too.
  const stage = useMutation({
    mutationFn: (key: string) => changeStage(id, key, stageOrFallback(stages.byKey, key).label),
    onSuccess: (updated) => {
      queryClient.setQueryData(['customer', id], updated);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: ['messages', id] }),
      ]);
    },
  });

  // Stage done: the website card's tick for the current stage.
  const stageDone = !!c && (c.completedStages ?? []).includes(c.stage);
  const tick = useMutation({
    mutationFn: (done: boolean) => setStageDone(c!, done),
    onSuccess: (updated) => {
      queryClient.setQueryData(['customer', id], updated);
      return queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });

  const pull = usePullRefresh(() =>
    Promise.all([customer.refetch(), notesOpen ? messages.refetch() : null, photosOpen ? media.refetch() : null]),
  );

  // Keep the newest note in view: jump to the bottom when the notes load or one is added.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const noteCount = messages.data?.length ?? 0;
  useEffect(() => {
    if (notesOpen && noteCount) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: false }));
  }, [notesOpen, noteCount]);
  // Opening the keyboard in the chat shrinks the page; on a small phone (iPhone SE) the customer card then fills all
  // of it. Scroll to the newest messages so you see what you're replying to (M7 test pass, 24/11/2026).
  // The keyboard event comes before the page has shrunk, so the jump happens on the ScrollView's next layout.
  const keyboardJump = useRef(false);
  useEffect(() => {
    if (!notesOpen) return;
    const show = Keyboard.addListener('keyboardDidShow', () => {
      keyboardJump.current = true;
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardJump.current = false;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [notesOpen]);

  // The keyboard lifts the composer by however far this screen starts below the top of the window (the header).
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [topOffset, setTopOffset] = useState(0);

  return (
    <SafeAreaView style={styles.fill} edges={['left', 'right', 'bottom']}>
      <GlassBackdrop />
      <View
        ref={rootRef}
        style={styles.fill}
        onLayout={() => rootRef.current?.measureInWindow((_x, y) => setTopOffset(y))}
      >
        {/* Padding on both platforms: with edge-to-edge on (android/gradle.properties), Android's
            adjustResize no longer shrinks the window, so the keyboard would cover the composer. */}
        <KeyboardAvoidingView style={styles.fill} behavior="padding" keyboardVerticalOffset={topOffset}>
          <ScrollView
            ref={scrollRef}
            onLayout={() => {
              if (notesOpen && keyboardJump.current) scrollRef.current?.scrollToEnd({ animated: true });
            }}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={pull.refreshing}
                onRefresh={pull.onRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
          >
            {customer.error ? <Notice text={(customer.error as Error).message} /> : null}
            {stage.error ? <Notice text={`Stage not changed: ${(stage.error as Error).message}`} /> : null}

            <Card style={styles.head}>
              {c ? (
                <>
                  <Avatar name={c.name} size={64} />
                  <View style={styles.headText}>
                    <Text style={styles.headName} accessibilityRole="header">{c.name}</Text>
                    {[c.customerCode, c.city].filter(Boolean).length ? (
                      <Text style={type.small}>{[c.customerCode, c.city].filter(Boolean).join(' · ')}</Text>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Stage: ${stageOrFallback(stages.byKey, c.stage).label}. Change stage`}
                      onPress={() => setStageOpen(true)}
                      disabled={stage.isPending}
                      style={({ pressed }) => [styles.stageButton, (pressed || stage.isPending) && styles.dim]}
                    >
                      {/* The badge keeps itself to the top left; this wrapper lets the chevron centre beside it. */}
                      <View>
                        <StageBadge stage={stageOrFallback(stages.byKey, stage.isPending && stage.variables ? stage.variables : c.stage)} />
                      </View>
                      <ChevronDown size={16} color={colors.textSecondary} strokeWidth={1.5} />
                    </Pressable>
                    {/* The website card's tick: this stage is done (shared with the website). */}
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: stageDone }}
                      onPress={() => tick.mutate(!stageDone)}
                      disabled={tick.isPending}
                      hitSlop={6}
                      style={({ pressed }) => [styles.doneRow, (pressed || tick.isPending) && styles.dim]}
                    >
                      <View style={[styles.doneBox, stageDone && styles.doneBoxOn]}>
                        {stageDone ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}
                      </View>
                      <Text style={[type.small, stageDone && styles.doneText]}>{stageDone ? 'Stage done' : 'Mark stage done'}</Text>
                    </Pressable>
                    <OptionSheet
                      visible={stageOpen}
                      onClose={() => setStageOpen(false)}
                      title="Move to stage"
                      value={c.stage}
                      options={stages.active.map((s) => ({ key: s.key, label: s.label }))}
                      onPick={(key) => { if (key !== c.stage) stage.mutate(key); }}
                    />
                  </View>
                  {/* Edit: the same form as Add customer, filled in. */}
                  <EditButton onPress={() => navigation.navigate('CustomerForm', { id })} />
                </>
              ) : (
                <>
                  <Skeleton width={64} height={64} round />
                  <View style={styles.headText}>
                    <Skeleton width="70%" height={20} />
                    <Skeleton width="40%" height={14} />
                  </View>
                </>
              )}
            </Card>

            <View style={styles.actions}>
              <Action icon={Phone} label="Call" url={c ? telUrl(c.mobile) : null} />
              <Action icon={Navigation} label="Directions" url={mapsUrl(address)} />
              <Action icon={Mail} label="Email" url={c?.email ? `mailto:${c.email}` : null} />
              <Action icon={ListPlus} label="Add task" onPress={() => navigation.navigate('TaskForm', { customerId: id })} />
            </View>

            <Segmented<Tab>
              options={[
                { key: 'overview', label: 'Overview' },
                { key: 'notes', label: 'Chat' },
                { key: 'photos', label: 'Photos' },
              ]}
              value={tab}
              onChange={setTab}
            />

            {tab === 'overview' && c ? <Overview customer={c} /> : null}
            {tab === 'overview' && c && user.role === 'super-admin' ? (
              <DeleteCustomer
                customer={c}
                onDeleted={() => {
                  queryClient.invalidateQueries({ queryKey: ['customers'] });
                  navigation.goBack();
                }}
              />
            ) : null}
            {notesOpen ? (
              messages.isLoading ? (
                <Card style={styles.info}>
                  <SkeletonRow />
                  <SkeletonRow />
                </Card>
              ) : messages.error ? (
                <Notice text={(messages.error as Error).message} />
              ) : noteCount === 0 ? (
                <Card>
                  <EmptyState icon={MessageSquareText} title="No messages yet" text="Write the first one below. The team sees it in this customer's chat on the website." />
                </Card>
              ) : (
                <>
                  <SearchField value={chatQuery} onChangeText={setChatQuery} placeholder="Search in this chat" />
                  <Chips options={[{ key: 'all' as const, label: 'All' }, { key: 'starred' as const, label: 'Starred' }]} value={chatView} onChange={setChatView} />
                  {chatError ? <Notice text={chatError} /> : null}
                  {filtering && shownMessages.length === 0 ? (
                    <Text style={type.small}>{chatView === 'starred' ? 'No starred messages match.' : 'No messages match.'}</Text>
                  ) : (
                    <NotesList messages={shownMessages} myId={user.id} nameOf={nameOf} onLongPress={setActing} />
                  )}
                </>
              )
            ) : null}
            {photosOpen ? (
              media.isLoading ? (
                <Card style={styles.info}>
                  <SkeletonRow />
                  <SkeletonRow />
                </Card>
              ) : media.error ? (
                <Notice text={(media.error as Error).message} />
              ) : (
                <Photos customerId={id} media={media.data ?? []} onUploaded={() => media.refetch()} />
              )
            ) : null}
          </ScrollView>
          {notesOpen ? (
            <ChatComposer
              customerId={id}
              myId={user.id}
              users={users.data ?? []}
              onSent={() => queryClient.invalidateQueries({ queryKey: ['messages', id] })}
              replyTo={replyTo ? { id: replyTo.id, who: replyTo.senderId === user.id ? 'yourself' : nameOf(replyTo.senderId), snippet: snippet(replyTo) } : null}
              onCancelReply={() => setReplyTo(null)}
            />
          ) : null}
          <EditMessageSheet
            message={editing}
            onClose={() => setEditing(null)}
            onSave={(text) => editing && edit.mutate({ m: editing, text })}
            saving={edit.isPending}
            error={edit.error ? (edit.error as Error).message : null}
          />
          <ForwardSheet
            message={forwarding}
            customers={allCustomers.data ?? []}
            currentId={id}
            onClose={() => setForwarding(null)}
            onForward={(ids) => forwarding && forward.mutate({ m: forwarding, ids })}
            sending={forward.isPending}
            error={forward.error ? (forward.error as Error).message : null}
          />
          <MessageInfoSheet message={inspecting} customerId={id} users={users.data ?? []} onClose={() => setInspecting(null)} />
          <MessageActions
            canEdit={!!acting && acting.senderId === user.id && acting.kind === 'chat' && !!acting.text}
            message={acting}
            // The sender or a super admin, as the website (the server checks too).
            canDeleteForEveryone={!!acting && (acting.senderId === user.id || user.role === 'super-admin')}
            onClose={() => setActing(null)}
            onAction={onAction}
          />
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  body: { padding: space.screen, gap: space.screen, paddingBottom: space.xl },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  headText: { flex: 1, gap: space.xs, alignItems: 'flex-start' },
  stageButton: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touch, paddingRight: space.sm },
  dim: { opacity: 0.6 },
  flex: { flex: 1 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', minHeight: touch, paddingRight: space.sm },
  doneBox: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: colors.placeholder, alignItems: 'center', justifyContent: 'center' },
  doneBoxOn: { backgroundColor: colors.success, borderColor: colors.success },
  doneText: { color: colors.success, fontWeight: '600' },
  confirm: { gap: space.md, paddingHorizontal: space.screen, paddingBottom: space.lg },
  confirmButtons: { flexDirection: 'row', gap: space.md },
  edit: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  headName: { ...type.heading, fontSize: 20 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { flex: 1, alignItems: 'center', gap: space.xs, minHeight: touch },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: { gap: space.sm },
  quotes: { gap: space.md },
  quoteRows: { paddingVertical: space.xs },
  noQuotes: { paddingVertical: space.sm },
});
