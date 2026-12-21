// Only an opaque ID and the saved grant revision travel in the fragment.
// The fragment is a selector, never an authorization or a session.
export function previewTarget(hash) {
  const match = /^#([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}):([1-9]\d{0,8})(?:\/[a-z]+)?$/i.exec(hash);
  return match ? { id: match[1], revision: Number(match[2]) } : null;
}

export function previewCommand(target, command) {
  if (!target || !['me', 'workspace', 'overview', 'day', 'acquisition', 'ideas'].includes(command.action)) throw 403;
  if (command.action !== 'me' && command.revision !== target.revision) throw 403;
  return { ...command, ...target };
}
