import { writeFileSync } from 'node:fs';
import User from '../models/User';
import { menteesProgress } from '../services/progress';
import { runCli } from './_cli';

const USAGE = 'npm run report [-- --out hesabat.csv]';

const HEADERS = ['Mentor', 'Menti', 'E-poçt', 'Cəmi', 'Təsdiqlənib', 'Faiz', 'Yoxlamada', 'Gecikir', 'Gecikmiş təhvil'];
const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Bütün qruplar üzrə menti irəliləyişi: ekranda qısa cədvəl, istəyə görə CSV (Excel üçün UTF-8 BOM ilə) */
runCli(USAGE, { out: { type: 'string' } }, async (values) => {
  const mentors = await User.find({ role: 'mentor', deactivatedAt: null }).select('fullName').sort({ fullName: 1 });
  const rows: (string | number)[][] = [];
  const summary = [];

  for (const mentor of mentors) {
    const list = await menteesProgress(mentor._id);
    for (const m of list) {
      rows.push([mentor.fullName, m.fullName, m.email, m.totalTasks, m.doneTasks, m.completionRate, m.awaitingReview, m.overdueTasks, m.lateSubmissions]);
    }
    const total = list.reduce((n, m) => n + m.totalTasks, 0);
    const done = list.reduce((n, m) => n + m.doneTasks, 0);
    summary.push({
      Mentor: mentor.fullName,
      Mentilər: list.length,
      'Təsdiq %': total > 0 ? Math.round((done / total) * 100) : 0,
      Yoxlamada: list.reduce((n, m) => n + m.awaitingReview, 0),
      Gecikir: list.reduce((n, m) => n + m.overdueTasks, 0),
    });
  }

  if (summary.length === 0) {
    console.log('Aktiv mentor yoxdur.');
    return;
  }
  console.table(summary);

  if (typeof values.out === 'string') {
    const csv = [HEADERS, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    writeFileSync(values.out, `﻿${csv}\r\n`, 'utf8');
    console.log(`\n${rows.length} sətir yazıldı: ${values.out}\n`);
  }
});
