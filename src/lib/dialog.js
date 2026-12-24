/**
 * Global promise-based Alert & Confirm dialog store.
 *
 * Usage:
 *   const ok = await confirmDialog({
 *     title: 'Delete Repository?',
 *     message: 'This will remove all indexed files and reports.',
 *     confirmText: 'Delete',
 *     variant: 'danger',
 *   });
 *   if (!ok) return;
 */
const listeners = new Set();
let queue = [];

function emit() {
  const current = queue[0] || null;
  for (const fn of listeners) fn(current);
}

export function subscribeDialog(listener) {
  listeners.add(listener);
  listener(queue[0] || null);
  return () => listeners.delete(listener);
}

export function resolveCurrentDialog(result) {
  const current = queue[0];
  if (!current) return;
  queue = queue.slice(1);
  current.resolve(result);
  emit();
}

export function confirmDialog({
  title = 'Are you sure?',
  message = '',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger', // danger | warning | info | success
} = {}) {
  return new Promise((resolve) => {
    queue.push({
      id: `${Date.now()}-${Math.random()}`,
      mode: 'confirm',
      title,
      message,
      confirmText,
      cancelText,
      variant,
      resolve,
    });
    emit();
  });
}

export function alertDialog({
  title = 'Notice',
  message = '',
  buttonText = 'Got it',
  variant = 'info', // info | warning | danger | success
} = {}) {
  return new Promise((resolve) => {
    queue.push({
      id: `${Date.now()}-${Math.random()}`,
      mode: 'alert',
      title,
      message,
      confirmText: buttonText,
      variant,
      resolve,
    });
    emit();
  });
}
