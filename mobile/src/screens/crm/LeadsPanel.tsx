import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Clock, Inbox, MapPin, Phone, PhoneOff, Repeat, Ticket } from 'lucide-react-native';
import { FIRST_TICKET_STAGE, leadStages } from '@shared/constants/pipelineStages';
import { leadSourceLabel, leadStatuses, leadWantLabel } from '@shared/constants/leads';
import { changeStage, listCustomers, type Customer } from '../../api/customers';
import { listLeads, type Lead } from '../../api/leads';
import { Text } from '../../components/Text';
import { Glass } from '../../components/glass';
import { Button, Chips, EmptyState, Notice, SearchField, Sheet, SkeletonRow, StageBadge, useTabBarSpace } from '../../components/ui';
import { matchesCustomer, telUrl } from '../../lib/customers';
import { formatDate } from '../../lib/format';
import { isStaleLead, leadColour, matchesLead } from '../../lib/leads';
import { stageOrFallback, type Stage } from '../../lib/stages';
import { usePullRefresh } from '../../lib/usePullRefresh';
import { useTabBarScroll } from '../../navigation/tabBarScroll';
import type { RootStackParamList } from '../../navigation/types';
import { colors, fonts, radius, space, type } from '../../theme/tokens';
import { useStages } from '../customers/useStages';
import { useUserNames } from '../tasks/taskParts';

const ALL = 'all';

export function useLeads() {
  return useQuery({ queryKey: ['leads'], queryFn: listLeads, refetchInterval: 60_000 });
}

function Flag({ icon: Icon, label, color, bg }: { icon: typeof Clock; label: string; color: string; bg: string }) {
  return (
    <View style={[styles.flag, { backgroundColor: bg }]}>
      <Icon size={11} color={color} strokeWidth={2} />
      <Text style={[styles.flagText, { color }]}>{label}</Text>
    </View>
  );
}

function LeadCard({ lead, owner, onOpen }: { lead: Lead; owner: string | null; onOpen: () => void }) {
  const c = leadColour(lead.status);
  const call = telUrl(lead.phone);
  const stale = isStaleLead(lead);
  return (
    <Glass style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${lead.name || lead.phone}, ${lead.status}`} onPress={onOpen} style={({ pressed }) => [styles.cardInner, pressed && styles.dim]}>
        <View style={[styles.bar, { backgroundColor: c.color }]} />
        <View style={styles.head}>
          <Text style={[type.body, styles.bold, styles.flex, { color: c.color }]} numberOfLines={1}>{lead.name || lead.phone || lead.email || 'Unknown'}</Text>
          {call ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${lead.name || lead.phone}`} hitSlop={8} onPress={() => Linking.openURL(call).catch(() => undefined)} style={styles.call}>
              <Phone size={16} color={colors.primary} strokeWidth={1.75} />
            </Pressable>
          ) : null}
        </View>
        <Text style={type.small} numberOfLines={1}>
          {leadSourceLabel(lead.source)}{lead.wants.length ? ` · ${lead.wants.map(leadWantLabel).join(', ')}` : ''}
        </Text>
        {lead.area ? (
          <View style={styles.row}>
            <MapPin size={12} color={colors.placeholder} strokeWidth={1.75} />
            <Text style={[type.small, styles.flex]} numberOfLines={1}>{lead.area}</Text>
          </View>
        ) : null}
        {lead.repeatCount > 0 || !lead.phone || stale || lead.customerId ? (
          <View style={styles.flags}>
            {lead.repeatCount > 0 ? <Flag icon={Repeat} label="Returned" color={colors.orange} bg={colors.orangeTint} /> : null}
            {!lead.phone ? <Flag icon={PhoneOff} label="Phone missing" color={colors.error} bg={colors.errorTint} /> : null}
            {stale ? <Flag icon={Clock} label="New 24h+" color={colors.error} bg={colors.errorTint} /> : null}
            {lead.customerId ? <Flag icon={Ticket} label="In Tickets" color={colors.success} bg={colors.successTint} /> : null}
          </View>
        ) : null}
        <Text style={type.small} numberOfLines={1}>{formatDate(lead.receivedAt)} · {owner ?? 'No owner'}</Text>
      </Pressable>
    </Glass>
  );
}

