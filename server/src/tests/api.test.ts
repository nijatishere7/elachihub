/**
 * Bütün API axınını yaddaşdakı müvəqqəti MongoDB üzərində yoxlayır (real bazaya toxunmur).
 * İşə salmaq: npm test
 */
import './setup';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../config/db';
import { createApp } from '../app';
import MentorInvite from '../models/MentorInvite';
import User from '../models/User';
import Task from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import { runMigrations } from '../config/migrations';
import { runDeadlineReminders } from '../services/reminders';
import { generateCode, hashCode } from '../utils/codes';
import { storage } from '../services/storage';
import { pusher, type PushMessage } from '../services/push';
import PushSubscription from '../models/PushSubscription';
import Notification from '../models/Notification';
import { exportDatabase, importDatabase, readBackup } from '../services/backup';
import { updateUser } from '../services/updateUser';

let mongo: MongoMemoryServer;
let server: Server;
let base = '';

type Res = { status: number; body: any; headers: Headers }; // eslint-disable-line @typescript-eslint/no-explicit-any

const api = async (method: string, path: string, body?: unknown, token?: string): Promise<Res> => {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
};

const inHours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

// Testlər arasında paylaşılan vəziyyət
const s: Record<string, any> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any

const createInvite = async (label: string, expiresInMs = 3600_000): Promise<string> => {
  const code = generateCode('MNT');
  await MentorInvite.create({ codeHash: hashCode(code), label, expiresAt: new Date(Date.now() + expiresInMs) });
  return code;
};

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('elachihub_test'));
  await Promise.all([User.init(), MentorInvite.init()]);

  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.close();
  await disconnectDB();
  await mongo?.stop();
});

const register = (name: string, role: 'mentor' | 'mentee', code: string, password = 'Parol123!') =>
  api('POST', '/auth/register', {
    fullName: name,
    email: `${name
      .normalize('NFD')
      .replace(/[^A-Za-z\s]/g, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '.')}@test.az`,
    password,
    role,
    code,
  });

describe('Mentor qeydiyyatı (birdəfəlik dəvət kodu)', () => {
  test('yanlış kodla mentor ola bilmir', async () => {
    const r = await register('Saxta Mentor', 'mentor', 'ELACI-MENTOR-2026');
    assert.equal(r.status, 400);
  });

  test('vaxtı bitmiş kod işləmir', async () => {
    const code = await createInvite('Köhnə', -1000);
    const r = await register('Gec Mentor', 'mentor', code);
    assert.equal(r.status, 400);
  });

  test('düzgün kodla qeydiyyat və qrup kodu yaranır', async () => {
    const code = await createInvite('Mentor A');
    const r = await register('Mentor A', 'mentor', code.toLowerCase()); // kiçik hərflə də qəbul olunur
    assert.equal(r.status, 201);
    assert.match(r.body.user.inviteCode, /^ELC-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(r.body.user.passwordHash, undefined);
    s.mentorA = r.body;
    s.inviteA = code;
  });

  test('eyni dəvət kodu ikinci dəfə işləmir', async () => {
    const r = await register('Mentor Klon', 'mentor', s.inviteA);
    assert.equal(r.status, 400);
  });

  test('ikinci mentor', async () => {
    const r = await register('Mentor B', 'mentor', await createInvite('Mentor B'));
    assert.equal(r.status, 201);
    s.mentorB = r.body;
  });

  test('eyni e-poçtla təkrar qeydiyyat 409', async () => {
    const r = await register('Mentor B', 'mentor', await createInvite('x'));
    assert.equal(r.status, 409);
  });

  test('yanlış kodla mövcud e-poçtun qeydiyyatda olduğu bilinmir', async () => {
    for (const role of ['mentor', 'mentee'] as const) {
      const r = await register('Mentor B', role, 'ELC-XXXX-XXXX');
      assert.equal(r.status, 400, role);
    }
  });
});

describe('Menti qoşulması və mentor təsdiqi', () => {
  test('menti kodla qoşulur və gözləmədə olur', async () => {
    const r = await register('Menti Bir', 'mentee', s.mentorA.user.inviteCode);
    assert.equal(r.status, 201);
    assert.equal(r.body.user.mentorLinkStatus, 'pending');
    assert.equal(r.body.user.mentorName, 'Mentor A');
    s.m1 = r.body;

    const r2 = await register('Menti İki', 'mentee', s.mentorB.user.inviteCode);
    s.m2 = r2.body;
    await api('POST', `/mentor/mentees/${s.m2.user.id}/approve`, undefined, s.mentorB.token);
  });

  test('qrup tapşırığı yaradılır', async () => {
    const r = await api(
      'POST',
      '/tasks',
      { title: 'Qrup işi', type: 'group', deadline: inHours(48) },
      s.mentorA.token
    );
    assert.equal(r.status, 201);
    s.groupTask = r.body;
  });

  test('gözləmədə olan menti mentorun tapşırıqlarını görmür', async () => {
    const r = await api('GET', '/tasks', undefined, s.m1.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 0);
    const st = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'done' }, s.m1.token);
    assert.equal(st.status, 404);
  });

  test('mentor gözləyən mentini görür və təsdiqləyir', async () => {
    const list = await api('GET', '/mentor/mentees', undefined, s.mentorA.token);
    assert.deepEqual(
      list.body.pending.map((m: { id: string }) => m.id),
      [s.m1.user.id]
    );
    const r = await api('POST', `/mentor/mentees/${s.m1.user.id}/approve`, undefined, s.mentorA.token);
    assert.equal(r.status, 200);
  });

  test('başqa mentorun mentisini təsdiqləmək olmur', async () => {
    const r = await api('POST', `/mentor/mentees/${s.m2.user.id}/approve`, undefined, s.mentorA.token);
    assert.equal(r.status, 404);
  });

  test('menti mentor endpoint-lərinə daxil ola bilmir', async () => {
    const r = await api('GET', '/mentor/mentees', undefined, s.m1.token);
    assert.equal(r.status, 403);
  });
});

describe('Tapşırıq icazələri', () => {
  test('təsdiqlənmiş menti qrup tapşırığını görür və icraya başlayır', async () => {
    const list = await api('GET', '/tasks', undefined, s.m1.token);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].myProgress.status, 'todo');
    const r = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'in_progress' }, s.m1.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'in_progress');
  });

  test('menti mentor tapşırığını özü "tamamlandı" edə bilmir, təhvil verməlidir', async () => {
    const r = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'done' }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('BAŞQA qrupun mentisi qrup tapşırığına müdaxilə edə bilmir', async () => {
    const st = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'done' }, s.m2.token);
    assert.equal(st.status, 404);
    const sub = await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: 'hack' }, s.m2.token);
    assert.equal(sub.status, 404);
  });

  test('başqa mentor qrup tapşırığına təhvil qeydi yaza bilmir', async () => {
    const r = await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: 'x' }, s.mentorB.token);
    assert.equal(r.status, 404);
  });

  test('mentor qrup tapşırığının icra statusunu dəyişə bilmir', async () => {
    const r = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'done' }, s.mentorA.token);
    assert.equal(r.status, 403);
  });

  test('mentor başqa mentorun mentisinin işini yoxlaya bilmir', async () => {
    const bad = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'approve', menteeId: s.m2.user.id },
      s.mentorA.token
    );
    assert.equal(bad.status, 400);
    const foreign = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'approve', menteeId: s.m1.user.id },
      s.mentorB.token
    );
    assert.equal(foreign.status, 404);
  });

  test('fərdi tapşırıq başqa mentorun mentisinə verilə bilmir', async () => {
    const r = await api(
      'POST',
      '/tasks',
      { title: 'Gizli', type: 'private', deadline: inHours(24), assignedToId: s.m2.user.id },
      s.mentorA.token
    );
    assert.equal(r.status, 400);
  });

  test('fərdi tapşırığı yalnız təyin olunan menti görür', async () => {
    const r = await api(
      'POST',
      '/tasks',
      { title: 'Fərdi iş', type: 'private', deadline: inHours(24), assignedToId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(r.status, 201);
    s.privateTask = r.body;
    const m1 = await api('GET', '/tasks', undefined, s.m1.token);
    assert.ok(m1.body.some((t: { _id: string }) => t._id === s.privateTask._id));
    const m2 = await api('PATCH', `/tasks/${s.privateTask._id}/status`, { status: 'done' }, s.m2.token);
    assert.equal(m2.status, 404);
  });

  test('menti mentorun tapşırığını redaktə edə və silə bilmir', async () => {
    const e = await api('PATCH', `/tasks/${s.groupTask._id}`, { title: 'dəyişdim' }, s.m1.token);
    assert.equal(e.status, 403);
    const d = await api('DELETE', `/tasks/${s.groupTask._id}`, undefined, s.m1.token);
    assert.equal(d.status, 403);
  });

  test('menti qrup/fərdi tapşırıq yarada bilmir, şəxsi yarada bilir', async () => {
    const g = await api('POST', '/tasks', { title: 'x', type: 'group', deadline: inHours(5) }, s.m1.token);
    assert.equal(g.status, 403);
    const p = await api('POST', '/tasks', { title: 'Öz işim', type: 'personal', deadline: inHours(5) }, s.m1.token);
    assert.equal(p.status, 201);
  });

  test('sonradan qoşulan menti də mentorun qrup siyahısında görünür', async () => {
    const r = await register('Menti Üç', 'mentee', s.mentorA.user.inviteCode);
    s.m3 = r.body;
    await api('POST', `/mentor/mentees/${s.m3.user.id}/approve`, undefined, s.mentorA.token);
    const list = await api('GET', '/tasks', undefined, s.mentorA.token);
    const group = list.body.find((t: { _id: string }) => t._id === s.groupTask._id);
    const names = group.assignees.map((g: { mentee: { fullName: string } }) => g.mentee.fullName).sort();
    assert.deepEqual(names, ['Menti Bir', 'Menti Üç']);
  });
});

