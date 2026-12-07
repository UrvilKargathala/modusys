// One lead (L8): the website's lead panel on the phone. Call / WhatsApp, status, owner and lost reason, the details,
// Move to Tickets (at Advance paid; an admin may move it earlier after a confirm), notes and the history.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Phone, Ticket } from 'lucide-react-native';
import { leadLostReasonLabel, leadLostReasons, leadSourceLabel, leadStatuses, leadStatusLabel, leadWantLabel } from '@shared/constants/leads';
import { listUsers } from '../../api/customers';
import { addLeadNote, getLead, moveLeadToTicket, updateLead, type Lead, type LeadPatch } from '../../api/leads';
import { useUser } from '../../auth/AuthProvider';
import { Text } from '../../components/Text';
import { SelectField, TextArea, type Option } from '../../components/form';
import { Button, Card, InfoRow, Notice, Screen, SectionHeader, SkeletonRow } from '../../components/ui';
import { telUrl, whatsappUrl } from '../../lib/customers';
import { formatDate, formatMobile, formatTime } from '../../lib/format';
import { leadColour } from '../../lib/leads';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, space, type } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadDetail'>;

function Action({ icon: Icon, label, url }: { icon: typeof Phone; label: string; url: string | null }) {
  if (!url) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => Linking.openURL(url).catch(() => undefined)} style={({ pressed }) => [styles.action, pressed && styles.dim]}>
      <Icon size={18} color={colors.primary} strokeWidth={1.75} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

