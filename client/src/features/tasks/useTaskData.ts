import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import type { MenteeProgress, Role, TaskItem } from '../../types';

/**
 * Tapşırıqları və (mentor üçün) mentilərin irəliləyiş hesabatını yükləyir.
 * reload() hər əməliyyatdan sonra çağırılır.
 */
export function useTaskData(role: Role) {
  const { error } = useFeedback();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [menteesProgress, setMenteesProgress] = useState<MenteeProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [archivedCount, setArchivedCount] = useState(0);
  // İlk yükləmə alınmayıbsa boş siyahı "tapşırıq yoxdur" kimi görünməsin: səhifə xəta və təkrar cəhd göstərir
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const [tasksRes, progressRes] = await Promise.all([
      api.get<TaskItem[]>('/tasks'),
      role === 'mentor' ? api.get<MenteeProgress[]>('/tasks/mentees-progress') : null,
    ]);
    return {
      tasks: tasksRes.data,
      progress: progressRes?.data ?? [],
      archived: Number(tasksRes.headers['x-archived-count'] ?? 0) || 0,
    };
  }, [role]);

  const apply = useCallback((data: { tasks: TaskItem[]; progress: MenteeProgress[]; archived: number }) => {
    setTasks(data.tasks);
    setMenteesProgress(data.progress);
    setArchivedCount(data.archived);
    setFailed(false);
  }, []);

  const reload = useCallback(async () => {
    try {
      apply(await load());
    } catch (err) {
      error(getErrorMessage(err, 'Məlumatlar yüklənmədi'));
    }
  }, [load, apply, error]);

  const firstLoad = useCallback(() => {
    load()
      .then(apply)
      .catch((err) => {
        setFailed(true);
        error(getErrorMessage(err, 'Məlumatlar yüklənmədi'));
      })
      .finally(() => setLoading(false));
  }, [load, apply, error]);

  useEffect(firstLoad, [firstLoad]);

  const retry = useCallback(() => {
    setLoading(true);
    firstLoad();
  }, [firstLoad]);

  return { tasks, menteesProgress, archivedCount, loading, failed, retry, reload };
}

/** "Gecikir" hesablamaları üçün hər dəqiqə yenilənən cari vaxt */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
