const listeners = new Set();
let nextId = 1;

function emit(type, message, title = '', duration = 3400) {
  if (!message) return;
  const payload = {
    id: nextId++,
    type,
    title,
    message: String(message),
    duration,
    createdAt: Date.now(),
  };
  for (const fn of listeners) fn(payload);
}

export const toast = {
  success: (message, title = 'Success') => emit('success', message, title, 3200),
  error: (message, title = 'Error') => emit('error', message, title, 4500),
  warning: (message, title = 'Notice') => emit('warning', message, title, 4000),
  info: (message, title = 'Info') => emit('info', message, title, 3000),
  subscribe: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
