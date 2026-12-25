/**
 * Focus Alarm
 * Plays a short chime when a Pomodoro interval ends and, when the user allows
 * it, mirrors the alert with a system notification. Audio is unlocked from a
 * user gesture because browsers block sound started without interaction.
 */

let context: AudioContext | null = null;

/** Creates or resumes the shared audio context. Call this from a click handler. */
export function unlockAlarm(): void {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
  } catch {
    context = null;
  }
}

/** Plays a soft three-note chime; silent when audio is unavailable. */
export function playAlarm(): void {
  const audio = context;
  if (!audio) return;
  const start = audio.currentTime;
  const notes = [659.25, 783.99, 987.77];
  notes.forEach((frequency, index) => {
    const at = start + index * 0.18;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.55);
  });
}

/** True when the browser exposes the Notification API. */
export function canNotify(): boolean {
  return typeof Notification !== 'undefined';
}

/** Whether the user already granted notifications; never prompts. */
export function notificationsAllowed(): boolean {
  return canNotify() && Notification.permission === 'granted';
}

/** Asks for notification permission from a user gesture. */
export async function requestNotifications(): Promise<boolean> {
  if (!canNotify()) return false;
  try {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Mirrors due habit reminders with system notification(s) when allowed. */
export function notifyHabitReminders(items: readonly { name: string; time: string }[]): void {
  if (!notificationsAllowed() || items.length === 0) return;
  const first = items[0];
  if (!first) return;
  const title = items.length === 1 ? `Time for ${first.name}` : `${items.length} habits are due`;
  const body = items.map((item) => `${item.time} ${item.name}`).join(' · ');
  try {
    new Notification(title, {
      body,
      icon: '/icons/pwa-192.png',
      tag: 'habit-reminder',
    });
  } catch {
    // Insecure origins can reject notifications; the banner and chime still work.
  }
}

/** Mirrors the in-app alert with a system notification when allowed. */
export function notifyIntervalEnd(finished: 'focus' | 'break'): void {
  if (!notificationsAllowed()) return;
  try {
    new Notification(finished === 'focus' ? 'Focus block done' : 'Break over', {
      body:
        finished === 'focus'
          ? 'Take 5 minutes — stretch, water, breathe.'
          : 'Back to one thing for 25 minutes.',
      icon: '/icons/pwa-192.png',
      tag: 'pomodoro',
    });
  } catch {
    // Insecure origins can reject notifications; the chime and banner still work.
  }
}