export function LeadDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const me = useUser();
  const isAdmin = me.role === 'super-admin' || me.role === 'admin';
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  useLayoutEffect(() => navigation.setOptions({ title: route.params.name || 'Lead' }), [navigation, route.params.name]);

  const lead = useQuery({ queryKey: ['lead', id], queryFn: () => getLead(id) });
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers, staleTime: 5 * 60_000 });

  const refresh = async (l?: Lead) => {
    if (l) qc.setQueryData(['lead', id], (old: Lead | undefined) => ({ ...l, events: old?.events }));
    await Promise.all([qc.invalidateQueries({ queryKey: ['lead', id] }), qc.invalidateQueries({ queryKey: ['leads'] })]);
  };
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Could not save.');

  const update = useMutation({ mutationFn: (p: LeadPatch) => updateLead(id, p), onSuccess: refresh, onError });
  const addNote = useMutation({ mutationFn: (t: string) => addLeadNote(id, t), onSuccess: async () => { setNote(''); await refresh(); }, onError });
  const move = useMutation({
    mutationFn: () => moveLeadToTicket(id),
    onSuccess: async (r) => {
      await refresh();
      await qc.invalidateQueries({ queryKey: ['customers'] });
      navigation.navigate('CustomerDetail', { id: r.customerId, name: lead.data?.name ?? '' });
    },
    onError,
  });

  const userName = (uid: string | null) => users.data?.find((u) => u.id === uid)?.name ?? null;
  const ownerOptions = useMemo<Option[]>(
    () => [{ key: '', label: 'No owner' }, ...(users.data ?? []).filter((u) => u.status !== 'inactive' || u.id === lead.data?.ownerId).map((u) => ({ key: u.id, label: u.name }))],
    [users.data, lead.data?.ownerId],
  );

  if (lead.isPending) return <Screen><SkeletonRow /><SkeletonRow /><SkeletonRow /></Screen>;
  if (!lead.data) return <Screen><Notice text={lead.error instanceof Error ? lead.error.message : 'Could not load the lead.'} /></Screen>;
  const l = lead.data;
  const c = leadColour(l.status);

  const askMove = () => {
    const go = () => { setError(null); move.mutate(); };
    if (l.status === 'advance-paid') return go();
    Alert.alert('Move to Tickets before Advance paid?', 'Leads normally move to Tickets once the advance is paid. Move this one now anyway?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Move now', onPress: go },
    ]);
  };

  return (
    <Screen refreshing={lead.isRefetching} onRefresh={() => lead.refetch()}>
      {error ? <Notice text={error} /> : null}
      <Card>
        <View style={styles.head}>
          <Text style={[type.heading, styles.flex]}>{l.name || formatMobile(l.phone) || l.email || 'Unknown'}</Text>
          <View style={[styles.badge, { backgroundColor: c.bg }]}><Text style={[styles.badgeText, { color: c.color }]}>{leadStatusLabel(l.status)}</Text></View>
        </View>
        <Text style={type.small}>{leadSourceLabel(l.source)} · received {formatDate(l.receivedAt)} {formatTime(l.receivedAt)}{l.repeatCount ? ` · contacted us ${l.repeatCount + 1} times` : ''}</Text>
        <View style={styles.actions}>
          <Action icon={Phone} label="Call" url={telUrl(l.phone)} />
          <Action icon={MessageCircle} label="WhatsApp" url={whatsappUrl(l.phone)} />
        </View>
      </Card>

      <Card>
        <SelectField label="Status" value={l.status} options={leadStatuses.map((s) => ({ key: s.key, label: s.label }))} onChange={(v) => { setError(null); update.mutate({ status: v }); }} />
        {l.status === 'lost' ? (
          <SelectField label="Lost reason" placeholder="Pick a reason" value={l.lostReason} options={leadLostReasons} onChange={(v) => update.mutate({ lostReason: v })} />
        ) : null}
        <SelectField label="Owner" value={l.ownerId ?? ''} options={ownerOptions} onChange={(v) => update.mutate({ ownerId: v || null })} />
        {l.customerId ? (
          <Button label="Open ticket" variant="secondary" onPress={() => navigation.navigate('CustomerDetail', { id: l.customerId!, name: l.name })} />
        ) : l.status === 'advance-paid' || isAdmin ? (
          <Button label="Move to Tickets" onPress={askMove} loading={move.isPending} />
        ) : (
          <Text style={type.small}>Moves to Tickets once the advance is paid.</Text>
        )}
      </Card>

      <Card>
        <InfoRow label="Phone" value={l.phone ? formatMobile(l.phone) : null} empty="Phone missing" />
        <InfoRow label="Email" value={l.email} />
        <InfoRow label="Area" value={l.area} />
        <InfoRow label="What they want" value={l.wants.map(leadWantLabel).join(', ')} />
        {l.status === 'lost' && l.lostReason ? <InfoRow label="Lost reason" value={leadLostReasonLabel(l.lostReason)} /> : null}
        {l.message ? <Text style={[type.body, styles.message]}>{l.message}</Text> : null}
      </Card>

      <SectionHeader title="Notes & history" />
      <Card>
        <TextArea label="Add a note (only the team sees it)" value={note} onChangeText={setNote} autoCapitalize="sentences" />
        <Button label="Add note" variant="secondary" disabled={!note.trim()} loading={addNote.isPending} onPress={() => { setError(null); addNote.mutate(note.trim()); }} />
      </Card>
      {(l.events ?? []).map((e) => (
        <View key={e.id} style={styles.event}>
          <Text style={type.small}>{formatDate(e.createdAt)} {formatTime(e.createdAt)}{e.userId && userName(e.userId) ? ` · ${userName(e.userId)}` : ''}</Text>
          <Text style={type.body}>{e.text || (e.toStatus ? `${leadStatusLabel(e.fromStatus)} → ${leadStatusLabel(e.toStatus)}` : e.kind)}</Text>
        </View>
      ))}
      {l.customerId ? <View style={styles.inTickets}><Ticket size={14} color={colors.success} /><Text style={[type.small, { color: colors.success }]}>In Tickets</Text></View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  badge: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, height: 44, borderRadius: radius.md, backgroundColor: colors.primaryTint },
  actionText: { ...type.label, color: colors.primary },
  message: { marginTop: space.sm },
  event: { paddingHorizontal: space.xs, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 2 },
  inTickets: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dim: { opacity: 0.7 },
});
