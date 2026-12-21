import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/reseller-print';
import { Channel, Status } from './marketing-common';
import './marketing-calendar.css';

// Keep calendar days independent of the browser's timezone and of 23/25-hour days.
const paris = { timeZone: 'Europe/Paris' };
const localDay = new Intl.DateTimeFormat('sv-SE', paris);
const clock = new Intl.DateTimeFormat('fr-FR', { ...paris, hour: '2-digit', minute: '2-digit' });
const monthName = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const dayName = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const weekdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const iso = (date) => date.toISOString().slice(0, 10);
const weekday = (date) => (date.getUTCDay() + 6) % 7;
const count = (n) => n + (n === 1 ? ' publication' : ' publications');
const label = (post) => post.title || post.text || 'Sans titre';
// Team views receive a Paris calendar date only. Keep the time private.
const postDay = (post) => (post.scheduledAt ? localDay.format(new Date(post.scheduledAt)) : post.date || '');

function stepMonth(day, offset) {
  const date = new Date(day);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset + 1, 0));
  last.setUTCDate(Math.min(last.getUTCDate(), date.getUTCDate()));
  return iso(last);
}

function daysOfMonth(month) {
  const first = new Date(month + '-01');
  const leading = weekday(first);
  const last = new Date(first);
  last.setUTCMonth(first.getUTCMonth() + 1, 0);
  const cells = Math.ceil((leading + last.getUTCDate()) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const date = new Date(first);
    date.setUTCDate(i + 1 - leading);
    return iso(date);
  });
}