function InquiryCard({ customer, stage, onOpen, onMove }: { customer: Customer; stage: Stage; onOpen: () => void; onMove: () => void }) {
  const call = telUrl(customer.mobile);
  const place = customer.address || customer.city;
  return (
    <Glass style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${customer.name}, ${stage.label}`} onPress={onOpen} style={({ pressed }) => [styles.cardInner, pressed && styles.dim]}>
        <View style={[styles.bar, { backgroundColor: stage.color }]} />
        <View style={styles.head}>
          <Text style={[type.body, styles.bold, styles.flex, { color: stage.color }]} numberOfLines={1}>{customer.name}</Text>
          {call ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${customer.name}`} hitSlop={8} onPress={() => Linking.openURL(call).catch(() => undefined)} style={styles.call}>
              <Phone size={16} color={colors.primary} strokeWidth={1.75} />
            </Pressable>
          ) : null}
        </View>
        {place ? (
          <View style={styles.row}>
            <MapPin size={12} color={colors.placeholder} strokeWidth={1.75} />
            <Text style={[type.small, styles.flex]} numberOfLines={1}>{place}</Text>
          </View>
        ) : null}
        <View style={styles.flags}><StageBadge stage={stage} /></View>
        <View style={styles.foot}>
          <Text style={[type.small, styles.flex]} numberOfLines={1}>Last activity {formatDate(customer.lastActivity)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Move ${customer.name} to Tickets`} onPress={onMove} style={({ pressed }) => [styles.move, pressed && styles.dim]}>
            <Text style={styles.moveText}>Move to Tickets</Text>
            <ArrowRight size={14} color={colors.primary} strokeWidth={2} />
          </Pressable>
        </View>
      </Pressable>
    </Glass>
  );
}

type Row = { id: string; lead: Lead; customer?: undefined } | { id: string; customer: Customer; lead?: undefined };

export function LeadsPanel() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const leads = useLeads();
  const customers = useQuery({ queryKey: ['customers'], queryFn: listCustomers });
  const stages = useStages();
  const [moving, setMoving] = useState<Customer | null>(null);
  const userName = useUserNames();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const { refreshing, onRefresh } = usePullRefresh(() => Promise.all([leads.refetch(), customers.refetch()]));
  const bottomSpace = useTabBarSpace();
  const onTabScroll = useTabBarScroll();

  const all = useMemo(() => leads.data ?? [], [leads.data]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of all) m.set(l.status, (m.get(l.status) ?? 0) + 1);
    return m;
  }, [all]);
  const inquiries = useMemo(
    () => leadStages.flatMap((s) => (customers.data ?? []).filter((c) => c.stage === s.key)),
    [customers.data],
  );
  const shown = useMemo<Row[]>(() => {
    const text = q.trim().toLowerCase();
    return [
      ...all.filter((l) => (status === ALL || l.status === status) && matchesLead(l, q)).map((lead) => ({ id: lead.id, lead })),
      ...inquiries
        .filter((c) => (status === ALL || c.stage === status) && (matchesCustomer(c, q) || `${c.address} ${c.email}`.toLowerCase().includes(text)))
        .map((customer) => ({ id: customer.id, customer })),
    ];
  }, [all, inquiries, status, q]);
  const firstTicket = stageOrFallback(stages.byKey, FIRST_TICKET_STAGE);
  const move = useMutation({
    mutationFn: (c: Customer) => changeStage(c.id, FIRST_TICKET_STAGE, firstTicket.label),
    onSuccess: (_r, c) =>
      Promise.all([queryClient.invalidateQueries({ queryKey: ['customers'] }), queryClient.invalidateQueries({ queryKey: ['customer', c.id] }), queryClient.invalidateQueries({ queryKey: ['messages', c.id] })]),
    onSettled: () => setMoving(null),
  });
  const total = all.length + inquiries.length;
  const options = useMemo(
    () => [
      { key: ALL, label: 'All', count: total },
      ...leadStages.map((s) => ({ key: s.key as string, label: s.label, count: inquiries.filter((c) => c.stage === s.key).length })),
      ...leadStatuses.map((s) => ({ key: s.key as string, label: s.label, count: counts.get(s.key) ?? 0 })),
    ],
    [total, inquiries, counts],
  );

  return (
    <View style={styles.fill}>
      <View style={styles.tools}>
        <SearchField value={q} onChangeText={setQ} placeholder="Search name, phone, area" />
        <Chips options={options} value={status} onChange={setStatus} />
      </View>
      {leads.isError ? <View style={styles.pad}><Notice text={leads.error instanceof Error ? leads.error.message : 'Could not load leads.'} /></View> : null}
      {customers.isError ? <View style={styles.pad}><Notice text={customers.error instanceof Error ? customers.error.message : 'Could not load customers.'} /></View> : null}
      {move.error ? <View style={styles.pad}><Notice text={`Not moved: ${(move.error as Error).message}`} /></View> : null}
      {leads.isPending || customers.isPending ? (
        <View style={styles.pad}><SkeletonRow /><SkeletonRow /><SkeletonRow /></View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(r) => r.id}
          renderItem={({ item: { lead, customer } }) =>
            customer ? (
              <InquiryCard customer={customer} stage={stageOrFallback(stages.byKey, customer.stage)} onOpen={() => nav.navigate('CustomerDetail', { id: customer.id, name: customer.name })} onMove={() => { move.reset(); setMoving(customer); }} />
            ) : (
              <LeadCard lead={lead} owner={lead.ownerId ? userName(lead.ownerId) : null} onOpen={() => nav.navigate('LeadDetail', { id: lead.id, name: lead.name || lead.phone })} />
            )
          }
          contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
          ListEmptyComponent={<EmptyState icon={Inbox} title={total ? 'No leads match' : 'No leads yet'} text={total ? undefined : 'Tap + to add a call, WhatsApp or walk-in.'} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          onScroll={onTabScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}
      <Sheet visible={!!moving} onClose={() => { if (!move.isPending) setMoving(null); }}>
        {moving ? (
          <View style={styles.confirm}>
            <Text style={type.heading} accessibilityRole="header">Move {moving.name} to Tickets?</Text>
            <Text style={type.body}>They will show under {firstTicket.label} in Tickets. Quotes, chat and files stay with them.</Text>
            <View style={styles.buttons}>
              <View style={styles.flex}><Button label="Cancel" variant="secondary" disabled={move.isPending} onPress={() => setMoving(null)} /></View>
              <View style={styles.flex}><Button label="Yes, move" loading={move.isPending} onPress={() => move.mutate(moving)} /></View>
            </View>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.screen, paddingTop: space.md, gap: space.sm },
  tools: { paddingHorizontal: space.screen, paddingTop: space.md, gap: space.sm },
  list: { paddingHorizontal: space.screen, paddingTop: space.md, gap: space.sm },
  card: { borderRadius: radius.md, backgroundColor: colors.card, overflow: 'hidden' },
  cardInner: { paddingVertical: space.md, paddingLeft: space.lg, paddingRight: space.md, gap: space.xs },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bold: { fontWeight: '600' },
  call: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryTint },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  flagText: { fontSize: 11, fontWeight: '500', fontFamily: fonts.body },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  move: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44, paddingLeft: space.sm },
  moveText: { ...type.label, color: colors.primary },
  confirm: { gap: space.md, paddingHorizontal: space.screen, paddingBottom: space.lg },
  buttons: { flexDirection: 'row', gap: space.md, paddingTop: space.sm },
  dim: { opacity: 0.7 },
});
