import { describe, expect, test } from 'vitest';
import type { Assignee, Comment, TaskItem, TaskStatus, User } from '../../types';
import { bucketOf, canShare, countUnread, effectiveStatus, isDueSoon, isTaskOverdue, oldestSubmission } from './taskMeta';

const H = 3_600_000;
// Yerli vaxtla sabit "indi": çərşənbə, 10 dekabr 2026, 12:00
const NOW = new Date(2026, 11, 10, 12, 0).getTime();
const at = (ms: number) => new Date(ms).toISOString();

const user = (role: User['role']): User => ({
  id: role === 'mentor' ? 'u-mentor' : 'u-mentee',
  fullName: 'Test',
  email: 't@test.az',
  role,
  mentorId: null,
  mentorLinkStatus: role === 'mentee' ? 'approved' : null,
  mentorName: null,
  inviteCode: null,
  mustChangePassword: false,
});
const mentor = user('mentor');
const mentee = user('mentee');

const progress = (status: TaskStatus, submittedAt: string | null = null) => ({
  status,
  submissionNote: '',
  submittedAt,
  mentorFeedback: '',
  reviewedAt: null,
  isLate: false,
  history: [],
  comments: [],
});

const assignee = (id: string, status: TaskStatus, submittedAt: string | null = null): Assignee => ({
  ...progress(status, submittedAt),
  mentee: { _id: id, fullName: id, email: `${id}@test.az` },
});

const task = (over: Partial<TaskItem> = {}): TaskItem => ({
  _id: 't1',
  title: 'Tapşırıq',
  type: 'group',
  creatorId: mentor.id,
  deadline: at(NOW + 3 * 24 * H),
  status: 'todo',
  ...over,
});

describe('effectiveStatus', () => {
  test('şəxsi tapşırıq öz statusunu göstərir', () => {
    expect(effectiveStatus(task({ type: 'personal', status: 'in_progress' }), mentee)).toBe('in_progress');
  });

  test('menti öz icrasının statusunu görür, icra yoxdursa "todo"', () => {
    expect(effectiveStatus(task({ myProgress: progress('submitted') }), mentee)).toBe('submitted');
    expect(effectiveStatus(task(), mentee)).toBe('todo');
  });

  test('mentor: hamı təsdiqlənibsə done, biri yoxlamadadırsa submitted, işlənən varsa in_progress', () => {
    expect(effectiveStatus(task({ assignees: [assignee('a', 'done'), assignee('b', 'done')] }), mentor)).toBe('done');
    expect(effectiveStatus(task({ assignees: [assignee('a', 'done'), assignee('b', 'submitted')] }), mentor)).toBe('submitted');
    expect(effectiveStatus(task({ assignees: [assignee('a', 'todo'), assignee('b', 'changes_requested')] }), mentor)).toBe('in_progress');
    expect(effectiveStatus(task({ assignees: [assignee('a', 'todo')] }), mentor)).toBe('todo');
  });

  test('mentisi olmayan qrup tapşırığı mentor üçün "done" sayılmır', () => {
    expect(effectiveStatus(task({ assignees: [] }), mentor)).toBe('todo');
  });
});

describe('gecikmə və 48 saat', () => {
  test('son tarixi keçmiş açıq iş gecikir; təhvil verilmiş və ya təsdiqlənmiş iş gecikmir', () => {
    const past = at(NOW - H);
    expect(isTaskOverdue(task({ deadline: past, myProgress: progress('in_progress') }), mentee, NOW)).toBe(true);
    expect(isTaskOverdue(task({ deadline: past, myProgress: progress('submitted') }), mentee, NOW)).toBe(false);
    expect(isTaskOverdue(task({ deadline: past, myProgress: progress('done') }), mentee, NOW)).toBe(false);
  });

  test('mentor üçün bir menti belə açıq qalıbsa tapşırıq gecikir', () => {
    const t = task({ deadline: at(NOW - H), assignees: [assignee('a', 'done'), assignee('b', 'todo')] });
    expect(isTaskOverdue(t, mentor, NOW)).toBe(true);
    expect(isTaskOverdue({ ...t, assignees: [assignee('a', 'done'), assignee('b', 'submitted')] }, mentor, NOW)).toBe(false);
  });

  test('48 saat sərhədi daxildir, keçmiş və 48 saatdan sonrakı daxil deyil', () => {
    const t = (ms: number) => task({ deadline: at(NOW + ms), myProgress: progress('todo') });
    expect(isDueSoon(t(48 * H), mentee, NOW)).toBe(true);
    expect(isDueSoon(t(48 * H + 1), mentee, NOW)).toBe(false);
    expect(isDueSoon(t(-1), mentee, NOW)).toBe(false);
    expect(isDueSoon(task({ deadline: at(NOW + H), myProgress: progress('submitted') }), mentee, NOW)).toBe(false);
  });
});