export function MarketingCalendar({ posts, onEdit, onCreate, onMove, busy }) {
  const today = localDay.format(new Date());
  const [selected, select] = useState(today);
  const [dragId, drag] = useState(null);
  const [target, hover] = useState('');
  const focusDay = useRef(false);
  const selectedButton = useRef(null);
  const month = selected.slice(0, 7);
  const days = useMemo(() => daysOfMonth(month), [month]);
  const agenda = useMemo(() => {
    const groups = new Map();
    for (const post of posts) {
      const day = postDay(post);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(post);
    }
    for (const [day, group] of groups) {
      if (day && group.every((p) => p.scheduledAt))
        group.sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
    }
    return groups;
  }, [posts]);
  const dayPosts = agenda.get(selected) || [];
  const undated = agenda.get('') || [];
  const total = days.reduce((n, d) => n + (d.startsWith(month) ? agenda.get(d)?.length || 0 : 0), 0);
  const dragging = !!onMove && !busy && dragId !== null && posts.find((p) => p.id === dragId && p.status === 'draft');
  const endDrag = () => {
    drag(null);
    hover('');
  };

  useLayoutEffect(() => {
    if (focusDay.current) selectedButton.current?.focus();
    focusDay.current = false;
  }, [selected]);

  function navigate(event, day) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const date = new Date(day);
    const delta = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday(date),
      End: 6 - weekday(date),
    }[event.key];
    let next;
    if (delta !== undefined) {
      date.setUTCDate(date.getUTCDate() + delta);
      next = iso(date);
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      next = stepMonth(day, event.key === 'PageUp' ? -1 : 1);
    } else return;
    event.preventDefault();
    focusDay.current = next !== selected;
    select(next);
  }

  function item(post, compact = false) {
    const time = post.scheduledAt && clock.format(new Date(post.scheduledAt));
    const movable = !!onMove && !busy && post.status === 'draft';
    const title = label(post);
    return (
      <button
        key={post.id}
        type="button"
        className={compact ? 'ed-chip' : 'ed-entry'}
        data-status={post.status}
        disabled={busy}
        title={title}
        onClick={() => onEdit(post)}
        draggable={movable}
        onDragEnd={endDrag}
        onDragStart={(event) => {
          if (!movable) return event.preventDefault();
          event.dataTransfer.effectAllowed = 'move';
          // Only a gesture made inside this calendar can move a draft. No CRM content in the drag payload.
          event.dataTransfer.setData('text/plain', '');
          drag(post.id);
        }}
      >
        <Channel channel={post.channel} compact={compact} />
        {time && <time dateTime={post.scheduledAt}>{time}</time>}
        <b>{title}</b>
        <span className="ed-status">
          <Status status={post.status} />
        </span>
      </button>
    );
  }

  return (
    <div className="ed-calendar">
      <div className="ed-layout">
        <section className="panel ed-month" aria-label="Calendrier éditorial">
          <div className="ed-toolbar">
            <h2 aria-live="polite">{monthName.format(new Date(selected))}</h2>
            <small>{count(total)}</small>
            <button type="button" className="secondary" onClick={() => select(localDay.format(new Date()))}>
              Aujourd’hui
            </button>
            <button
              type="button"
              className="ib"
              aria-label="Mois précédent"
              onClick={() => select(stepMonth(selected, -1))}
            >
              <Icon name="next" />
            </button>
            <button
              type="button"
              className="ib"
              aria-label="Mois suivant"
              onClick={() => select(stepMonth(selected, 1))}
            >
              <Icon name="next" />
            </button>
          </div>
          <div className="ed-days" role="group" aria-label="Choisir le jour de l’agenda">
            {weekdays.map((name) => (
              <span className="ed-weekday" key={name} aria-hidden="true">
                {name}
              </span>
            ))}
            {days.map((day) => {
              const rows = agenda.get(day) || [];
              const active = day === selected;
              const date = dayName.format(new Date(day));
              const accepts = dragging && postDay(dragging) !== day;
              return (
                <div
                  key={day}
                  className="ed-day"
                  data-dim={!day.startsWith(month)}
                  data-active={active}
                  data-drop={target === day && !!accepts}
                  onDragOver={(event) => {
                    if (!accepts) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    hover(day);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) hover('');
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    endDrag();
                    if (!accepts) return;
                    select(day);
                    onMove(dragging, day);
                  }}
                >
                  <button
                    className="ed-date"
                    type="button"
                    tabIndex={active ? 0 : -1}
                    ref={active ? selectedButton : null}
                    aria-label={date + ', ' + count(rows.length)}
                    aria-current={day === today ? 'date' : undefined}
                    aria-pressed={active}
                    onKeyDown={(event) => navigate(event, day)}
                    onClick={() => select(day)}
                  >
                    <span>{Number(day.slice(-2))}</span>
                    {!!rows.length && <i aria-hidden="true">{rows.length}</i>}
                  </button>
                  {onCreate && (
                    <button
                      className="ed-add"
                      type="button"
                      aria-label={'Créer une publication le ' + date}
                      disabled={busy}
                      tabIndex={-1}
                      onClick={() => {
                        select(day);
                        onCreate(day);
                      }}
                    >
                      <Icon name="plus" size={15} />
                    </button>
                  )}
                  {rows.slice(0, 2).map((post) => item(post, true))}
                  {rows.length > 2 && (
                    <button
                      className="ed-extra"
                      type="button"
                      aria-label={'Voir les ' + count(rows.length) + ' du ' + date}
                      onClick={() => select(day)}
                    >
                      + {rows.length - 2}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel ed-agenda" aria-label="Agenda">
          <div className="ed-title">
            <h2 aria-live="polite">{dayName.format(new Date(selected))}</h2>
            <small>{count(dayPosts.length)}{onCreate && ' · Heure de Paris'}</small>
          </div>
          {dayPosts.length ? dayPosts.map((post) => item(post)) : <p>Aucune publication pour cette journée.</p>}
          {onCreate && (
            <button type="button" className="ed-create" disabled={busy} onClick={() => onCreate(selected)}>
              <Icon name="plus" /> Créer pour ce jour
            </button>
          )}
          {!!undated.length && (
            <>
              <h3>
                Sans date <span>{undated.length}</span>
              </h3>
              {undated.map((post) => item(post))}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
