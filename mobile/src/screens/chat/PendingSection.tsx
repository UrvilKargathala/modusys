import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused, useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CheckCircle2 } from 'lucide-react-native';
import { Text } from '../../components/Text';
import { Card, Notice, SectionHeader, SkeletonRow } from '../../components/ui';
import { pendingWork } from '../../lib/chat';
import type { RootStackParamList, TabParamList } from '../../navigation/types';
import { colors, space, type } from '../../theme/tokens';
import { useUserNames } from '../tasks/taskParts';
import { usePendingWork } from './hooks';
import { PendingRow, WorkSheet } from './work';

const SHOWN = 3;

type Nav = CompositeNavigationProp<BottomTabNavigationProp<TabParamList>, NativeStackNavigationProp<RootStackParamList>>;

export function PendingSection() {
  const nav = useNavigation<Nav>();
  const pending = usePendingWork(useIsFocused());
  const userName = useUserNames();
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = pendingWork(pending.data ?? []);
  const nameOf = (id: string | null) => (id && userName(id)) || 'Team member';

  return (
    <View style={styles.section}>
      <SectionHeader title={cards.length ? `Pending work (${cards.length})` : 'Pending work'} action="Show all" onAction={() => nav.navigate('Crm', { tab: 'chat', pending: true })} />
      {pending.isLoading ? (
        <Card><SkeletonRow /></Card>
      ) : pending.error && !pending.data ? (
        <Notice text={(pending.error as Error).message} />
      ) : cards.length === 0 ? (
        <Card style={styles.quiet}>
          <CheckCircle2 size={20} color={colors.success} strokeWidth={1.5} />
          <Text style={[type.body, styles.muted]}>Nothing is pending.</Text>
        </Card>
      ) : (
        cards.slice(0, SHOWN).map((c) => <PendingRow key={c.id} card={c} nameOf={nameOf} onOpen={() => setOpenId(c.id)} />)
      )}
      <WorkSheet
        card={cards.find((c) => c.id === openId) ?? null}
        nameOf={nameOf}
        onClose={() => setOpenId(null)}
        onOpenChat={(id, name) => {
          setOpenId(null);
          nav.navigate('CustomerDetail', { id, name, chat: 'team' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm + 2 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  muted: { flex: 1, color: colors.textSecondary },
});