describe('bucketOf', () => {
  const mine = (deadline: number, status: TaskStatus = 'todo') => task({ deadline: at(deadline), myProgress: progress(status) });

  test('bu gün yerli vaxtla gecə yarısına qədərdir', () => {
    expect(bucketOf(mine(new Date(2026, 11, 10, 23, 59).getTime()), mentee, NOW)).toBe('today');
    expect(bucketOf(mine(new Date(2026, 11, 11, 0, 1).getTime()), mentee, NOW)).toBe('week');
  });

  test('7 gündən sonrası "sonra", keçmiş açıq iş "gecikən"', () => {
    expect(bucketOf(mine(NOW + 8 * 24 * H), mentee, NOW)).toBe('later');
    expect(bucketOf(mine(NOW - H), mentee, NOW)).toBe('overdue');
  });

  test('status son tarixdən üstündür: təsdiqlənən "done", təhvil "review"', () => {
    expect(bucketOf(mine(NOW - H, 'done'), mentee, NOW)).toBe('done');
    expect(bucketOf(mine(NOW - H, 'submitted'), mentee, NOW)).toBe('review');
  });
});

describe('oldestSubmission', () => {
  test('yoxlama gözləyən ən köhnə təhvilin vaxtı; yoxdursa Infinity', () => {
    const t = task({
      assignees: [assignee('a', 'submitted', at(NOW - 2 * H)), assignee('b', 'submitted', at(NOW - 5 * H)), assignee('c', 'done', at(NOW - 9 * H))],
    });
    expect(oldestSubmission(t)).toBe(NOW - 5 * H);
    expect(oldestSubmission(task({ assignees: [assignee('a', 'todo')] }))).toBe(Infinity);
  });
});

describe('countUnread', () => {
  const c = (fromMentee: boolean, ms: number): Comment => ({ fromMentee, text: 'x', at: at(ms) });
  const comments = [c(false, NOW - 3 * H), c(true, NOW - 2 * H), c(false, NOW - H)];

  test('yalnız qarşı tərəfin şərhləri sayılır', () => {
    expect(countUnread(comments, 'mentee', null)).toBe(2);
    expect(countUnread(comments, 'mentor', null)).toBe(1);
  });

  test('baxış vaxtından əvvəlki şərhlər oxunmuş sayılır; serverdəki və yerli baxışdan sonuncusu götürülür', () => {
    expect(countUnread(comments, 'mentee', at(NOW - 2 * H))).toBe(1);
    expect(countUnread(comments, 'mentee', at(NOW - 2 * H), at(NOW - H))).toBe(0);
    expect(countUnread(comments, 'mentee', at(NOW), at(NOW - 4 * H))).toBe(0);
  });
});

describe('canShare', () => {
  test('yalnız menti, yalnız qrup tapşırığında və mentor bağlamayıbsa', () => {
    expect(canShare(task(), mentee)).toBe(true);
    expect(canShare(task({ allowSharing: false }), mentee)).toBe(false);
    expect(canShare(task({ type: 'private' }), mentee)).toBe(false);
    expect(canShare(task({ type: 'personal' }), mentee)).toBe(false);
    expect(canShare(task(), mentor)).toBe(false);
  });
});
