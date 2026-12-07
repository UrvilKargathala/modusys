// CRM tab (M5b step 5b): the website's CRM page on the phone. Title with + New customer, then Tickets (the pipeline)
// Leads and Tasks, as the website's three CRM tabs. Opened on Tasks from Home's "Today's tasks", on Tickets otherwise.
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Plus, Search } from 'lucide-react-native';
import { IconButton, Segmented, Title } from '../../components/ui';
import { GlassBackdrop } from '../../components/glass';
import type { RootStackParamList, TabParamList } from '../../navigation/types';
import { colors, space } from '../../theme/tokens';
import { TasksPanel } from '../tasks/TasksPanel';
import { useCrmTasks } from '../tasks/taskParts';
import { TicketsPanel } from './TicketsPanel';
import { LeadsPanel, useLeads } from './LeadsPanel';

type CrmTab = 'tickets' | 'leads' | 'tasks';
const titles: Record<CrmTab, string> = { tickets: 'CRM · Tickets', leads: 'CRM · Leads', tasks: 'CRM · Tasks' };

export function CrmScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<TabParamList, 'Crm'>>();
  const [tab, setTab] = useState<CrmTab>(route.params?.tab ?? 'tickets');
  // Home's links set the tab each time they open CRM.
  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params]);
  const tasks = useCrmTasks();
  const pending = useMemo(() => (tasks.data ?? []).filter((t) => !t.completed).length, [tasks.data]);
  const leads = useLeads();
  const newLeads = useMemo(() => (leads.data ?? []).filter((l) => l.status === 'new').length, [leads.data]);

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <GlassBackdrop />
      <View style={styles.head}>
        {/* As the website: New Customer on Tickets, Create Task on Tasks. */}
        <Title
          right={
            <View style={styles.titleIcons}>
              {/* Tickets has its own search box under the tools, so the global search button only shows on Tasks. */}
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
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'tickets' ? <TicketsPanel onOpenTasks={() => setTab('tasks')} /> : tab === 'leads' ? <LeadsPanel /> : <TasksPanel />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  titleIcons: { flexDirection: 'row', gap: space.sm },
  fill: { flex: 1, backgroundColor: colors.background },
  head: { paddingHorizontal: space.screen, paddingTop: space.lg, gap: space.md },
});