describe('Təhvil və yoxlama axını', () => {
  test('boş qeydlə təhvil vermək olmur', async () => {
    const r = await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: '   ' }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('menti təhvil verir, mentor bildiriş alır', async () => {
    const r = await api(
      'POST',
      `/tasks/${s.groupTask._id}/submit`,
      { submissionNote: 'https://docs.example.com/esse' },
      s.m1.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.body.progress.status, 'submitted');
    assert.equal(r.body.progress.isLate, false);

    const n = await api('GET', '/notifications', undefined, s.mentorA.token);
    assert.ok(n.body.items.some((i: { type: string; taskId: string }) => i.type === 'task_submitted' && i.taskId === s.groupTask._id));
  });

  test('mentor təhvil görür; düzəliş istəyəndə səbəb yazmaq məcburidir', async () => {
    const list = await api('GET', '/tasks', undefined, s.mentorA.token);
    const group = list.body.find((t: { _id: string }) => t._id === s.groupTask._id);
    const m1 = group.assignees.find((a: { mentee: { _id: string } }) => a.mentee._id === s.m1.user.id);
    assert.equal(m1.status, 'submitted');
    assert.equal(m1.submissionNote, 'https://docs.example.com/esse');

    const noReason = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'request_changes', menteeId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(noReason.status, 400);
  });

  test('mentor düzəliş istəyir, menti rəyi və tarixçəni görür', async () => {
    const r = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'request_changes', feedback: 'Nəticə hissəsini genişləndir', menteeId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.body.progress.status, 'changes_requested');

    const list = await api('GET', '/tasks', undefined, s.m1.token);
    const p = list.body.find((t: { _id: string }) => t._id === s.groupTask._id).myProgress;
    assert.equal(p.mentorFeedback, 'Nəticə hissəsini genişləndir');
    assert.deepEqual(
      p.history.map((h: { action: string }) => h.action),
      ['submitted', 'changes_requested']
    );

    const n = await api('GET', '/notifications', undefined, s.m1.token);
    assert.ok(n.body.items.some((i: { type: string }) => i.type === 'changes_requested'));
  });

  test('düzəliş yalnız təhvil verilmiş iş üçün istənilir', async () => {
    const r = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'request_changes', feedback: 'yenə', menteeId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(r.status, 409);
  });

  test('təhvil verilməmiş işi təsdiqləmək olmur', async () => {
    const r = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'approve', menteeId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(r.status, 409);
  });

  test('menti təkrar təhvil verib geri götürə bilir', async () => {
    await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: 'v2' }, s.m1.token);
    const w = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'in_progress' }, s.m1.token);
    assert.equal(w.status, 200);
    const list = await api('GET', '/tasks', undefined, s.m1.token);
    const p = list.body.find((t: { _id: string }) => t._id === s.groupTask._id).myProgress;
    assert.equal(p.history.at(-1).action, 'withdrawn');
    assert.equal(p.submittedAt, null);
  });

  test('mentor təsdiqləyir; təsdiqlənmiş iş kilidlənir', async () => {
    await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: 'v3' }, s.m1.token);
    const ok = await api(
      'POST',
      `/tasks/${s.groupTask._id}/review`,
      { decision: 'approve', feedback: 'Əla iş', menteeId: s.m1.user.id },
      s.mentorA.token
    );
    assert.equal(ok.status, 200);
    assert.equal(ok.body.progress.status, 'done');

    const again = await api('POST', `/tasks/${s.groupTask._id}/submit`, { submissionNote: 'v4' }, s.m1.token);
    assert.equal(again.status, 409);
    const st = await api('PATCH', `/tasks/${s.groupTask._id}/status`, { status: 'todo' }, s.m1.token);
    assert.equal(st.status, 409);
  });

  test('fərdi tapşırıqda menteeId göstərilmədən də yoxlama işləyir', async () => {
    await api('POST', `/tasks/${s.privateTask._id}/submit`, { submissionNote: 'hazırdır' }, s.m1.token);
    const r = await api('POST', `/tasks/${s.privateTask._id}/review`, { decision: 'approve' }, s.mentorA.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.progress.status, 'done');
  });

  test('deadline keçdikdən sonra təhvil "gecikmiş" kimi qeyd olunur', async () => {
    const t = await api(
      'POST',
      '/tasks',
      { title: 'Tələsik iş', type: 'private', deadline: inHours(1), assignedToId: s.m1.user.id },
      s.mentorA.token
    );
    await Task.updateOne({ _id: t.body._id }, { $set: { deadline: new Date(Date.now() - 3600_000) } });
    const r = await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: 'gec oldu' }, s.m1.token);
    assert.equal(r.body.progress.isLate, true);
    s.lateTask = t.body;
  });

  test('irəliləyiş hesabatı yalnız təsdiqlənmiş işi "bitmiş" sayır', async () => {
    const r = await api('GET', '/tasks/mentees-progress', undefined, s.mentorA.token);
    const m1 = r.body.find((m: { menteeId: string }) => m.menteeId === s.m1.user.id);
    assert.equal(m1.totalTasks, 3); // qrup + 2 fərdi
    assert.equal(m1.doneTasks, 2);
    assert.equal(m1.awaitingReview, 1);
    assert.equal(m1.lateSubmissions, 1); // yuxarıdakı "Tələsik iş"
    assert.equal(m1.completionRate, 67);
  });

  test('şəxsi tapşırıq sərbəst şəkildə tamamlanır', async () => {
    const p = await api('POST', '/tasks', { title: 'Kitab oxu', type: 'personal', deadline: inHours(30) }, s.m1.token);
    const r = await api('PATCH', `/tasks/${p.body._id}/status`, { status: 'done' }, s.m1.token);
    assert.equal(r.status, 200);
  });
});

describe('Bildirişlər və xatırlatmalar', () => {
  test('yeni tapşırıq verilərkən menti bildiriş alır', async () => {
    const n = await api('GET', '/notifications', undefined, s.m1.token);
    assert.ok(n.body.items.some((i: { type: string; taskId: string }) => i.type === 'task_assigned' && i.taskId === s.privateTask._id));
    assert.ok(n.body.unreadCount > 0);
  });

  test('qoşulma sorğusu mentora bildiriş kimi gəlir', async () => {
    const n = await api('GET', '/notifications', undefined, s.mentorA.token);
    assert.ok(n.body.items.some((i: { type: string }) => i.type === 'join_request'));
  });

  test('başqasının bildirişini oxunmuş etmək olmur; hamısını oxumaq işləyir', async () => {
    const mine = await api('GET', '/notifications', undefined, s.m1.token);
    const foreign = await api('POST', `/notifications/${mine.body.items[0].id}/read`, undefined, s.m2.token);
    assert.equal(foreign.status, 404);

    const all = await api('POST', '/notifications/read-all', undefined, s.m1.token);
    assert.equal(all.status, 200);
    const after = await api('GET', '/notifications', undefined, s.m1.token);
    assert.equal(after.body.unreadCount, 0);
  });

  test('deadline-a 24 saatdan az qalanda bir dəfə xatırlatma göndərilir', async () => {
    const t = await api('POST', '/tasks', { title: 'Təcili hesabat', type: 'group', deadline: inHours(3) }, s.mentorA.token);
    // Menti Üç işi artıq təhvil verib: ona xatırlatma getməməlidir
    await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: 'hazır' }, s.m3.token);

    const first = await runDeadlineReminders();
    assert.ok(first >= 1);
    const second = await runDeadlineReminders();
    assert.equal(second, 0);

    const m1 = await api('GET', '/notifications', undefined, s.m1.token);
    const m1Reminders = m1.body.items.filter((i: { type: string; taskId: string }) => i.type === 'deadline_soon' && i.taskId === t.body._id);
    assert.equal(m1Reminders.length, 1);
    const m3 = await api('GET', '/notifications', undefined, s.m3.token);
    assert.ok(!m3.body.items.some((i: { type: string; taskId: string }) => i.type === 'deadline_soon' && i.taskId === t.body._id));
    s.urgentTask = t.body;
  });

  test('xarici planlayıcı: yalnız düzgün açarla xatırlatmaları işə salır', async () => {
    const call = (auth?: string) =>
      fetch(`${base}/api/internal/reminders`, { method: 'POST', headers: auth ? { Authorization: auth } : {} });
    assert.equal((await call()).status, 404);
    assert.equal((await call('Bearer wrong-secret')).status, 404);
    assert.equal((await call(process.env.CRON_SECRET)).status, 404); // "Bearer " olmadan

    const t = await api('POST', '/tasks', { title: 'Cron yoxlaması', type: 'personal', deadline: inHours(2) }, s.m1.token);
    const ok = await call(`Bearer ${process.env.CRON_SECRET}`);
    assert.equal(ok.status, 200);
    assert.ok((await ok.json()).sent >= 1);
    const again = await call(`Bearer ${process.env.CRON_SECRET}`);
    assert.equal((await again.json()).sent, 0);

    const n = await api('GET', '/notifications', undefined, s.m1.token);
    assert.equal(n.body.items.filter((i: { type: string; taskId: string }) => i.type === 'deadline_soon' && i.taskId === t.body._id).length, 1);
  });

  test('deadline dəyişəndə mentilər xəbərdar olur və xatırlatma yenidən mümkün olur', async () => {
    const r = await api('PATCH', `/tasks/${s.urgentTask._id}`, { deadline: inHours(5) }, s.mentorA.token);
    assert.equal(r.status, 200);
    const m1 = await api('GET', '/notifications', undefined, s.m1.token);
    assert.ok(m1.body.items.some((i: { type: string; taskId: string }) => i.type === 'deadline_changed' && i.taskId === s.urgentTask._id));
    const again = await runDeadlineReminders();
    assert.ok(again >= 1);
  });

  test('tapşırıq silinəndə ona aid bildirişlər də silinir', async () => {
    await api('DELETE', `/tasks/${s.urgentTask._id}`, undefined, s.mentorA.token);
    const m1 = await api('GET', '/notifications', undefined, s.m1.token);
    assert.ok(!m1.body.items.some((i: { taskId: string }) => i.taskId === s.urgentTask._id));
  });
});

