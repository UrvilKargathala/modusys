// Quick add lead (L4 on the phone, L8): where from, phone, name, what they want, area, message. Received now.
// If the number already has an open lead, saving adds a repeat contact to it (the server does the same check).
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Repeat } from 'lucide-react-native';
import { leadPhoneKey, leadSourceLabel, leadStatusLabel, leadWants } from '@shared/constants/leads';
import { listLeads, quickAddLead } from '../../api/leads';
import { Text } from '../../components/Text';
import { FormScreen, TextArea } from '../../components/form';
import { Button, Card, Notice, TextField } from '../../components/ui';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, space, type } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'LeadQuickAdd'>;

const SOURCES = ['phone-call', 'whatsapp', 'instagram', 'google-profile', 'walk-in', 'other'];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      {on ? <Check size={14} color={colors.primary} strokeWidth={2.5} /> : null}
      <Text style={[type.label, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function LeadQuickAddScreen({ navigation }: Props) {
  const qc = useQueryClient();
  const leads = useQuery({ queryKey: ['leads'], queryFn: listLeads });
  const [source, setSource] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [wants, setWants] = useState<string[]>([]);
  const [area, setArea] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const key = leadPhoneKey(phone);
  const existing = useMemo(() => (key ? (leads.data ?? []).find((l) => l.phoneKey === key && l.status !== 'lost') : undefined), [leads.data, key]);

  const save = useMutation({
    mutationFn: () =>
      quickAddLead({ source, phone, name, area, wants, message, receivedAt: new Date().toISOString(), mergeIntoId: existing?.id }),
    onSuccess: async ({ lead }) => {
      await qc.invalidateQueries({ queryKey: ['leads'] });
      navigation.replace('LeadDetail', { id: lead.id, name: lead.name || lead.phone });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Could not save the lead.'),
  });

  const submit = () => {
    setError(null);
    if (!source) return setError('Pick where the lead came from.');
    if (phone.replace(/\D/g, '').length < 10) return setError('Enter the 10-digit phone number.');
    save.mutate();
  };

  return (
    <FormScreen footer={<Button label={existing ? 'Add to this lead' : 'Save lead'} onPress={submit} loading={save.isPending} />}>
      {error ? <Notice text={error} /> : null}
      <Card>
        <Text style={type.label}>Where from?</Text>
        <View style={styles.chips}>
          {SOURCES.map((s) => <Chip key={s} label={leadSourceLabel(s)} on={source === s} onPress={() => setSource(s)} />)}
        </View>
      </Card>
      <Card>
        <TextField label="Phone *" placeholder="98765 43210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoFocus />
        {existing ? (
          <View style={styles.existing}>
            <Repeat size={14} color={colors.orange} />
            <Text style={[type.small, styles.existingText]}>
              Existing lead: {existing.name || existing.phone}, {leadStatusLabel(existing.status)}. Saving adds this contact to it.
            </Text>
          </View>
        ) : null}
        <TextField label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
      </Card>
      <Card>
        <Text style={type.label}>What they want</Text>
        <View style={styles.chips}>
          {leadWants.map((w) => {
            const on = wants.includes(w.key);
            return <Chip key={w.key} label={w.label} on={on} onPress={() => setWants(on ? wants.filter((x) => x !== w.key) : [...wants, w.key])} />;
          })}
        </View>
        <TextField label="Area" placeholder="e.g. Bopal, Ahmedabad" value={area} onChangeText={setArea} autoCapitalize="words" />
        <TextArea label="Message" value={message} onChangeText={setMessage} autoCapitalize="sentences" />
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  chipTextOn: { color: colors.primary },
  existing: { flexDirection: 'row', gap: space.xs, alignItems: 'flex-start', padding: space.sm, borderRadius: radius.sm, backgroundColor: colors.orangeTint },
  existingText: { flex: 1, color: colors.orange },
});
