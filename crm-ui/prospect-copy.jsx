import { useState } from 'react';
import './prospect-copy.css';

export function suggestionFor(item, preview) {
  const suggestion = item.suggestion;
  if (preview || item.automated || item.valid === false || item.approved || !suggestion ||
      typeof suggestion.body !== 'string' || typeof suggestion.advice !== 'string' ||
      !suggestion.body.trim() || !suggestion.advice.trim() || /[{}]{2}/.test(suggestion.body) ||
      suggestion.body.length > (item.channel === 'invite' ? 200 : 3000) ||
      suggestion.advice.length > 400) return null;
  return suggestion;
}

// The original and proposed text have separate scratch buffers. Background
// refreshes may add or remove a suggestion, but cannot apply a new one.
export function workingCopy(item, preview, local) {
  const suggestion = suggestionFor(item, preview);
  const same = suggestion && local.source === suggestion.body;
  const applied = !!same && local.choice === 'apply';
  const dismissed = !!same && local.choice === 'dismiss';
  const proposed = same ? local.alternative ?? suggestion.body : suggestion?.body;
  const original = local.original ?? item.body;
  return { suggestion, applied, dismissed, proposed, original, text: applied ? proposed : original };
}

export function useWorkingCopy(item, preview) {
  const [local, set] = useState({});
  const copy = workingCopy(item, preview, local);
  function edit(value) {
    set({ ...local, [copy.applied ? 'alternative' : 'original']: value });
  }
  function choose(choice) {
    if (!copy.suggestion) return;
    set({ original: copy.original, choice, source: copy.suggestion.body, alternative: copy.proposed });
  }
  return { ...copy, template: item.body, edit, choose };
}

export function Proposal({ copy, locked }) {
  const { suggestion, applied, dismissed, proposed, original, choose } = copy;
  if (!suggestion) return null;
  if (dismissed) return (
    <button className="day-link prospect-return" type="button" disabled={locked} onClick={() => choose('review')}>
      Revoir la proposition IA
    </button>
  );
  return (
    <div className="prospect-copy">
      <strong>Conseil de qualification</strong>
      <p>{suggestion.advice}</p>
      {!applied && <>
        <strong>{proposed === suggestion.body ? 'Proposition IA' : 'Ta proposition retravaillée'}</strong>
        <p className="prospect-proposal" dir="auto">{proposed || 'Texte vide à compléter'}</p>
      </>}
      <div className="prospect-actions">
        {applied ? (
          <button type="button" className="day-btn" disabled={locked} onClick={() => choose('review')}>
            {original === copy.template ? 'Revenir au modèle' : 'Revenir à mon texte'}
          </button>
        ) : (
          <button type="button" className="day-btn" disabled={locked} onClick={() => choose('apply')}>
            Utiliser cette proposition
          </button>
        )}
        <button type="button" className="day-link" disabled={locked} onClick={() => choose('dismiss')}>Écarter</button>
      </div>
      <small role="status">{applied ? 'Proposition appliquée. Vérifie les faits avant de poursuivre.' :
        'Tu peux modifier le texte et revenir à ta version tant que la fiche reste ouverte.'}</small>
    </div>
  );
}
