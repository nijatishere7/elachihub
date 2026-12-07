import Task, { OPEN_STATUSES } from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import User from '../models/User';
import { notify, quote } from './notifications';

export const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Deadline-a 24 saatdan az qalmış və hələ təhvil verilməmiş tapşırıqlar üçün bir dəfəlik xatırlatma göndərir.
 * reminderSentAt atomik yenilənir, ona görə bir neçə server nüsxəsi işləsə də təkrar bildiriş getmir.
 */
export const runDeadlineReminders = async (now = new Date()): Promise<number> => {
  const tasks = await Task.find({
    deadline: { $gt: now, $lte: new Date(now.getTime() + REMINDER_WINDOW_MS) },
  }).select('type title mentorId creatorId status reminderSentAt');

  let sent = 0;

  // Şəxsi tapşırıqlar
  for (const t of tasks.filter((x) => x.type === 'personal' && x.status !== 'done' && !x.reminderSentAt)) {
    const res = await Task.updateOne({ _id: t._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
    if (res.modifiedCount > 0) {
      await notify([t.creatorId], 'deadline_soon', `Şəxsi tapşırığınızın ${quote(t.title)} son tarixinə 24 saatdan az qalıb`, t._id, {
        body: `${quote(t.title)}: 24 saatdan az qalıb`,
      });
      sent++;
    }
  }

  // Mentor tapşırıqları: hələ təhvil verməmiş, mentora hələ də bağlı mentilər
  const mentorTasks = tasks.filter((x) => x.type !== 'personal');
  if (mentorTasks.length === 0) return sent;

  const byId = new Map(mentorTasks.map((t) => [t._id.toString(), t]));
  const rows = await TaskProgress.find({
    taskId: { $in: mentorTasks.map((t) => t._id) },
    status: { $in: OPEN_STATUSES },
    reminderSentAt: null,
  }).select('taskId menteeId');

  const mentees = await User.find({ _id: { $in: rows.map((r) => r.menteeId) }, mentorLinkStatus: 'approved' }).select('mentorId');
  const mentorOf = new Map(mentees.map((m) => [m._id.toString(), m.mentorId?.toString()]));

  for (const row of rows) {
    const task = byId.get(row.taskId.toString());
    if (!task || mentorOf.get(row.menteeId.toString()) !== task.mentorId?.toString()) continue;

    const res = await TaskProgress.updateOne({ _id: row._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
    if (res.modifiedCount > 0) {
      await notify([row.menteeId], 'deadline_soon', `${quote(task.title)} tapşırığının son tarixinə 24 saatdan az qalıb`, task._id, {
        body: `${quote(task.title)}: 24 saatdan az qalıb`,
      });
      sent++;
    }
  }

  return sent;
};

/** Server işə düşəndə çağırılır: dərhal və sonra hər 10 dəqiqədən bir yoxlayır */
export const startReminderScheduler = (): NodeJS.Timeout => {
  const tick = () => {
    runDeadlineReminders().catch((err) => console.error('[reminders] xəta:', err));
  };
  tick();
  return setInterval(tick, CHECK_INTERVAL_MS);
};
