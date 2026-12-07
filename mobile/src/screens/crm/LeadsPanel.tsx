// CRM > Leads (L8, docs/LEADS_PLAN.md): the website's Leads board on the phone. Search, a status filter, then one card
// per lead (newest activity first). Tap a card to open the lead; + in the title opens Quick add.
import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { Clock, Inbox, MapPin, Phone, PhoneOff, Repeat, Ticket } from 'lucide-react-native';
import { leadSourceLabel, leadStatuses, leadWantLabel } from '@shared/constants/leads';
import { listLeads, type Lead } from '../../api/leads';
import { Text } from '../../components/Text';
import { Glass } from '../../components/glass';
import { Chips, EmptyState, Notice, SearchField, SkeletonRow, useTabBarSpace } from '../../components/ui';
import { telUrl } from '../../lib/customers';
import { formatDate } from '../../lib/format';
import { isStaleLead, leadColour, matchesLead } from '../../lib/leads';
import { usePullRefresh } from '../../lib/usePullRefresh';
import { useTabBarScroll } from '../../navigation/tabBarScroll';
import type { RootStackParamList } from '../../navigation/types';
import { colors, fonts, radius, space, type } from '../../theme/tokens';
import { useUserNames } from '../tasks/taskParts';

const ALL = 'all';

export function useLeads() {
  // Refreshed every minute while open, as the website polls, so new website leads show up.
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

export function LeadsPanel() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const leads = useLeads();
  const userName = useUserNames();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const { refreshing, onRefresh } = usePullRefresh(() => leads.refetch());
  const bottomSpace = useTabBarSpace();
  const onTabScroll = useTabBarScroll();

  const all = useMemo(() => leads.data ?? [], [leads.data]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of all) m.set(l.status, (m.get(l.status) ?? 0) + 1);
    return m;
  }, [all]);
  const shown = useMemo(() => all.filter((l) => (status === ALL || l.status === status) && matchesLead(l, q)), [all, status, q]);
  const options = useMemo(
    () => [{ key: ALL, label: 'All', count: all.length }, ...leadStatuses.map((s) => ({ key: s.key as string, label: s.label, count: counts.get(s.key) ?? 0 }))],
    [all.length, counts],
  );

  return (
    <View style={styles.fill}>
      <View style={styles.tools}>
        <SearchField value={q} onChangeText={setQ} placeholder="Search name, phone, area" />
        <Chips options={options} value={status} onChange={setStatus} />
      </View>
      {leads.isError ? <View style={styles.pad}><Notice text={leads.error instanceof Error ? leads.error.message : 'Could not load leads.'} /></View> : null}
      {leads.isPending ? (
        <View style={styles.pad}><SkeletonRow /><SkeletonRow /><SkeletonRow /></View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => (
            <LeadCard lead={item} owner={item.ownerId ? userName(item.ownerId) : null} onOpen={() => nav.navigate('LeadDetail', { id: item.id, name: item.name || item.phone })} />
          )}
          contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
          ListEmptyComponent={<EmptyState icon={Inbox} title={all.length ? 'No leads match' : 'No leads yet'} text={all.length ? undefined : 'Tap + to add a call, WhatsApp or walk-in.'} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          onScroll={onTabScroll}
          scrollEventThrottle={16}
        />
      )}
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
  dim: { opacity: 0.7 },
});
