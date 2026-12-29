import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Plus, Search } from 'lucide-react-native';
import { IconButton, Segmented, Title } from '../../components/ui';
import { GlassBackdrop } from '../../components/glass';
import type { RootStackParamList, TabParamList } from '../../navigation/types';
import { colors, space } from '../../theme/tokens';
import { TasksPanel } from '../tasks/TasksPanel';
import { useCrmTasks } from '../tasks/taskParts';
import { TicketsPanel } from './TicketsPanel';
import { ChatPanel, type ChatView } from '../chat/ChatPanel';
import { useTeamUnread } from '../chat/hooks';
import { LeadsPanel, useLeads } from './LeadsPanel';

type CrmTab = 'tickets' | 'leads' | 'tasks' | 'chat';
const titles: Record<CrmTab, string> = { tickets: 'CRM · Tickets', leads: 'CRM · Leads', tasks: 'CRM · Tasks', chat: 'CRM · Team Chat' };

export function CrmScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<TabParamList, 'Crm'>>();
  const [tab, setTab] = useState<CrmTab>(route.params?.tab ?? 'tickets');
  const [chatView, setChatView] = useState<ChatView>(route.params?.pending ? 'pending' : 'chats');
  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
    if (route.params?.pending) setChatView('pending');
  }, [route.params]);
  const unread = useTeamUnread(useIsFocused());
  const tasks = useCrmTasks();
  const pending = useMemo(() => (tasks.data ?? []).filter((t) => !t.completed).length, [tasks.data]);
  const leads = useLeads();
  const newLeads = useMemo(() => (leads.data ?? []).filter((l) => l.status === 'new').length, [leads.data]);

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <GlassBackdrop />
      <View style={styles.head}>
        <Title
          right={
            <View style={styles.titleIcons}>
              {tab === 'tasks' ? <IconButton icon={Search} label="Search" onPress={() => nav.navigate('Search')} /> : null}
              {tab === 'tickets' ? <IconButton icon={Plus} label="New customer" onPress={() => nav.navigate('CustomerForm')} /> : null}
              {tab === 'leads' ? <IconButton icon={Plus} label="Quick add lead" onPress={() => nav.navigate('LeadQuickAdd')} /> : null}
              {tab === 'tasks' ? <IconButton icon={Plus} label="Create task" onPress={() => nav.navigate('TaskForm')} /> : null}
            </View>
          }
        >
          {titles[tab]}
        </Title>
        <Segmented<CrmTab>
          options={[
            { key: 'tickets', label: 'Tickets' },
            { key: 'leads', label: newLeads ? `Leads ${newLeads}` : 'Leads' },
            { key: 'tasks', label: pending ? `Tasks ${pending}` : 'Tasks' },
            { key: 'chat', label: unread ? `Chat ${unread > 99 ? '99+' : unread}` : 'Chat' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'tickets' ? <TicketsPanel onOpenTasks={() => setTab('tasks')} /> : tab === 'leads' ? <LeadsPanel /> : tab === 'tasks' ? <TasksPanel /> : <ChatPanel view={chatView} onView={setChatView} unread={unread} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  titleIcons: { flexDirection: 'row', gap: space.sm },
  fill: { flex: 1, backgroundColor: colors.background },
  head: { paddingHorizontal: space.screen, paddingTop: space.lg, gap: space.md },
});