describe('Məlumat yoxlanışı', () => {
  test('saat qurşağı olmayan deadline rədd edilir', async () => {
    const r = await api('POST', '/tasks', { title: 'x', type: 'personal', deadline: '2030-01-01T10:00' }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('keçmiş deadline rədd edilir', async () => {
    const r = await api('POST', '/tasks', { title: 'x', type: 'personal', deadline: inHours(-5) }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('redaktədə keçmiş deadline rədd edilir', async () => {
    const t = await api('POST', '/tasks', { title: 'y', type: 'personal', deadline: inHours(5) }, s.m1.token);
    const r = await api('PATCH', `/tasks/${t.body._id}`, { deadline: inHours(-5) }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('obyekt kimi göndərilən e-poçt (NoSQL injection cəhdi) 400 qaytarır', async () => {
    const r = await api('POST', '/auth/login', { email: { $ne: null }, password: 'x' });
    assert.equal(r.status, 400);
  });

  test('pozulmuş JSON 400 qaytarır', async () => {
    const r = await api('POST', '/auth/login', '{bad json');
    assert.equal(r.status, 400);
  });

  test('yanlış ID 400 qaytarır', async () => {
    const r = await api('PATCH', '/tasks/abc/status', { status: 'done' }, s.m1.token);
    assert.equal(r.status, 400);
  });

  test('qısa şifrə ilə qeydiyyat olmur', async () => {
    const r = await register('Qısa Şifrə', 'mentee', s.mentorA.user.inviteCode, '123');
    assert.equal(r.status, 400);
  });
});

describe('Kod yeniləmə və mentini çıxarma', () => {
  test('qrup kodu yeniləndikdən sonra köhnə kod işləmir', async () => {
    const old = s.mentorA.user.inviteCode;
    const r = await api('POST', '/mentor/invite-code/rotate', undefined, s.mentorA.token);
    assert.equal(r.status, 200);
    assert.notEqual(r.body.inviteCode, old);
    const reg = await register('Gecikən Menti', 'mentee', old);
    assert.equal(reg.status, 400);
    s.newInviteA = r.body.inviteCode;
  });

  test('çıxarılan menti mentorun tapşırıqlarını artıq görmür', async () => {
    const r = await api('DELETE', `/mentor/mentees/${s.m1.user.id}`, undefined, s.mentorA.token);
    assert.equal(r.status, 200);
    const list = await api('GET', '/tasks', undefined, s.m1.token);
    assert.ok(list.body.every((t: { type: string }) => t.type === 'personal'));
    const me = await api('GET', '/auth/me', undefined, s.m1.token);
    assert.equal(me.body.mentorLinkStatus, 'none');
  });

  test('menti yeni kodla yenidən qoşulma sorğusu göndərə bilir', async () => {
    const r = await api('POST', '/auth/join-mentor', { code: s.newInviteA }, s.m1.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.mentorLinkStatus, 'pending');
  });

  test('menti başqa mentora keçəndə köhnə mentor bildiriş alır', async () => {
    const r = await api('POST', '/auth/join-mentor', { code: s.mentorB.user.inviteCode }, s.m1.token);
    assert.equal(r.status, 200);
    const n = await api('GET', '/notifications', undefined, s.mentorA.token);
    assert.ok(n.body.items.some((i: { type: string }) => i.type === 'mentee_left'));
  });

  test('miqrasiya itmiş icra sənədlərini bərpa edir', async () => {
    await TaskProgress.deleteOne({ taskId: s.groupTask._id, menteeId: s.m3.user.id });
    await runMigrations();
    assert.ok(await TaskProgress.exists({ taskId: s.groupTask._id, menteeId: s.m3.user.id }));
  });
});

describe('Sessiya və şifrə', () => {
  test('yanlış şifrə 401, mövcud olmayan e-poçt da eyni cavab', async () => {
    const a = await api('POST', '/auth/login', { email: 'mentor.a@test.az', password: 'yanlis-sifre' });
    const b = await api('POST', '/auth/login', { email: 'yoxdur@test.az', password: 'yanlis-sifre' });
    assert.equal(a.status, 401);
    assert.deepEqual(a.body, b.body);
  });

  test('saxtalaşdırılmış token qəbul olunmur', async () => {
    const forged = s.mentorA.token.slice(0, -4) + 'AAAA';
    const r = await api('GET', '/auth/me', undefined, forged);
    assert.equal(r.status, 401);
  });

  test('bir gündən köhnə token istifadə zamanı yenilənir', async () => {
    const fresh = await api('GET', '/auth/me', undefined, s.mentorA.token);
    assert.equal(fresh.headers.get('x-renewed-token'), null);

    const u = await User.findById(s.mentorA.user.id);
    assert.ok(u);
    const iat = Math.floor(Date.now() / 1000) - 2 * 24 * 3600;
    const old = jwt.sign({ tv: u.tokenVersion, iat }, env.jwtSecret, { subject: u.id, expiresIn: '30d', algorithm: 'HS256' });
    const r = await api('GET', '/auth/me', undefined, old);
    assert.equal(r.status, 200);
    const renewed = r.headers.get('x-renewed-token');
    assert.ok(renewed && renewed !== old);
    assert.ok((jwt.decode(renewed) as { iat: number }).iat > iat);
    assert.equal((await api('GET', '/auth/me', undefined, renewed)).status, 200);

    // Vaxtı bitmiş token yenilənmir
    const expired = jwt.sign({ tv: u.tokenVersion, iat: iat - 31 * 24 * 3600 }, env.jwtSecret, { subject: u.id, expiresIn: '30d', algorithm: 'HS256' });
    assert.equal((await api('GET', '/auth/me', undefined, expired)).status, 401);
  });

  test('şifrə dəyişdikdən sonra köhnə token etibarsız olur', async () => {
    const r = await api(
      'POST',
      '/auth/change-password',
      { currentPassword: 'Parol123!', newPassword: 'YeniParol456!' },
      s.mentorB.token
    );
    assert.equal(r.status, 200);
    const old = await api('GET', '/auth/me', undefined, s.mentorB.token);
    assert.equal(old.status, 401);
    const fresh = await api('GET', '/auth/me', undefined, r.body.token);
    assert.equal(fresh.status, 200);
  });

  test('müvəqqəti şifrə ilə daxil olan şifrəni dəyişmədən davam edə bilmir', async () => {
    await User.updateOne({ _id: s.m3.user.id }, { $set: { mustChangePassword: true } });
    const r = await api('GET', '/tasks', undefined, s.m3.token);
    assert.equal(r.status, 403);
    assert.equal(r.body.code, 'PASSWORD_CHANGE_REQUIRED');
  });

  test('500 cavablarında daxili xəta detalları yoxdur', async () => {
    const r = await api('GET', '/yoxdur');
    assert.equal(r.status, 404);
    assert.deepEqual(Object.keys(r.body), ['message']);
  });
});

describe('Koordinator və mentor alətləri (rədd/çıxarma bildirişi, menti dəyişmə, bağlı hesab)', () => {
  const notes = async (token: string) => (await api('GET', '/notifications', undefined, token)).body.items as { type: string }[];

  test('hazırlıq: mentor və 3 menti', async () => {
    const mentor = await register('Mentor Ce', 'mentor', await createInvite('Mentor Ce'));
    assert.equal(mentor.status, 201);
    s.mc = mentor.body;
    for (const key of ['ca', 'cb', 'cc'] as const) {
      const r = await register(`Menti ${key.toUpperCase()}x`, 'mentee', mentor.body.user.inviteCode);
      assert.equal(r.status, 201);
      s[key] = r.body;
    }
    for (const key of ['ca', 'cb']) {
      const r = await api('POST', `/mentor/mentees/${s[key].user.id}/approve`, undefined, s.mc.token);
      assert.equal(r.status, 200);
    }
  });

  test('rədd edilən menti bildiriş alır', async () => {
    const r = await api('POST', `/mentor/mentees/${s.cc.user.id}/reject`, undefined, s.mc.token);
    assert.equal(r.status, 200);
    assert.ok((await notes(s.cc.token)).some((n) => n.type === 'join_rejected'));
  });

  test('fərdi tapşırığın mentisi dəyişdirilir, yeni menti bildiriş alır', async () => {
    const t = await api('POST', '/tasks', { title: 'Fərdi iş', type: 'private', assignedToId: s.ca.user.id, deadline: inHours(30) }, s.mc.token);
    assert.equal(t.status, 201);
    s.ctask = t.body;
    const r = await api('PATCH', `/tasks/${t.body._id}`, { assignedToId: s.cb.user.id }, s.mc.token);
    assert.equal(r.status, 200);
    const aTasks = await api('GET', '/tasks', undefined, s.ca.token);
    assert.ok(!aTasks.body.some((x: { _id: string }) => x._id === t.body._id));
    const bTasks = await api('GET', '/tasks', undefined, s.cb.token);
    assert.ok(bTasks.body.some((x: { _id: string }) => x._id === t.body._id));
    assert.ok((await notes(s.cb.token)).some((n) => n.type === 'task_assigned'));
  });

  test('təhvil verilmiş fərdi tapşırığın mentisi dəyişdirilmir (409)', async () => {
    const sub = await api('POST', `/tasks/${s.ctask._id}/submit`, { submissionNote: 'link' }, s.cb.token);
    assert.equal(sub.status, 200);
    const r = await api('PATCH', `/tasks/${s.ctask._id}`, { assignedToId: s.ca.user.id }, s.mc.token);
    assert.equal(r.status, 409);
  });

  test('qrup tapşırığında menti dəyişmək olmur (400)', async () => {
    const t = await api('POST', '/tasks', { title: 'Qrup işi', type: 'group', deadline: inHours(30) }, s.mc.token);
    const r = await api('PATCH', `/tasks/${t.body._id}`, { assignedToId: s.ca.user.id }, s.mc.token);
    assert.equal(r.status, 400);
  });

  test('qrupdan çıxarılan menti bildiriş alır', async () => {
    const r = await api('DELETE', `/mentor/mentees/${s.ca.user.id}`, undefined, s.mc.token);
    assert.equal(r.status, 200);
    assert.ok((await notes(s.ca.token)).some((n) => n.type === 'removed_from_group'));
  });

  test('bağlanmış hesabla giriş 403, bağlı mentorun qrup koduna qoşulmaq olmur', async () => {
    await User.updateOne({ _id: s.cc.user.id }, { $set: { deactivatedAt: new Date() } });
    const login = await api('POST', '/auth/login', { email: s.cc.user.email, password: 'Parol123!' });
    assert.equal(login.status, 403);

    await User.updateOne({ _id: s.mc.user.id }, { $set: { deactivatedAt: new Date() } });
    const join = await api('POST', '/auth/join-mentor', { code: s.mc.user.inviteCode }, s.ca.token);
    assert.equal(join.status, 400);
  });
});

describe('Seçilmiş mentilər, həftəlik seriya, şərhlər, arxiv', () => {
  const notes = async (token: string) =>
    (await api('GET', '/notifications', undefined, token)).body.items as { type: string; taskId?: string }[];
  const ids = (r: Res) => (r.body as { _id: string }[]).map((t) => t._id);

  test('hazırlıq: mentor və 3 təsdiqlənmiş menti', async () => {
    const mentor = await register('Mentor Ne', 'mentor', await createInvite('Mentor Ne'));
    s.mn = mentor.body;
    for (const key of ['na', 'nb', 'nc'] as const) {
      s[key] = (await register(`Menti ${key.toUpperCase()}y`, 'mentee', mentor.body.user.inviteCode)).body;
      const r = await api('POST', `/mentor/mentees/${s[key].user.id}/approve`, undefined, s.mn.token);
      assert.equal(r.status, 200);
    }
  });

  test('qrup tapşırığı yalnız seçilmiş mentilərə görünür', async () => {
    const t = await api('POST', '/tasks',
      { title: 'Seçilmiş iş', type: 'group', memberIds: [s.na.user.id, s.nb.user.id], deadline: inHours(30) }, s.mn.token);
    assert.equal(t.status, 201);
    assert.equal(t.body.memberIds.length, 2);
    s.sub = t.body;

    assert.ok(ids(await api('GET', '/tasks', undefined, s.na.token)).includes(t.body._id));
    assert.ok(!ids(await api('GET', '/tasks', undefined, s.nc.token)).includes(t.body._id));

    const mine = await api('GET', '/tasks', undefined, s.mn.token);
    const people = mine.body.find((x: { _id: string }) => x._id === t.body._id).assignees.map((a: { mentee: { _id: string } }) => a.mentee._id);
    assert.deepEqual(people.sort(), [s.na.user.id, s.nb.user.id].sort());

    assert.ok((await notes(s.na.token)).some((n) => n.type === 'task_assigned'));
    assert.ok(!(await notes(s.nc.token)).some((n) => n.taskId === t.body._id));
  });

  test('seçilməmiş menti təhvil verə bilmir, mentor onu yoxlaya bilmir', async () => {
    const r = await api('POST', `/tasks/${s.sub._id}/submit`, { submissionNote: 'link' }, s.nc.token);
    assert.ok(r.status === 403 || r.status === 404);
    const rv = await api('POST', `/tasks/${s.sub._id}/review`, { menteeId: s.nc.user.id, decision: 'approve' }, s.mn.token);
    assert.ok(rv.status >= 400);
  });

  test('irəliləyiş hesabatı seçilməmiş mentiyə tapşırığı saymır', async () => {
    const r = await api('GET', '/tasks/mentees-progress', undefined, s.mn.token);
    const by = (id: string) => r.body.find((m: { menteeId: string }) => m.menteeId === id);
    assert.equal(by(s.nc.user.id).totalTasks + 1, by(s.na.user.id).totalTasks);
  });

  test('başqasının mentisi və ya bütün qrup seçiləndə düzgün işləyir', async () => {
    const bad = await api('POST', '/tasks', { title: 'X', type: 'group', memberIds: [s.mc.user.id], deadline: inHours(30) }, s.mn.token);
    assert.equal(bad.status, 400);
    const all = await api('POST', '/tasks',
      { title: 'Hamıya', type: 'group', memberIds: [s.na.user.id, s.nb.user.id, s.nc.user.id], deadline: inHours(30) }, s.mn.token);
    assert.equal(all.status, 201);
    assert.deepEqual(all.body.memberIds, []);
  });

  test('həftəlik seriya N tapşırıq yaradır, bir bildiriş göndərir', async () => {
    const before = (await notes(s.nc.token)).length;
    const r = await api('POST', '/tasks', { title: 'Hesabat', type: 'group', repeatWeeks: 3, deadline: inHours(30) }, s.mn.token);
    assert.equal(r.status, 201);
    assert.equal(r.body.length, 3);
    assert.deepEqual(r.body.map((t: { title: string }) => t.title), ['Hesabat (1/3)', 'Hesabat (2/3)', 'Hesabat (3/3)']);
    const gap = new Date(r.body[1].deadline).getTime() - new Date(r.body[0].deadline).getTime();
    assert.equal(gap, 7 * 24 * 3600_000);
    assert.equal((await notes(s.nc.token)).length, before + 1);
    const bad = await api('POST', '/tasks', { title: 'X', type: 'group', repeatWeeks: 20, deadline: inHours(30) }, s.mn.token);
    assert.equal(bad.status, 400);
  });

  test('menti şərh yazır, mentor bildiriş alır və cavab verir', async () => {
    const c = await api('POST', `/tasks/${s.sub._id}/comments`, { text: 'Sualım var' }, s.na.token);
    assert.equal(c.status, 201);
    assert.equal(c.body.comments.length, 1);
    assert.equal(c.body.comments[0].fromMentee, true);
    assert.ok((await notes(s.mn.token)).some((n) => n.type === 'comment'));

    const noTarget = await api('POST', `/tasks/${s.sub._id}/comments`, { text: 'Cavab' }, s.mn.token);
    assert.equal(noTarget.status, 400);
    const reply = await api('POST', `/tasks/${s.sub._id}/comments`, { text: 'Cavab', menteeId: s.na.user.id }, s.mn.token);
    assert.equal(reply.status, 201);
    assert.equal(reply.body.comments.length, 2);
    assert.equal(reply.body.comments[1].fromMentee, false);
    assert.ok((await notes(s.na.token)).some((n) => n.type === 'comment'));

    const mine = await api('GET', '/tasks', undefined, s.na.token);
    assert.equal(mine.body.find((x: { _id: string }) => x._id === s.sub._id).myProgress.comments.length, 2);
  });

  test('şərh baxış vaxtı: yazan və "oxundu" deyən tərəf üçün yazılır, yad menti yaza bilmir', async () => {
    const t = await api('POST', '/tasks', { title: 'Baxış testi', type: 'group', memberIds: [s.na.user.id], deadline: inHours(30) }, s.mn.token);
    const id = t.body._id;
    const mine = async () => (await api('GET', '/tasks', undefined, s.na.token)).body.find((x: { _id: string }) => x._id === id).myProgress;
    assert.equal((await mine()).menteeSeenAt, null);

    // Mentor yazır: mentorun baxış vaxtı yazılır, mentinin baxışı boş qalır (yeni şərh var)
    const c = await api('POST', `/tasks/${id}/comments`, { text: 'Necə gedir?', menteeId: s.na.user.id }, s.mn.token);
    assert.equal(c.status, 201);
    assert.ok(c.body.mentorSeenAt);
    assert.equal(c.body.menteeSeenAt, null);

    // Menti açır: baxış vaxtı son şərhdən sonradır
    const seen = await api('POST', `/tasks/${id}/comments/seen`, {}, s.na.token);
    assert.equal(seen.status, 200);
    assert.ok(new Date(seen.body.menteeSeenAt).getTime() >= new Date(c.body.comments[0].at).getTime());
    assert.equal((await mine()).menteeSeenAt, seen.body.menteeSeenAt);

    // Mentor üçün menti göstərilməlidir; tapşırığa aid olmayan menti icazə almır
    assert.equal((await api('POST', `/tasks/${id}/comments/seen`, {}, s.mn.token)).status, 400);
    assert.equal((await api('POST', `/tasks/${id}/comments/seen`, { menteeId: s.na.user.id }, s.mn.token)).status, 200);
    const stranger = await api('POST', `/tasks/${id}/comments/seen`, {}, s.nc.token);
    assert.ok(stranger.status === 403 || stranger.status === 404);
  });

  test('tapşırığa aid olmayan menti şərh yaza bilmir; boş şərh rədd edilir', async () => {
    const r = await api('POST', `/tasks/${s.sub._id}/comments`, { text: 'Salam' }, s.nc.token);
    assert.ok(r.status === 403 || r.status === 404);
    const m = await api('POST', `/tasks/${s.sub._id}/comments`, { text: 'Salam', menteeId: s.nc.user.id }, s.mn.token);
    assert.ok(m.status >= 400);
    const empty = await api('POST', `/tasks/${s.sub._id}/comments`, { text: '  ' }, s.na.token);
    assert.equal(empty.status, 400);
  });

  test('14 gündən köhnə tamamlanmış tapşırıq arxivə düşür', async () => {
    const p = await api('POST', '/tasks', { title: 'Köhnə iş', type: 'personal', deadline: inHours(30) }, s.na.token);
    await api('PATCH', `/tasks/${p.body._id}/status`, { status: 'done' }, s.na.token);
    await Task.updateOne({ _id: p.body._id }, { $set: { deadline: new Date(Date.now() - 20 * 24 * 3600_000) } });

    const list = await api('GET', '/tasks', undefined, s.na.token);
    assert.ok(!ids(list).includes(p.body._id));
    assert.equal(list.headers.get('x-archived-count'), '1');
    const arch = await api('GET', '/tasks?arxiv=1', undefined, s.na.token);
    assert.deepEqual(ids(arch), [p.body._id]);
  });
});

describe('Fayllar: yükləmə icazəsi, tapşırıq materialı, təhvil faylı', () => {
  // Real Cloudinary-yə sorğu getmir: saxta saxlama yaddaşda "yüklənmiş" faylları saxlayır
  const uploaded = new Map<string, { bytes: number; format: string; kind: string; createdAt: Date }>();
  const destroyed: string[] = [];
  const real = { ...storage };

  before(() => {
    Object.assign(storage, {
      enabled: true,
      signUpload: (publicId: string, kind: string) => ({ uploadUrl: `https://upload.test/${kind}`, fields: { public_id: publicId, signature: 'sig' } }),
      inspect: async (publicId: string) => uploaded.get(publicId) ?? null,
      list: async (prefix: string, kind: string) =>
        [...uploaded].filter(([id, f]) => id.startsWith(prefix) && f.kind === kind).map(([publicId, f]) => ({ publicId, createdAt: f.createdAt })),
      url: (publicId: string, _k: string, _f: string, download = false) => `https://files.test/${publicId}${download ? '?dl=1' : ''}`,
      destroy: async (publicId: string) => {
        destroyed.push(publicId);
        uploaded.delete(publicId);
      },
    });
  });
  after(() => Object.assign(storage, real));

  /** İmza alır və faylı "yükləyir" (saxta saxlamaya yazır) */
  const upload = async (token: string, name: string, mime: string, bytes: number, format = name.split('.').pop()!) => {
    const r = await api('POST', '/uploads/sign', { name, size: bytes, mime }, token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    uploaded.set(r.body.publicId, { bytes, format: format === 'jpeg' ? 'jpg' : format, kind: r.body.kind, createdAt: new Date() });
    return { publicId: r.body.publicId as string, kind: r.body.kind as string, name };
  };

  test('hazırlıq: mentor, 2 menti və başqa qrupdan menti', async () => {
    const mentor = await register('Mentor Fa', 'mentor', await createInvite('Mentor Fa'));
    s.mf = mentor.body;
    for (const key of ['fa', 'fb'] as const) {
      s[key] = (await register(`Menti ${key.toUpperCase()}z`, 'mentee', mentor.body.user.inviteCode)).body;
      await api('POST', `/mentor/mentees/${s[key].user.id}/approve`, undefined, s.mf.token);
    }
    const other = await register('Mentor Fo', 'mentor', await createInvite('Mentor Fo'));
    s.fo = (await register('Menti Foz', 'mentee', other.body.user.inviteCode)).body;
    await api('POST', `/mentor/mentees/${s.fo.user.id}/approve`, undefined, other.body.token);
    const cfg = await api('GET', '/uploads/config', undefined, s.fa.token);
    assert.equal(cfg.body.enabled, true);
    assert.equal(cfg.body.maxFiles, 5);
  });

  test('icazəsiz fayl, uyğunsuz MIME və böyük ölçü rədd edilir', async () => {
    const exe = await api('POST', '/uploads/sign', { name: 'setup.exe', size: 100, mime: 'application/x-msdownload' }, s.mf.token);
    assert.equal(exe.status, 400);
    const fake = await api('POST', '/uploads/sign', { name: 'şəkil.png', size: 100, mime: 'text/html' }, s.mf.token);
    assert.equal(fake.status, 400);
    const big = await api('POST', '/uploads/sign', { name: 'video.mp4', size: 80 * 1024 * 1024, mime: 'video/mp4' }, s.mf.token);
    assert.equal(big.status, 400);
    assert.match(big.body.message, /50 MB/);
    const ok = await api('POST', '/uploads/sign', { name: 'Plan.PDF', size: 2048, mime: 'application/pdf' }, s.mf.token);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.kind, 'raw');
    assert.ok(ok.body.publicId.startsWith(`elachihub/${s.mf.user.id}/`) && ok.body.publicId.endsWith('.pdf'));
  });

  test('mentor tapşırığa material əlavə edir; yalnız qrup mentisi linki görür', async () => {
    const pdf = await upload(s.mf.token, 'Plan.pdf', 'application/pdf', 4000);
    const img = await upload(s.mf.token, 'nümunə.jpg', 'image/jpeg', 9000);
    const t = await api('POST', '/tasks', { title: 'Materiallı iş', type: 'group', deadline: inHours(30), attachments: [pdf, img] }, s.mf.token);
    assert.equal(t.status, 201, JSON.stringify(t.body));
    assert.equal(t.body.attachments.length, 2);
    assert.equal(t.body.attachments[0].size, 4000);
    s.ftask = t.body;

    const mine = await api('GET', '/tasks', undefined, s.fa.token);
    const seen = mine.body.find((x: { _id: string }) => x._id === t.body._id);
    assert.equal(seen.attachments[1].url, `https://files.test/${img.publicId}`);
    assert.equal(seen.attachments[1].downloadUrl, `https://files.test/${img.publicId}?dl=1`);

    const stranger = await api('GET', '/tasks', undefined, s.fo.token);
    assert.ok(!stranger.body.some((x: { _id: string }) => x._id === t.body._id));
  });

  test('başqasının faylı, yüklənməmiş fayl, saxta format və limitdən çox fayl bağlanmır', async () => {
    const theirs = await upload(s.fa.token, 'menti.pdf', 'application/pdf', 100);
    const steal = await api('PATCH', `/tasks/${s.ftask._id}`, { attachments: [theirs] }, s.mf.token);
    assert.equal(steal.status, 400);

    const missing = await api('PATCH', `/tasks/${s.ftask._id}`,
      { attachments: [{ publicId: `elachihub/${s.mf.user.id}/yoxdur.pdf`, kind: 'raw', name: 'yoxdur.pdf' }] }, s.mf.token);
    assert.equal(missing.status, 400);

    const disguised = await upload(s.mf.token, 'şəkil.png', 'image/png', 100, 'gif');
    const bad = await api('PATCH', `/tasks/${s.ftask._id}`, { attachments: [disguised] }, s.mf.token);
    assert.equal(bad.status, 400);
    assert.ok(destroyed.includes(disguised.publicId));

    const many = [];
    for (let i = 0; i < 6; i++) many.push(await upload(s.mf.token, `f${i}.pdf`, 'application/pdf', 10));
    const tooMany = await api('PATCH', `/tasks/${s.ftask._id}`, { attachments: many }, s.mf.token);
    assert.equal(tooMany.status, 400);
  });

  test('mentor bir materialı çıxarır: fayl Cloudinary-dən silinir, qalan dəyişmir', async () => {
    const keep = s.ftask.attachments[0];
    const drop = s.ftask.attachments[1];
    const r = await api('PATCH', `/tasks/${s.ftask._id}`, { attachments: [keep] }, s.mf.token);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.attachments.map((a: { publicId: string }) => a.publicId), [keep.publicId]);
    assert.ok(destroyed.includes(drop.publicId));
    assert.ok(!destroyed.includes(keep.publicId));
  });

  test('menti yalnız fayl ilə təhvil verir; mentor faylı görür, başqa menti görmür', async () => {
    const empty = await api('POST', `/tasks/${s.ftask._id}/submit`, { submissionNote: '' }, s.fa.token);
    assert.equal(empty.status, 400);

    const vid = await upload(s.fa.token, 'təqdimat.mp4', 'video/mp4', 20 * 1024 * 1024);
    const sub = await api('POST', `/tasks/${s.ftask._id}/submit`, { submissionNote: '', attachments: [vid] }, s.fa.token);
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    assert.equal(sub.body.progress.attachments[0].kind, 'video');

    const mentorView = await api('GET', '/tasks', undefined, s.mf.token);
    const row = mentorView.body
      .find((x: { _id: string }) => x._id === s.ftask._id)
      .assignees.find((a: { mentee: { _id: string } }) => a.mentee._id === s.fa.user.id);
    assert.equal(row.attachments[0].url, `https://files.test/${vid.publicId}`);

    const peer = await api('GET', '/tasks', undefined, s.fb.token);
    const peerTask = peer.body.find((x: { _id: string }) => x._id === s.ftask._id);
    assert.equal(peerTask.myProgress.attachments.length, 0);
  });

  test('başqa qrupun mentisi təhvilə fayl bağlaya bilmir', async () => {
    const f = await upload(s.fo.token, 'iş.pdf', 'application/pdf', 100);
    const r = await api('POST', `/tasks/${s.ftask._id}/submit`, { attachments: [f] }, s.fo.token);
    assert.ok(r.status === 403 || r.status === 404);
  });

  test('tapşırıq silinəndə material və təhvil faylları silinir', async () => {
    const taskFile = s.ftask.attachments[0].publicId;
    const mentee = await api('GET', '/tasks', undefined, s.fa.token);
    const menteeFile = mentee.body.find((x: { _id: string }) => x._id === s.ftask._id).myProgress.attachments[0].publicId;
    const r = await api('DELETE', `/tasks/${s.ftask._id}`, undefined, s.mf.token);
    assert.equal(r.status, 200);
    assert.ok(destroyed.includes(taskFile));
    assert.ok(destroyed.includes(menteeFile));
  });

  test('seriya surətləri faylı paylaşır: biri silinəndə fayl qalır', async () => {
    const pdf = await upload(s.mf.token, 'seriya.pdf', 'application/pdf', 100);
    const r = await api('POST', '/tasks', { title: 'Seriya', type: 'group', repeatWeeks: 2, deadline: inHours(30), attachments: [pdf] }, s.mf.token);
    assert.equal(r.status, 201);
    await api('DELETE', `/tasks/${r.body[0]._id}`, undefined, s.mf.token);
    assert.ok(!destroyed.includes(pdf.publicId));
    await api('DELETE', `/tasks/${r.body[1]._id}`, undefined, s.mf.token);
    assert.ok(destroyed.includes(pdf.publicId));
  });

  test('təsdiqlənməmiş menti imza ala bilmir; bir istifadəçi saatda 100 imzadan çox ala bilmir', async () => {
    const mentor = await register('Mentor Lim', 'mentor', await createInvite('Mentor Lim'));
    const pending = await register('Menti Gözləyən', 'mentee', mentor.body.user.inviteCode);
    const sign = (token: string) => api('POST', '/uploads/sign', { name: 'a.pdf', size: 10, mime: 'application/pdf' }, token);
    assert.equal((await sign(pending.body.token)).status, 403);

    for (let i = 0; i < 100; i++) assert.equal((await sign(mentor.body.token)).status, 200);
    const over = await sign(mentor.body.token);
    assert.equal(over.status, 429);
    assert.match(over.body.message, /Bir saatda/);
    // Limit istifadəçiyə görədir: başqa mentor imza almağa davam edir
    assert.equal((await sign(s.mf.token)).status, 200);
  });

  test('planlayıcı 24 saatdan köhnə bağlanmamış faylları silir, bağlı və təzə fayllara toxunmur', async () => {
    const old = new Date(Date.now() - 25 * 3600_000);
    const orphan = await upload(s.mf.token, 'yetim.pdf', 'application/pdf', 100);
    const fresh = await upload(s.mf.token, 'teze.pdf', 'application/pdf', 100);
    const kept = await upload(s.mf.token, 'bagli.pdf', 'application/pdf', 100);
    const t = await api('POST', '/tasks', { title: 'Bağlı fayl', type: 'personal', deadline: inHours(30), attachments: [kept] }, s.mf.token);
    assert.equal(t.status, 201);
    uploaded.get(orphan.publicId)!.createdAt = old;
    uploaded.get(kept.publicId)!.createdAt = old;

    const call = (auth?: string) =>
      fetch(`${base}/api/internal/cleanup-files`, { method: 'POST', headers: auth ? { Authorization: auth } : {} });
    assert.equal((await call()).status, 404);
    assert.equal((await call('Bearer wrong')).status, 404);
    const r = await call(`Bearer ${process.env.CRON_SECRET}`);
    assert.equal(r.status, 200);
    assert.ok((await r.json()).deleted >= 1);
    assert.ok(destroyed.includes(orphan.publicId));
    assert.ok(!destroyed.includes(fresh.publicId));
    assert.ok(!destroyed.includes(kept.publicId));
  });

  test('xidmət qurulmayıbsa imza 503 qaytarır', async () => {
    storage.enabled = false;
    try {
      const r = await api('POST', '/uploads/sign', { name: 'a.pdf', size: 10, mime: 'application/pdf' }, s.mf.token);
      assert.equal(r.status, 503);
      assert.equal((await api('GET', '/uploads/config', undefined, s.mf.token)).body.enabled, false);
    } finally {
      storage.enabled = true;
    }
  });
});

describe('Push bildirişləri (Web Push)', () => {
  // Real push xidmətinə sorğu getmir: saxta göndərici çağırışları yaddaşda saxlayır
  const sent: { endpoint: string; msg: PushMessage }[] = [];
  const real = { ...pusher };
  const fcm = (id: string) => `https://fcm.googleapis.com/fcm/send/${id}`;
  const keys = { p256dh: 'BPk', auth: 'au' };
  /** notify push-u gözləmədən göndərir; nəticəni qısa müddət gözləyirik */
  const settle = async (check: () => boolean | Promise<boolean>) => {
    for (let i = 0; i < 50 && !(await check()); i++) await new Promise((r) => setTimeout(r, 10));
  };

  before(() => {
    Object.assign(pusher, {
      enabled: true,
      publicKey: 'test-public-key',
      send: async (target: { endpoint: string }, msg: PushMessage) => {
        if (target.endpoint.endsWith('/dead')) throw Object.assign(new Error('gone'), { statusCode: 410 });
        sent.push({ endpoint: target.endpoint, msg });
      },
    });
  });
  after(() => Object.assign(pusher, real));

  test('hazırlıq: mentor və təsdiqli menti', async () => {
    s.pm = (await register('Mentor Pu', 'mentor', await createInvite('Mentor Pu'))).body;
    s.pa = (await register('Menti Pa', 'mentee', s.pm.user.inviteCode)).body;
    await api('POST', `/mentor/mentees/${s.pa.user.id}/approve`, undefined, s.pm.token);
    const cfg = await api('GET', '/push/config', undefined, s.pa.token);
    assert.deepEqual(cfg.body, { enabled: true, publicKey: 'test-public-key' });
  });

  test('yalnız tanınmış push xidmətinin https ünvanı qəbul olunur (SSRF)', async () => {
    for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.test/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x']) {
      const r = await api('POST', '/push/subscriptions', { endpoint, keys }, s.pa.token);
      assert.equal(r.status, 400, endpoint);
    }
    assert.equal(await PushSubscription.countDocuments(), 0);
  });

  test('tapşırıq veriləndə mentinin cihazına push gedir; ölü abunəlik silinir', async () => {
    assert.equal((await api('POST', '/push/subscriptions', { endpoint: fcm('pa'), keys }, s.pa.token)).status, 201);
    assert.equal((await api('POST', '/push/subscriptions', { endpoint: fcm('dead'), keys }, s.pa.token)).status, 201);

    const t = await api('POST', '/tasks', { title: 'Esse yaz', type: 'group', deadline: inHours(30) }, s.pm.token);
    assert.equal(t.status, 201);
    await settle(async () => sent.length > 0 && (await PushSubscription.countDocuments({ endpoint: fcm('dead') })) === 0);

    const got = sent.find((x) => x.endpoint === fcm('pa'));
    assert.ok(got, 'push göndərilmədi');
    // Başlıq nə baş verdiyini deyir, tətbiq adını təkrarlamır (iOS "from ƏlaçıHub" əlavə edir)
    assert.equal(got.msg.title, 'Yeni qrup tapşırığı');
    assert.equal(got.msg.body, '"Esse yaz"');
    assert.equal(got.msg.url, `/?tapsiriq=${t.body._id}`);
    assert.equal(await PushSubscription.countDocuments({ endpoint: fcm('dead') }), 0);
  });

  test('hər bildiriş növünün öz başlığı var; mətn başlığı təkrarlamır', async () => {
    assert.equal((await api('POST', '/push/subscriptions', { endpoint: fcm('pm'), keys }, s.pm.token)).status, 201);
    const last = async (endpoint: string, n: number) => {
      await settle(() => sent.filter((x) => x.endpoint === endpoint).length >= n);
      return sent.filter((x) => x.endpoint === endpoint)[n - 1]?.msg;
    };
    const count = (endpoint: string) => sent.filter((x) => x.endpoint === endpoint).length;

    let n = count(fcm('pa'));
    const t = await api('POST', '/tasks', { title: 'Plan', type: 'private', assignedToId: s.pa.user.id, deadline: inHours(30) }, s.pm.token);
    assert.equal(t.status, 201);
    assert.deepEqual(await last(fcm('pa'), ++n), { title: 'Yeni fərdi tapşırıq', body: '"Plan"', url: `/?tapsiriq=${t.body._id}` });

    let m = count(fcm('pm'));
    assert.equal((await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: 'Hazırdır' }, s.pa.token)).status, 200);
    assert.deepEqual(await last(fcm('pm'), ++m), { title: 'Yeni təhvil', body: 'Menti Pa: "Plan"', url: `/?tapsiriq=${t.body._id}` });

    const review = { decision: 'request_changes', menteeId: s.pa.user.id, feedback: 'Bir az da' };
    assert.equal((await api('POST', `/tasks/${t.body._id}/review`, review, s.pm.token)).status, 200);
    assert.deepEqual(await last(fcm('pa'), ++n), { title: 'Düzəliş istənilir', body: '"Plan"', url: `/?tapsiriq=${t.body._id}` });

    assert.equal((await api('POST', `/tasks/${t.body._id}/comments`, { text: 'Sualım var' }, s.pa.token)).status, 201);
    assert.deepEqual(await last(fcm('pm'), ++m), { title: 'Yeni şərh', body: 'Menti Pa · "Plan": Sualım var', url: `/?tapsiriq=${t.body._id}` });

    assert.ok(sent.every((x) => !x.msg.title.includes('ƏlaçıHub')));
  });

  test('eyni brauzerdə başqa hesab yazılanda abunəlik ona keçir; silmək yalnız öz abunəliyini silir', async () => {
    await api('POST', '/push/subscriptions', { endpoint: fcm('pa'), keys }, s.pm.token);
    const sub = await PushSubscription.findOne({ endpoint: fcm('pa') });
    assert.equal(String(sub?.userId), s.pm.user.id);

    await api('DELETE', '/push/subscriptions', { endpoint: fcm('pa') }, s.pa.token);
    assert.equal(await PushSubscription.countDocuments({ endpoint: fcm('pa') }), 1);
    await api('DELETE', '/push/subscriptions', { endpoint: fcm('pa') }, s.pm.token);
    assert.equal(await PushSubscription.countDocuments({ endpoint: fcm('pa') }), 0);
  });

  test('xidmət qurulmayıbsa abunəlik 503 qaytarır', async () => {
    pusher.enabled = false;
    try {
      const r = await api('POST', '/push/subscriptions', { endpoint: fcm('x'), keys }, s.pa.token);
      assert.equal(r.status, 503);
    } finally {
      pusher.enabled = true;
    }
  });
});

describe('Şifrə sıfırlama: mentorun verdiyi birdəfəlik kod', () => {
  const email = (body: { user: { email: string } }) => body.user.email;
  const reset = (e: string, code: string, newPassword = 'YeniParol456!') =>
    api('POST', '/auth/reset-password', { email: e, code, newPassword });
  const issue = (menteeId: string, token: string) => api('POST', `/mentor/mentees/${menteeId}/reset-code`, undefined, token);

  test('hazırlıq: iki mentor, təsdiqli menti', async () => {
    s.rm = (await register('Mentor Re', 'mentor', await createInvite('Mentor Re'))).body;
    s.rx = (await register('Mentor Rx', 'mentor', await createInvite('Mentor Rx'))).body;
    s.ra = (await register('Menti Ra', 'mentee', s.rm.user.inviteCode)).body;
    await api('POST', `/mentor/mentees/${s.ra.user.id}/approve`, undefined, s.rm.token);
  });

  test('kodu yalnız mentinin öz mentoru yarada bilər', async () => {
    assert.equal((await issue(s.ra.user.id, s.rx.token)).status, 404);
    assert.equal((await issue(s.ra.user.id, s.ra.token)).status, 403);
  });

  test('mentor kod yaradır, menti xəbərdar olur; kodla yeni şifrə qoyulur, köhnə sessiya bağlanır', async () => {
    const r = await issue(s.ra.user.id, s.rm.token);
    assert.equal(r.status, 201);
    assert.match(r.body.code, /^RST-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const n = await api('GET', '/notifications', undefined, s.ra.token);
    assert.equal(n.body.items[0].type, 'password_reset');

    // Səhv e-poçt və ya səhv kod: eyni cavab
    const wrongEmail = await reset('yoxdur@test.az', r.body.code);
    const wrongCode = await reset(email(s.ra), 'RST-AAAA-AAAA');
    assert.equal(wrongEmail.status, 400);
    assert.equal(wrongCode.status, 400);
    assert.equal(wrongEmail.body.message, wrongCode.body.message);
    assert.equal((await reset(email(s.ra), r.body.code, 'qısa')).status, 400);

    // Kiçik hərf və boşluqla da qəbul olunur
    const ok = await reset(email(s.ra), ` ${r.body.code.toLowerCase()} `);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.ok(ok.body.token);
    assert.equal((await api('GET', '/auth/me', undefined, s.ra.token)).status, 401);
    assert.equal((await api('POST', '/auth/login', { email: email(s.ra), password: 'YeniParol456!' })).status, 200);
    // Kod birdəfəlikdir
    assert.equal((await reset(email(s.ra), r.body.code, 'BaşqaParol789!')).status, 400);
    s.ra.token = ok.body.token;
  });

  test('5 səhv cəhddən sonra kod yanır', async () => {
    const r = await issue(s.ra.user.id, s.rm.token);
    for (let i = 0; i < 5; i++) assert.equal((await reset(email(s.ra), 'RST-AAAA-AAAA')).status, 400);
    assert.equal((await reset(email(s.ra), r.body.code)).status, 400);
  });

  test('vaxtı bitmiş kod qəbul olunmur; yeni kod köhnəsini əvəz edir', async () => {
    const first = await issue(s.ra.user.id, s.rm.token);
    const second = await issue(s.ra.user.id, s.rm.token);
    assert.equal((await reset(email(s.ra), first.body.code)).status, 400);

    await User.updateOne({ _id: s.ra.user.id }, { $set: { resetCodeExpiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await reset(email(s.ra), second.body.code)).status, 400);
  });
});

describe('Ehtiyat nüsxəsi', () => {
  test('export → silinmə → import bazanı tipləri ilə birgə bərpa edir', async () => {
    const usersBefore = await User.countDocuments();
    const tasksBefore = await Task.countDocuments();
    const sample = await Task.findOne().lean();
    assert.ok(sample && usersBefore > 0 && tasksBefore > 0);

    const { data, counts } = await exportDatabase();
    assert.equal(counts.users, usersBefore);
    assert.equal(readBackup(data).meta.counts.tasks, tasksBefore);

    await User.deleteMany({});
    await Task.deleteMany({});
    assert.equal((await api('POST', '/auth/login', { email: s.ra.user.email, password: 'YeniParol456!' })).status, 401);

    const restored = await importDatabase(data);
    assert.equal(restored.users, usersBefore);
    assert.equal(await Task.countDocuments(), tasksBefore);

    const back = await Task.findById(sample._id).lean();
    assert.ok(back);
    assert.ok(back.deadline instanceof Date);
    assert.equal(back.deadline.getTime(), sample.deadline.getTime());
    assert.ok(back.creatorId instanceof mongoose.Types.ObjectId);
    assert.ok(back.creatorId.equals(sample.creatorId));
    assert.equal((await api('POST', '/auth/login', { email: s.ra.user.email, password: 'YeniParol456!' })).status, 200);
  });

  test('zədəli fayl rədd olunur', () => {
    assert.throws(() => readBackup(Buffer.from('salam')), /ehtiyat nüsxəsi/);
  });
});

describe('update-user skripti', () => {
  test('ad və e-poçtu yoxlayıb dəyişir; --yes olmadan toxunmur', async () => {
    const a = (await register('Səhv Adlı', 'mentor', await createInvite('Səhv Adlı'))).body;
    const b = (await register('Başqa Mentor', 'mentor', await createInvite('Başqa Mentor'))).body;
    const oldEmail = a.user.email;

    const preview = await updateUser(oldEmail, { fullName: '  Düzgün Ad ', email: 'DUZGUN@test.az' }, false);
    assert.deepEqual(preview.map((c) => c.to), ['Düzgün Ad', 'duzgun@test.az']);
    assert.equal((await User.findById(a.user.id))?.fullName, 'Səhv Adlı');

    await assert.rejects(updateUser(oldEmail, { email: b.user.email }, true), /artıq başqa hesabda/);
    await assert.rejects(updateUser(oldEmail, { email: 'yanlis' }, true), /düzgün deyil/);
    await assert.rejects(updateUser(oldEmail, { fullName: 'A' }, true), /ən azı 3/);
    await assert.rejects(updateUser('yoxdur@test.az', { fullName: 'Kimsə Adı' }, true), /tapılmadı/);

    await updateUser(oldEmail, { fullName: 'Düzgün Ad', email: 'duzgun@test.az' }, true);
    const me = await api('GET', '/auth/me', undefined, a.token);
    assert.equal(me.status, 200);
    assert.equal(me.body.fullName, 'Düzgün Ad');
    assert.equal((await api('POST', '/auth/login', { email: 'duzgun@test.az', password: 'Parol123!' })).status, 200);
    assert.deepEqual(await updateUser('duzgun@test.az', { fullName: 'Düzgün Ad' }, true), []);
  });
});

describe('Əməliyyat sabitliyi: sağlamlıq, xəta hesabatı, CORS, paralel qərar, şərh limiti', () => {
  test('hazırlıq: mentor və 2 təsdiqli menti', async () => {
    const mentor = await register('Mentor Op', 'mentor', await createInvite('Mentor Op'));
    s.mop = mentor.body;
    for (const key of ['opa', 'opb'] as const) {
      s[key] = (await register(`Menti ${key.toUpperCase()}x`, 'mentee', mentor.body.user.inviteCode)).body;
      await api('POST', `/mentor/mentees/${s[key].user.id}/approve`, undefined, s.mop.token);
    }
  });

  test('sağlamlıq yoxlaması baza bağlantısını da bildirir', async () => {
    const r = await api('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.db, 'ok');
  });

  test('brauzer xətası qəbul olunur, yanlış formatda 400', async () => {
    assert.equal((await api('POST', '/client-errors', { message: 'TypeError: x', url: '/' })).status, 204);
    assert.equal((await api('POST', '/client-errors', { message: 5 })).status, 400);
  });

  test('icazəsiz origin-ə CORS başlığı verilmir', async () => {
    const evil = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null);
    const ok = await fetch(`${base}/api/health`, { headers: { Origin: env.clientOrigins[0] } });
    assert.equal(ok.headers.get('access-control-allow-origin'), env.clientOrigins[0]);
  });

  test('mentor təsdiqi ilə menti geri götürməsi eyni anda gələndə yalnız biri keçir', async () => {
    const t = await api('POST', '/tasks', { title: 'Paralel', type: 'private', assignedToId: s.opa.user.id, deadline: inHours(30) }, s.mop.token);
    for (let round = 0; round < 5; round++) {
      assert.equal((await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: `cəhd ${round}` }, s.opa.token)).status, 200);
      const [review, withdraw] = await Promise.all([
        api('POST', `/tasks/${t.body._id}/review`, { decision: 'request_changes', feedback: 'düzəlt' }, s.mop.token),
        api('PATCH', `/tasks/${t.body._id}/status`, { status: 'in_progress' }, s.opa.token),
      ]);
      assert.deepEqual([review.status, withdraw.status].sort(), [200, 409], `round ${round}`);
    }
  });

  test('mentor düzəliş istədikdən sonra gələn geri götürmə 409 alır (yarışın gec gələn tərəfi)', async () => {
    const t = await api('POST', '/tasks', { title: 'Gec geri götürmə', type: 'private', assignedToId: s.opa.user.id, deadline: inHours(30) }, s.mop.token);
    assert.equal((await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: 'iş' }, s.opa.token)).status, 200);
    assert.equal((await api('POST', `/tasks/${t.body._id}/review`, { decision: 'request_changes', feedback: 'düzəlt' }, s.mop.token)).status, 200);
    const late = await api('PATCH', `/tasks/${t.body._id}/status`, { status: 'in_progress' }, s.opa.token);
    assert.equal(late.status, 409);
    const mine = await api('GET', '/tasks', undefined, s.opa.token);
    const row = mine.body.find((x: { _id: string }) => x._id === t.body._id);
    assert.equal(row.myProgress.status, 'changes_requested');
    // Menti düzəldib yenidən təhvil verə bilir
    assert.equal((await api('POST', `/tasks/${t.body._id}/submit`, { submissionNote: 'düzəldildi' }, s.opa.token)).status, 200);
  });

  test('şərh sayı 100-ü keçəndə ən köhnəsi düşür', async () => {
    const t = await api('POST', '/tasks', { title: 'Çox şərh', type: 'private', assignedToId: s.opb.user.id, deadline: inHours(30) }, s.mop.token);
    const old = Array.from({ length: 100 }, (_, i) => ({ by: s.opb.user.id, text: `şərh ${i}`, at: new Date(Date.now() - (100 - i) * 1000) }));
    await TaskProgress.updateOne({ taskId: t.body._id, menteeId: s.opb.user.id }, { $set: { comments: old } });
    const r = await api('POST', `/tasks/${t.body._id}/comments`, { text: 'ən yeni' }, s.opb.token);
    assert.equal(r.status, 201);
    assert.equal(r.body.comments.length, 100);
    assert.equal(r.body.comments[0].text, 'şərh 1');
    assert.equal(r.body.comments.at(-1).text, 'ən yeni');
    s.opbTask = t.body;
  });

  test('qrupdan çıxarılan menti şərh yaza və "oxundu" deyə bilmir', async () => {
    assert.equal((await api('DELETE', `/mentor/mentees/${s.opb.user.id}`, undefined, s.mop.token)).status, 200);
    const comment = await api('POST', `/tasks/${s.opbTask._id}/comments`, { text: 'salam' }, s.opb.token);
    const seen = await api('POST', `/tasks/${s.opbTask._id}/comments/seen`, {}, s.opb.token);
    assert.equal(comment.status, 404);
    assert.equal(seen.status, 404);
  });
});

describe('Koordinator skriptləri (ayrı prosesdə, test bazasında)', () => {
  /** Skripti real CLI kimi işə salır; MONGO_URI açıq ötürülür ki, .env-dəki real baza heç vaxt istifadə olunmasın */
  const runScript = async (file: string, args: string[]) => {
    const { execFile } = await import('node:child_process');
    const uri = mongo.getUri('elachihub_test');
    assert.match(uri, /^mongodb:\/\/127\.0\.0\.1/);
    return new Promise<{ code: number; out: string }>((resolve) => {
      execFile(process.execPath, ['--import', 'tsx', `src/scripts/${file}`, ...args], { env: { ...process.env, MONGO_URI: uri } }, (err, stdout, stderr) =>
        resolve({ code: err ? Number(err.code ?? 1) : 0, out: stdout + stderr })
      );
    });
  };

  test('hazırlıq: iki mentor və menti', async () => {
    s.sa = (await register('Mentor Sa', 'mentor', await createInvite('Mentor Sa'))).body;
    s.sb = (await register('Mentor Sb', 'mentor', await createInvite('Mentor Sb'))).body;
    s.sm = (await register('Menti Smx', 'mentee', s.sa.user.inviteCode)).body;
    await api('POST', `/mentor/mentees/${s.sm.user.id}/approve`, undefined, s.sa.token);
  });

  test('transfer-mentees: menti yeni mentora təsdiqlənmiş keçir', async () => {
    const r = await runScript('transferMentees.ts', ['--mentee', s.sm.user.email, '--to', s.sb.user.email]);
    assert.equal(r.code, 0, r.out);
    const list = await api('GET', '/mentor/mentees', undefined, s.sb.token);
    assert.ok(list.body.approved.some((m: { id: string }) => m.id === s.sm.user.id));
    assert.ok(!(await api('GET', '/mentor/mentees', undefined, s.sa.token)).body.approved.some((m: { id: string }) => m.id === s.sm.user.id));
  });

  test('deactivate-user: mentisi olan mentor bağlanmır; menti bağlananda sessiyası dərhal bitir', async () => {
    const blocked = await runScript('deactivateUser.ts', ['--email', s.sb.user.email]);
    assert.notEqual(blocked.code, 0);
    assert.match(blocked.out, /mentisi var/);

    const r = await runScript('deactivateUser.ts', ['--email', s.sm.user.email]);
    assert.equal(r.code, 0, r.out);
    assert.equal((await api('GET', '/auth/me', undefined, s.sm.token)).status, 401);
    assert.equal((await api('POST', '/auth/login', { email: s.sm.user.email, password: 'Parol123!' })).status, 403);
  });

  test('delete-user: --yes olmadan toxunmur; təsdiqlə istifadəçi və tapşırıqları silinir', async () => {
    const t = await api('POST', '/tasks', { title: 'Silinəcək', type: 'personal', deadline: inHours(30) }, s.sa.token);
    const preview = await runScript('deleteUser.ts', ['--email', s.sa.user.email]);
    assert.equal(preview.code, 0, preview.out);
    assert.ok(await User.exists({ _id: s.sa.user.id }));

    const r = await runScript('deleteUser.ts', ['--email', s.sa.user.email, '--yes']);
    assert.equal(r.code, 0, r.out);
    assert.equal(await User.exists({ _id: s.sa.user.id }), null);
    assert.equal(await Task.exists({ _id: t.body._id }), null);
  });
});

describe('Qrupla paylaşılan təhvillər: kim nəyi görür', () => {
  const uploaded = new Map<string, { bytes: number; format: string }>();
  const real = { ...storage };
  before(() => {
    Object.assign(storage, {
      enabled: true,
      signUpload: (publicId: string, kind: string) => ({ uploadUrl: `https://upload.test/${kind}`, fields: { public_id: publicId } }),
      inspect: async (publicId: string) => uploaded.get(publicId) ?? null,
      url: (publicId: string, _k: string, _f: string, download = false, ttlS = 7200) => `https://files.test/${publicId}?ttl=${ttlS}${download ? '&dl=1' : ''}`,
    });
  });
  after(() => Object.assign(storage, real));

  const upload = async (token: string, name: string) => {
    const r = await api('POST', '/uploads/sign', { name, size: 3000, mime: 'application/pdf' }, token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    uploaded.set(r.body.publicId, { bytes: 3000, format: 'pdf' });
    return { publicId: r.body.publicId as string, kind: r.body.kind as string, name };
  };
  const shared = (taskId: string, token: string) => api('GET', `/tasks/${taskId}/shared`, undefined, token);
  const approve = (taskId: string, menteeId: string) => api('POST', `/tasks/${taskId}/review`, { menteeId, decision: 'approve' }, s.sh.token);

  test('hazırlıq: mentor, 4 menti, başqa qrupdan menti', async () => {
    s.sh = (await register('Mentor Sh', 'mentor', await createInvite('Mentor Sh'))).body;
    for (const key of ['sha', 'shb', 'shc', 'shd'] as const) {
      s[key] = (await register(`Menti ${key.toUpperCase()}q`, 'mentee', s.sh.user.inviteCode)).body;
      await api('POST', `/mentor/mentees/${s[key].user.id}/approve`, undefined, s.sh.token);
    }
    s.sho = (await register('Mentor Sho', 'mentor', await createInvite('Mentor Sho'))).body;
    s.shx = (await register('Menti Shxq', 'mentee', s.sho.user.inviteCode)).body;
    await api('POST', `/mentor/mentees/${s.shx.user.id}/approve`, undefined, s.sho.token);

    const t = await api('POST', '/tasks', { title: 'Esse', type: 'group', deadline: inHours(30) }, s.sh.token);
    assert.equal(t.body.allowSharing, true);
    s.shTask = t.body;
  });

  test('paylaşma susmaya görə bağlıdır və yalnız qrup tapşırığında mümkündür', async () => {
    const plain = await api('POST', `/tasks/${s.shTask._id}/submit`, { submissionNote: 'B işi' }, s.shb.token);
    assert.equal(plain.body.progress.shareWithGroup, false);
    assert.equal((await api('PATCH', `/tasks/${s.shTask._id}/status`, { status: 'in_progress' }, s.shb.token)).status, 200);

    const priv = await api('POST', '/tasks', { title: 'Fərdi', type: 'private', assignedToId: s.shd.user.id, deadline: inHours(30) }, s.sh.token);
    assert.equal((await api('POST', `/tasks/${priv.body._id}/submit`, { submissionNote: 'x', shareWithGroup: true }, s.shd.token)).status, 400);
    assert.equal((await api('PATCH', `/tasks/${priv.body._id}/share`, { share: true }, s.shd.token)).status, 400);
    assert.equal((await api('POST', '/tasks', { title: 'Şəxsi', type: 'personal', deadline: inHours(30), allowSharing: true }, s.shd.token)).status, 400);

    const closed = await api('POST', '/tasks', { title: 'Bağlı', type: 'group', deadline: inHours(30), allowSharing: false }, s.sh.token);
    assert.equal((await api('POST', `/tasks/${closed.body._id}/submit`, { submissionNote: 'x', shareWithGroup: true }, s.shd.token)).status, 400);
    assert.equal((await api('POST', `/tasks/${closed.body._id}/submit`, { submissionNote: 'x' }, s.shd.token)).status, 200);
    assert.equal((await api('PATCH', `/tasks/${closed.body._id}/share`, { share: true }, s.shd.token)).status, 400);
  });

  test('işi təhvil verməyən paylaşa bilmir', async () => {
    assert.equal((await api('PATCH', `/tasks/${s.shTask._id}/share`, { share: true }, s.shc.token)).status, 409);
  });

  test('paylaşılmış iş yalnız mentor təsdiqləyəndən sonra görünür', async () => {
    const file = await upload(s.sha.token, 'esse.pdf');
    const r = await api('POST', `/tasks/${s.shTask._id}/submit`, { submissionNote: 'A-nın essesi', attachments: [file], shareWithGroup: true }, s.sha.token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.progress.shareWithGroup, true);
    assert.equal((await api('POST', `/tasks/${s.shTask._id}/submit`, { submissionNote: 'B işi' }, s.shb.token)).status, 200);

    assert.deepEqual((await shared(s.shTask._id, s.shb.token)).body, []);
    await api('POST', `/tasks/${s.shTask._id}/comments`, { text: 'GİZLİ ŞƏRH', menteeId: s.sha.user.id }, s.sh.token);
    assert.equal((await api('POST', `/tasks/${s.shTask._id}/review`, { menteeId: s.sha.user.id, decision: 'approve', feedback: 'GİZLİ RƏY' }, s.sh.token)).status, 200);
    assert.equal((await shared(s.shTask._id, s.shb.token)).body.length, 1);
  });

  test('cavabda yalnız icazəli sahələr var: rəy, şərh, tarixçə, e-poçt getmir', async () => {
    const r = await shared(s.shTask._id, s.shb.token);
    const [item] = r.body;
    assert.deepEqual(Object.keys(item).sort(), ['attachments', 'author', 'submissionNote', 'submittedAt']);
    assert.deepEqual(Object.keys(item.author).sort(), ['fullName', 'id']);
    assert.equal(item.author.id, s.sha.user.id);
    assert.equal(item.submissionNote, 'A-nın essesi');
    assert.equal(item.attachments.length, 1);
    assert.match(item.attachments[0].url, /ttl=900/);
    const raw = JSON.stringify(r.body);
    for (const secret of ['GİZLİ RƏY', 'GİZLİ ŞƏRH', s.sha.user.email, 'history', 'mentorFeedback', 'isLate', 'SeenAt']) {
      assert.ok(!raw.includes(secret), secret);
    }
  });

  test('öz işini hələ təhvil verməyən menti də təsdiqlənmiş paylaşılmış işi görür', async () => {
    const own = (await api('GET', '/tasks', undefined, s.shc.token)).body.find((t: { _id: string }) => t._id === s.shTask._id);
    assert.equal(own.myProgress.status, 'todo');
    const r = await shared(s.shTask._id, s.shc.token);
    assert.deepEqual(r.body.map((x: { author: { id: string } }) => x.author.id), [s.sha.user.id]);
  });

  test('"nümunə seçmə" funksiyası yoxdur', async () => {
    assert.equal((await api('POST', `/tasks/${s.shTask._id}/feature`, { menteeId: s.sha.user.id, featured: true }, s.sh.token)).status, 404);
  });

  test('öz işi, paylaşılmamış və təsdiqlənməmiş işlər siyahıya düşmür', async () => {
    assert.deepEqual((await shared(s.shTask._id, s.sha.token)).body, []);
    assert.equal((await approve(s.shTask._id, s.shb.user.id)).status, 200); // paylaşılmayıb
    assert.equal((await api('POST', `/tasks/${s.shTask._id}/submit`, { submissionNote: 'C işi', shareWithGroup: true }, s.shc.token)).status, 200);
    assert.equal(
      (await api('POST', `/tasks/${s.shTask._id}/review`, { menteeId: s.shc.user.id, decision: 'request_changes', feedback: 'düzəlt' }, s.sh.token)).status,
      200
    );
    const ids = (await shared(s.shTask._id, s.shd.token)).body.map((x: { author: { id: string } }) => x.author.id);
    assert.deepEqual(ids, [s.sha.user.id]);
    // Mentor da yalnız paylaşılmış və təsdiqlənmişləri görür
    assert.deepEqual((await shared(s.shTask._id, s.sh.token)).body.map((x: { author: { id: string } }) => x.author.id), [s.sha.user.id]);
  });

  test('başqa qrup, başqa mentor və tapşırığa daxil olmayan menti heç nə görmür', async () => {
    assert.equal((await shared(s.shTask._id, s.shx.token)).status, 404);
    assert.equal((await shared(s.shTask._id, s.sho.token)).status, 404);
    const subset = await api('POST', '/tasks', { title: 'Seçilmişlər', type: 'group', deadline: inHours(30), memberIds: [s.sha.user.id, s.shb.user.id] }, s.sh.token);
    assert.equal((await shared(subset.body._id, s.shd.token)).status, 404);
  });

  test('ümumi tapşırıq siyahısında başqasının təhvili yoxdur', async () => {
    const list = await api('GET', '/tasks', undefined, s.shb.token);
    assert.ok(!JSON.stringify(list.body).includes('A-nın essesi'));
  });

  test('paylaşma dayandırılanda dərhal gizlənir, yenidən açanda qayıdır', async () => {
    const off = await api('PATCH', `/tasks/${s.shTask._id}/share`, { share: false }, s.sha.token);
    assert.equal(off.status, 200);
    assert.equal(off.body.progress.shareWithGroup, false);
    assert.deepEqual((await shared(s.shTask._id, s.shb.token)).body, []);
    assert.equal((await api('PATCH', `/tasks/${s.shTask._id}/share`, { share: true }, s.sha.token)).status, 200);
    const back = await shared(s.shTask._id, s.shb.token);
    assert.equal(back.body.length, 1);
  });

  test('mentor tapşırıqda paylaşmanı bağlayanda hamıdan gizlənir, açanda qayıdır', async () => {
    assert.equal((await api('PATCH', `/tasks/${s.shTask._id}`, { allowSharing: false }, s.sh.token)).status, 200);
    assert.deepEqual((await shared(s.shTask._id, s.shb.token)).body, []);
    assert.equal((await api('PATCH', `/tasks/${s.shTask._id}`, { allowSharing: true }, s.sh.token)).status, 200);
    assert.equal((await shared(s.shTask._id, s.shb.token)).body.length, 1);
  });

  test('qrupdan çıxarılan müəllifin işi gizlənir; çıxarılan mentiyə 404', async () => {
    assert.equal((await api('DELETE', `/mentor/mentees/${s.sha.user.id}`, undefined, s.sh.token)).status, 200);
    assert.deepEqual((await shared(s.shTask._id, s.shb.token)).body, []);
    assert.equal((await shared(s.shTask._id, s.sha.token)).status, 404);
  });
});

describe('reset-all skripti (ayrı prosesdə, test bazasında, ən sonda)', () => {
  // Cloudinary açarları boş ötürülür: .env-də real açar olsa da, test heç vaxt real fayllara toxunmur
  const runReset = async (args: string[]) => {
    const { execFile } = await import('node:child_process');
    const uri = mongo.getUri('elachihub_test');
    assert.match(uri, /^mongodb:\/\/127\.0\.0\.1/);
    const env = { ...process.env, MONGO_URI: uri, CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '', CLOUDINARY_API_SECRET: '' };
    return new Promise<{ code: number; out: string }>((resolve) => {
      execFile(process.execPath, ['--import', 'tsx', 'src/scripts/resetAll.ts', ...args], { env }, (err, stdout, stderr) =>
        resolve({ code: err ? Number(err.code ?? 1) : 0, out: stdout + stderr })
      );
    });
  };

  test('--confirm olmadan yalnız sayları göstərir, heç nə silmir', async () => {
    const users = await User.countDocuments();
    assert.ok(users > 0);
    const r = await runReset([]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Baza: mongodb:\/\/127\.0\.0\.1:\d+\/elachihub_test/);
    assert.match(r.out, new RegExp(`users: ${users}`));
    assert.match(r.out, /Heç nə silinmədi/);
    assert.equal(await User.countDocuments(), users);
  });

  test('səhv baza adı ilə silmir', async () => {
    const r = await runReset(['--confirm', 'elachihub']);
    assert.notEqual(r.code, 0);
    assert.match(r.out, /eyni deyil/);
    assert.ok((await User.countDocuments()) > 0);
  });

  test('düzgün adla bütün kolleksiyaları boşaldır, indekslər qalır', async () => {
    const r = await runReset(['--confirm', 'elachihub_test']);
    assert.equal(r.code, 0, r.out);
    for (const model of [User, Task, TaskProgress, Notification, MentorInvite]) {
      assert.equal(await model.countDocuments(), 0, model.modelName);
    }
    const idx = await User.collection.indexes();
    assert.ok(idx.some((i) => i.key.email === 1 && i.unique), 'email unikal indeksi qalmalıdır');
  });
});
