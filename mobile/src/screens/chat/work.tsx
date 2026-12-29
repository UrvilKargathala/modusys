import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, ChevronRight, ListTodo, MessagesSquare, Paperclip, Wrench } from 'lucide-react-native';
import { serviceStatus } from '@shared/constants/service-status';
import { canToggleTask } from '@shared/task-rules';
import type { ServiceCard, TaskCard, WorkCard } from '@shared/team-chat';
import { useUser } from '../../auth/AuthProvider';
import { FileGrid } from '../../components/FileGrid';
import { Text } from '../../components/Text';
import { Card, Sheet } from '../../components/ui';
import { cardTitle, tickable, waitingFor } from '../../lib/chat';
import { formatDate, formatTime, istToday } from '../../lib/format';
import { colourOf } from '../../lib/stages';
import { dueText, isOverdue } from '../../lib/tasks';
import { colors, radius, shadow, space, touch, type } from '../../theme/tokens';
import { PriorityPill, useToday, useToggleTask } from '../tasks/taskParts';

type NameOf = (userId: string | null) => string;

const doneAt = (iso: string) => (istToday(new Date(iso)) === istToday() ? formatTime(iso) : formatDate(iso));

function Tick({ done, busy, label, onPress }: { done: boolean; busy: boolean; label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled: !onPress || busy }}
      accessibilityLabel={label}
      disabled={!onPress || busy}
      onPress={onPress}
      hitSlop={6}
      style={styles.tickArea}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <View style={[styles.tick, !onPress && !done && styles.tickOff, done && styles.tickDone]}>
          {done ? <Check size={13} color={colors.white} strokeWidth={3} /> : null}
        </View>
      )}
    </Pressable>
  );
}

function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function TaskStatus({ card, nameOf }: { card: TaskCard; nameOf: NameOf }) {
  const user = useUser();
  const toggle = useToggleTask();
  const { today, tomorrow } = useToday();
  const open = card.people.some((p) => !p.completed);
  const due = { dueDate: card.dueDate, completed: !open };
  return (
    <View style={styles.status}>
      <View style={styles.statusHead}>
        <ListTodo size={14} color={colors.textSecondary} strokeWidth={1.75} />
        <Text style={[type.small, styles.flex, isOverdue(due, today) && styles.overdue]} numberOfLines={1}>
          {card.dueDate && open ? dueText(due, today, tomorrow) : 'Task'}
        </Text>
        {card.priority !== 'normal' && open ? <PriorityPill priority={card.priority} /> : null}
      </View>
      {card.people.map((p) => {
        const allowed = canToggleTask(user, { assigneeId: p.assigneeId, createdById: card.createdById });
        const name = nameOf(p.assigneeId);
        return (
          <View key={p.taskId} style={styles.person}>
            <Tick
              done={p.completed}
              busy={toggle.isPending && toggle.variables?.id === p.taskId}
              label={`${p.completed ? 'Reopen' : 'Mark done'} for ${name}`}
              onPress={allowed ? () => toggle.mutate({ id: p.taskId, done: !p.completed }) : undefined}
            />
            <View style={styles.nameState}>
              <Text style={[type.body, styles.name]}>{name}</Text>
              {p.completed ? (
                <Pill label={p.completedAt ? `Done ${doneAt(p.completedAt)}` : 'Done'} color={colors.success} bg={colors.successTint} />
              ) : (
                <Pill label="Pending" color={colors.warningText} bg={colors.warningTint} />
              )}
            </View>
          </View>
        );
      })}
      {toggle.error ? <Text style={[type.small, styles.overdue]} accessibilityRole="alert">{(toggle.error as Error).message}</Text> : null}
    </View>
  );
}

export function ServiceState({ card, nameOf }: { card: ServiceCard; nameOf: NameOf }) {
  const status = serviceStatus(card.status);
  return (
    <View style={styles.status}>
      <View style={styles.statusHead}>
        <Wrench size={14} color={colors.textSecondary} strokeWidth={1.75} />
        <Text style={[type.small, styles.flex]} numberOfLines={1}>{card.date ? `Service, ${formatDate(card.date)}` : 'Service'}</Text>
      </View>
      <View style={styles.person}>
        <View style={styles.nameState}>
          <Text style={[type.body, styles.name]}>{card.assigneeId ? nameOf(card.assigneeId) : 'No person set'}</Text>
          <Pill label={status.label} {...colourOf(status.color)} />
        </View>
      </View>
    </View>
  );
}

