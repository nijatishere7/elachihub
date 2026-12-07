import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { getErrorMessage } from '../../services/api';
import { useFeedback } from '../../context/FeedbackContext';
import { currentSubscription, disablePush, enablePush, getPushConfig, isIosBrowser, pushSupported } from '../../services/push';
import { hintClass, panelClass, primaryButtonClass, secondaryButtonClass } from '../../components/ui';

type State = 'loading' | 'hidden' | 'ios' | 'unsupported' | 'denied' | 'off' | 'on';

/** Profil: bu cihazda telefon/brauzer bildirişlərini açıb-söndürmək */
export function PushSettings() {
  const { success, error } = useFeedback();
  const [state, setState] = useState<State>('loading');
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cfg = await getPushConfig().catch(() => null);
      let next: State;
      if (!cfg?.enabled || !cfg.publicKey) next = 'hidden';
      else if (isIosBrowser() && !pushSupported()) next = 'ios';
      else if (!pushSupported() || !(await navigator.serviceWorker.getRegistration())) next = 'unsupported';
      else if (Notification.permission === 'denied') next = 'denied';
      else next = (await currentSubscription()) && Notification.permission === 'granted' ? 'on' : 'off';
      if (!alive) return;
      setPublicKey(cfg?.publicKey ?? null);
      setState(next);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (state === 'loading' || state === 'hidden') return null;

  const turnOn = async () => {
    if (!publicKey) return;
    setBusy(true);
    try {
      const result = await enablePush(publicKey);
      if (result === 'granted') {
        setState('on');
        success('Bildirişlər bu cihazda aktivdir');
      } else if (result === 'denied') setState('denied');
    } catch (err) {
      error(getErrorMessage(err, 'Bildirişləri aktivləşdirmək alınmadı'));
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      await disablePush();
      setState('off');
    } catch (err) {
      error(getErrorMessage(err, 'Bildirişləri söndürmək alınmadı'));
    } finally {
      setBusy(false);
    }
  };

  const message: Record<Exclude<State, 'loading' | 'hidden'>, string> = {
    ios: 'iPhone-da bildiriş almaq üçün: Safari-də Paylaş → "Əsas ekrana əlavə et", sonra ƏlaçıHub-u əsas ekrandan açıb buraya qayıdın.',
    unsupported: 'Bu brauzer bildirişləri dəstəkləmir. Chrome, Edge, Firefox və ya əsas ekrana əlavə edilmiş tətbiqdən istifadə edin.',
    denied: 'Bildirişlər bu brauzerdə bloklanıb. Sayt ayarlarından icazə verin, sonra səhifəni yeniləyin.',
    off: 'Yeni tapşırıq, yoxlama nəticəsi, şərh və son tarix xatırlatmaları tətbiq bağlı olanda da gəlsin.',
    on: 'Bu cihaz bildirişləri alır. Çıxış edəndə bildirişlər avtomatik dayanır.',
  };

  return (
    <section className={`p-5 sm:p-6 lg:col-span-2 ${panelClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <BellRing aria-hidden className="size-5 text-primary-ink" />
            Telefon bildirişləri
          </h2>
          <p className={`${hintClass} mt-1`}>{message[state]}</p>
        </div>
        {state === 'off' && (
          <button type="button" onClick={turnOn} disabled={busy} className={primaryButtonClass}>
            {busy ? 'Gözləyin...' : 'Bildirişləri aç'}
          </button>
        )}
        {state === 'on' && (
          <button type="button" onClick={turnOff} disabled={busy} className={secondaryButtonClass}>
            {busy ? 'Gözləyin...' : 'Söndür'}
          </button>
        )}
      </div>
    </section>
  );
}