export const WorkState = ({ card, nameOf }: { card: WorkCard; nameOf: NameOf }) =>
  card.type === 'task' ? <TaskStatus card={card} nameOf={nameOf} /> : <ServiceState card={card} nameOf={nameOf} />;

export function PendingRow({ card, nameOf, onOpen }: { card: WorkCard; nameOf: NameOf; onOpen: () => void }) {
  const user = useUser();
  const toggle = useToggleTask();
  const { today, tomorrow } = useToday();
  const finish = tickable(card, user.id, (assigneeId) => canToggleTask(user, { assigneeId, createdById: card.createdById }));
  const waiting = waitingFor(card).map((id) => (id === user.id ? 'You' : nameOf(id)));
  const task = card.type === 'task' ? { dueDate: card.dueDate, completed: false } : null;
  const late = !!task && isOverdue(task, today);
  const Icon = card.type === 'task' ? ListTodo : Wrench;
  return (
    <View style={styles.row}>
      {finish ? (
        <Tick done={false} busy={toggle.isPending} label={`Mark done: ${cardTitle(card)}`} onPress={() => toggle.mutate({ id: finish, done: true })} />
      ) : (
        <View style={styles.tickArea}><Icon size={18} color={colors.textSecondary} strokeWidth={1.75} /></View>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${cardTitle(card)}`} onPress={onOpen} style={({ pressed }) => [styles.rowBody, pressed && styles.pressed]}>
        <Text style={[type.body, styles.bold]} numberOfLines={2}>{cardTitle(card)}</Text>
        {card.customerName ? <Text style={type.small} numberOfLines={1}>{card.customerName}</Text> : null}
        <Text style={type.small} numberOfLines={1}>{waiting.length ? `Waiting for ${waiting.join(', ')}` : 'No person set'}</Text>
        <View style={styles.rowFoot}>
          <Text style={[type.small, late && styles.overdue]}>
            {task ? dueText(task, today, tomorrow) : `Service · ${serviceStatus((card as ServiceCard).status).label}`}
          </Text>
          {card.files.length ? (
            <View style={styles.files} accessibilityLabel={`${card.files.length} files`}>
              <Paperclip size={12} color={colors.textSecondary} />
              <Text style={type.small}>{card.files.length}</Text>
            </View>
          ) : null}
        </View>
        {toggle.error ? <Text style={[type.small, styles.overdue]} accessibilityRole="alert">{(toggle.error as Error).message}</Text> : null}
      </Pressable>
      <ChevronRight size={18} color={colors.placeholder} style={styles.chevron} />
    </View>
  );
}

export function WorkSheet({ card, nameOf, onClose, onOpenChat }: { card: WorkCard | null; nameOf: NameOf; onClose: () => void; onOpenChat: (id: string, name: string) => void }) {
  const text = card?.type === 'task' ? card.description : card?.work.split('\n').slice(1).join('\n').trim();
  return (
    <Sheet visible={!!card} onClose={onClose}>
      {card ? (
        <ScrollView contentContainerStyle={styles.sheet}>
          <Text style={type.heading} accessibilityRole="header">{cardTitle(card)}</Text>
          <Text style={type.small}>Given by {nameOf(card.createdById)}, {formatDate(card.createdAt)}</Text>
          {text ? <Text style={type.body}>{text}</Text> : null}
          {card.files.length ? <FileGrid files={card.files} at={card.createdAt} /> : null}
          <Card style={styles.sheetState}><WorkState card={card} nameOf={nameOf} /></Card>
          {card.customerId && card.customerName ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Open chat with ${card.customerName}`} onPress={() => onOpenChat(card.customerId!, card.customerName)} style={({ pressed }) => [styles.chatLink, pressed && styles.pressed]}>
              <MessagesSquare size={18} color={colors.primary} strokeWidth={1.75} />
              <Text style={[type.body, styles.flex]} numberOfLines={1}>{card.customerName}</Text>
              <ChevronRight size={18} color={colors.placeholder} />
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
  overdue: { color: colors.error, fontWeight: '600' },
  status: { gap: 2 },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, minHeight: 24 },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  nameState: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 2 },
  name: { flexGrow: 1, flexShrink: 1, minWidth: '45%' },
  tickArea: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  tickOff: { borderColor: colors.border },
  tickDone: { backgroundColor: colors.success, borderColor: colors.success },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, flexShrink: 0 },
  pillText: { ...type.small, fontWeight: '600' },
  row: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.md, ...shadow },
  rowBody: { flex: 1, gap: 3, paddingTop: 6 },
  rowFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  files: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  chevron: { alignSelf: 'center' },
  sheet: { paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  sheetState: { padding: space.md },
  chatLink: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: space.md },
});
