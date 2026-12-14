import React, { useCallback, useEffect, useRef, useState } from 'react';
import { date, day, progress, statusNames } from './data';
import { workScopes, priorities, needTemplate, taskMetrics, filterTasks, localRecordId } from './work';
import './crew.css';
export { workStages } from './work';
const categories = ['Материалы', 'Инструменты', 'Документы', 'Решения заказчика'];
function readDemo(key) {
  try { return JSON.parse(localStorage.getItem(key)) || { needs: [], messages: [] }; } catch { return { needs: [], messages: [] }; }
}
export default function Crew({ page, project, tasks, defects, user, mode, api, editing, editTask, addTask, reload, updateTask }) {
  const live = mode === 'live';
  const storageKey = `kontur-crew-demo-${project.id}`;
  const demo = readDemo(storageKey);
  const [team, setTeam] = useState([]);
  const [needs, setNeeds] = useState(live ? [] : demo.needs);
  const [messages, setMessages] = useState(live ? [] : demo.messages);
  const [mine, setMine] = useState(user.role === 'master');
  const [stage, setStage] = useState('');
  const [priority, setPriority] = useState('');
  const [query, setQuery] = useState('');
  const [late, setLate] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(live);
  const [draft, setDraft] = useState('');
  const [editingNeed, setEditingNeed] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const end = useRef(null);
  const base = `/projects/${project.id}`;
  const refresh = useCallback(async () => {
    if (!live) return;
    if (page === 'board' && user.role !== 'client') setTeam(await api(base + '/team'));
    if (['needs', 'analytics'].includes(page)) setNeeds(await api(base + '/needs'));
    if (page === 'teamchat') setMessages(await api(base + '/team-chat'));
  }, [live, page, base, api, user.role]);
  useEffect(() => {
    let active = true;
    const read = async () => {
      try { await refresh(); if (active) setError(''); }
      catch (e) { if (active) setError(e.message); }
      finally { if (active) setLoading(false); }
    };
    read();
    const timer = live && page === 'teamchat' ? setInterval(read, 3500) : undefined;
    return () => { active = false; clearInterval(timer); };
  }, [refresh, live, page]);
  useEffect(() => {
    if (!live) {
      try { localStorage.setItem(storageKey, JSON.stringify({ needs, messages })); }
      catch { setError('Не удалось сохранить демоданные: проверьте свободное место браузера.'); }
    }
  }, [live, storageKey, needs, messages]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [messages.length]);
  useEffect(() => {
    const handler = () => setOnline(navigator.onLine);
    window.addEventListener('online', handler); window.addEventListener('offline', handler);
    return () => { window.removeEventListener('online', handler); window.removeEventListener('offline', handler); };
  }, []);
  async function change(action) {
    setBusy(true); setError('');
    try { await action(); await refresh(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  function submit(event, path, method = 'POST') {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form));
    change(async () => {
      if (live) await api(base + path, method, payload);
      else if (method === 'PATCH') setNeeds(items => items.map(n => n.id === editingNeed.id ? {...n, ...payload} : n));
      else setNeeds(items => [...items, { ...payload, id: localRecordId(), ready: false }]);
      form.reset();
      setEditingNeed(null);
    });
  }
  function exportNeeds() {
    const rows = [['Название','Категория','Количество','Нужно к','Готово'], ...needs.map(n => [n.title,n.category,n.quantity,n.due_date || '',n.ready ? 'Да' : 'Нет'])];
    const blob = new Blob(['\uFEFF' + rows.map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `Потребности-объекта-${project.id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const metrics = taskMetrics(tasks);
  const stages = [...new Set(tasks.map(t => t.stage))];
  const visibleTasks = filterTasks(tasks, { mine, userId: user.id, stage, priority, query, late });
  const missing = needs.filter(n => !n.ready);
  const missingLate = missing.filter(n => n.due_date && n.due_date.slice(0,10) < day());
  return <section className="crew">
    {error && <p className="form-error" role="alert">{error}</p>}
    {!online && <p className="crew-notice" role="status">Нет подключения. Для отправки сообщений и сохранения серверных данных нужна сеть.</p>}
    {!live && ['needs','teamchat'].includes(page) && <p className="crew-notice">Деморежим: записи сохраняются только в этом браузере. Для совместной работы войдите в систему.</p>}
    {loading && <p role="status">Загрузка данных объекта…</p>}
    {page === 'scope' && <>
      <div className="panel crew-panel"><h3>Ремонт и отделка внутренних помещений</h3><p>Квартиры, офисы, загородные дома и коммерческие помещения. Работа проходит путь от обмеров и демонтажа до инженерных систем, чистовой отделки и приёмки.</p><p>Для каждой задачи указываются направление, помещение, исполнитель, сроки, приоритет и ожидаемый результат. Прораб подтверждает выполнение после проверки.</p></div>
      <div className="crew-scope-grid">{workScopes.map(([name, description, acceptance], i) => <article className="panel crew-panel" key={name}><small>НАПРАВЛЕНИЕ {String(i+1).padStart(2,'0')}</small><h3>{name}</h3><p>{description}</p><p><b>Что проверить:</b> {acceptance}</p><span className="crew-scope-count">{tasks.filter(t => t.stage === name).length} задач на объекте</span></article>)}</div>
      <p className="muted">Несущие конструкции, фасады и внешние инженерные сети требуют отдельного проекта и не входят в описанный базовый процесс.</p>
    </>}
    {page === 'board' && <>
      <div className="crew-tools">
        <label>Поиск <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Работа, мастер, помещение, КТ-…" /></label>
        <label>Направление <select value={stage} onChange={e => setStage(e.target.value)}><option value="">Все направления</option>{stages.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Приоритет <select value={priority} onChange={e => setPriority(e.target.value)}><option value="">Любой</option>{Object.entries(priorities).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {live && user.role !== 'client' && <label><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Мои задачи</label>}
        <label><input type="checkbox" checked={late} onChange={e => setLate(e.target.checked)} /> Просроченные</label>
        {editing && <button className="button primary" onClick={addTask}>Новая задача</button>}
      </div>
      <p className="muted">Показано {visibleTasks.length} из {tasks.length} · Сначала важные задачи, затем ближайшие сроки. Нажмите карточку для изменения готовности.</p>
      {editing && live && <form className="crew-tools" onSubmit={e => submit(e, '/team')}>
        <label>Добавить мастера <input name="email" type="email" required placeholder="Почта мастера" /></label><button className="button secondary" disabled={busy}>Добавить в бригаду</button>
        <span>{team.length ? team.map(member => member.name).join(', ') : 'Бригада пока не назначена'}</span>
      </form>}
      <div className="crew-board">{Object.entries(statusNames).map(([status, label]) => {
        const column = visibleTasks.filter(t => t.status === status);
        return <section className="crew-column" key={status}><h3>{label} <span>{column.length}</span></h3>{column.map(t => {
          const canMove = editing || (live && user.role === 'master' && t.assignee_id === user.id && t.status !== 'done');
          const next = { planned: 'active', active: 'review', review: 'done' }[t.status];
          return <article className={'crew-task' + (metrics.overdue.includes(t) ? ' is-overdue' : '')} key={t.id}>
            <div className="crew-task-tags"><span className={'crew-priority ' + (t.priority || 'medium')}>{priorities[t.priority || 'medium']}</span>{metrics.overdue.includes(t) && <span className="crew-late">Срок истёк</span>}</div>
            <button className="crew-task-link" onClick={() => editTask(t)}><small>КТ-{t.id} · {t.stage}</small><b>{t.title}</b>{t.room && <span>{t.room}</span>}<span>{t.assignee} · до {date(t.end_date)}</span></button>
            <div className="crew-meter"><progress aria-label="Готовность задачи" max={100} value={t.progress} /><span>{t.progress}%</span></div>
            {editing && live && team.length > 0 && <select aria-label={`Исполнитель для ${t.title}`} disabled={busy} value={t.assignee_id || ''} onChange={e => {
              const assignee_id = Number(e.target.value); change(async () => { await api(base + `/tasks/${t.id}/assignment`, 'PATCH', { assignee_id }); await reload(); });
            }}><option value="" disabled>Назначить мастера</option>{team.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select>}
            {canMove && next && (next !== 'done' || editing) && <button className="button secondary crew-next" disabled={busy || (live && !online)} onClick={() => change(async () => {
              const ok = await updateTask(t, { status: next, progress: next === 'review' || next === 'done' ? 100 : Math.max(1, t.progress) });
              if (!ok) throw new Error('Изменение не сохранено. Повторите попытку.');
            })}>{next === 'active' ? 'Взять в работу' : next === 'review' ? 'Передать на проверку' : 'Принять работу'}</button>}
          </article>;
        })}{!column.length && <p className="muted">Нет задач</p>}</section>;
      })}</div>
    </>}
    {page === 'analytics' && <>
      <div className="crew-metrics">{[[metrics.average+'%', 'Средняя готовность'],[tasks.filter(t => t.status === 'done').length+' / '+tasks.length,'Принято работ'],[metrics.overdue.length,'Просрочено'],[tasks.filter(t => t.status === 'review').length,'На проверке']].map(([value,label]) => <div className="panel crew-panel" key={label}><strong>{value}</strong><p>{label}</p></div>)}</div>
      <div className="panel crew-panel"><h3>Как рассчитывается готовность</h3><p>Средняя готовность — среднее процентов всех задач. Готовность с весом по плановой стоимости: <b>{metrics.weighted === null ? 'нет стоимостей для расчёта' : metrics.weighted+'%'}</b>. Это оценка выполнения плана, а не фактические расходы. Задача на проверке ещё не считается принятой.</p></div>
      <div className="panel crew-panel"><h3>Готовность по направлениям</h3>{stages.map(s => { const group = tasks.filter(t => t.stage === s); const value = progress(group); return <div className="crew-analytics-row" key={s}><span>{s}</span><progress aria-label={s} max={100} value={value} /><b>{value}%</b><small>{group.filter(t => t.status === 'done').length}/{group.length} принято</small></div>; })}{!stages.length && <p>Добавьте работы, чтобы увидеть аналитику.</p>}</div>
      <div className="panel crew-panel"><h3>Загрузка исполнителей</h3><div className="crew-table-wrap"><table className="crew-table"><thead><tr><th>Исполнитель</th><th>Всего задач</th><th>В работе</th><th>Просрочено</th><th>Готовность</th></tr></thead><tbody>{metrics.workers.map(w => <tr key={w.key}><td>{w.name}</td><td>{w.tasks.length}</td><td>{w.active}</td><td>{w.overdue}</td><td>{w.progress}%</td></tr>)}</tbody></table></div>{!tasks.length && <p>Исполнители появятся после добавления задач.</p>}</div>
      <div className="crew-scope-grid"><div className="panel crew-panel"><h3>Ресурсная готовность</h3><p>Подготовлено {needs.filter(n => n.ready).length} из {needs.length}. Не готово к прошедшему сроку: {missingLate.length}.</p>{missing.slice(0,5).map(n => <p key={n.id}>{n.title} · {n.due_date ? date(n.due_date) : 'срок не задан'}</p>)}{!needs.length && <p>Заполните раздел «Что нужно для объекта».</p>}</div><div className="panel crew-panel"><h3>Контроль качества</h3><p>Открыто замечаний: {defects.filter(d => d.status === 'open').length}. Ожидают приёмки после исправления: {defects.filter(d => d.status === 'fixed').length}. Принято: {defects.filter(d => d.status === 'accepted').length}.</p></div></div>
      <div className="panel crew-panel"><h3>Просроченные работы</h3>{metrics.overdue.length ? metrics.overdue.map(t => <button className="crew-alert-link" key={t.id} onClick={() => editTask(t)}>{t.title} · {t.assignee} · срок {date(t.end_date)}</button>) : <p>Просрочек нет.</p>}</div>
    </>}
    {page === 'needs' && <div className="panel crew-panel">
      <div className="crew-tools crew-section-tools"><h3>Подготовлено {needs.filter(n => n.ready).length} из {needs.length}</h3><button className="button secondary" onClick={exportNeeds} disabled={!needs.length}>Скачать CSV</button>
        {editing && <button className="button secondary" disabled={busy || loading} onClick={() => change(async () => {
          for (const [title, category, quantity] of needTemplate) {
            if (needs.some(n => n.title === title)) continue;
            if (live) await api(base + '/needs', 'POST', {title, category, quantity, due_date: ''});
            else setNeeds(items => [...items, {id: localRecordId(), title, category, quantity, ready: false}]);
          }
        })}>Добавить базовый список</button>}
      </div><p className="muted">Базовый список — заготовка. Уточните объёмы и добавьте позиции по согласованному плану объекта.</p>
      {editing && <form key={editingNeed?.id || 'new'} className="crew-tools" onSubmit={e => submit(e, editingNeed ? `/needs/${editingNeed.id}` : '/needs', editingNeed ? 'PATCH' : 'POST')}>
        <label>Что нужно <input name="title" defaultValue={editingNeed?.title || ''} required maxLength={180} /></label><label>Категория <select name="category" defaultValue={editingNeed?.category || categories[0]}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>Количество <input name="quantity" defaultValue={editingNeed?.quantity || ''} maxLength={80} placeholder="Например, 10 мешков" /></label><label>Нужно к <input name="due_date" type="date" defaultValue={editingNeed?.due_date?.slice(0,10) || ''} /></label><button className="button primary" disabled={busy}>{editingNeed ? 'Сохранить позицию' : 'Добавить'}</button>{editingNeed && <button type="button" className="button secondary" onClick={() => setEditingNeed(null)} disabled={busy}>Отмена</button>}
      </form>}
      {categories.map(category => { const group = needs.filter(n => n.category === category); return group.length > 0 && <section className="crew-need-group" key={category}><h4>{category} · {group.filter(n => n.ready).length}/{group.length}</h4>{group.map(n => <div className={'crew-need' + (missingLate.includes(n) ? ' is-overdue' : '')} key={n.id}><label><input type="checkbox" checked={n.ready} disabled={!editing || busy} onChange={e => {
        const ready = e.target.checked; change(async () => { if (live) await api(base + `/needs/${n.id}`, 'PATCH', { ready }); else setNeeds(items => items.map(item => item.id === n.id ? {...item, ready} : item)); });
      }} /><b>{n.title}</b></label><span>{[n.quantity, n.due_date && `до ${date(n.due_date)}`, missingLate.includes(n) && 'Срок истёк'].filter(Boolean).join(' · ')}</span>{editing && <button className="button secondary" disabled={busy} onClick={() => setEditingNeed(n)} aria-label={`Изменить ${n.title}`}>Изменить</button>}</div>)}</section>; })}
      {!needs.length && !loading && <p>Потребности пока не добавлены. Начните с базового списка или создайте свою позицию.</p>}
    </div>}
    {page === 'teamchat' && <div className="panel crew-panel">
      <h3>Чат сотрудников объекта</h3><p className="muted">Общий канал прораба и мастеров. Можно сослаться на задачу, например КТ-12. Заказчику переписка недоступна.</p>
      <div className="crew-messages" role="log" aria-label="Сообщения бригады">{messages.length ? messages.map(m => <article className={m.user_id === user.id ? 'is-mine' : ''} key={m.id}><b>{m.name}</b> <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString('ru-RU', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time><p>{m.content}</p></article>) : <p>Начните обсуждение работ по объекту.</p>}<div ref={end} /></div>
      <form className="crew-tools crew-compose" onSubmit={e => { e.preventDefault(); const content = draft.trim(); if (!content || busy) return; change(async () => { if (live) await api(base + '/team-chat','POST',{ content }); else setMessages(items => [...items, {id:localRecordId(), user_id:user.id, name:user.name, content, created_at:new Date().toISOString()}]); setDraft(''); }); }}><textarea value={draft} onChange={e => setDraft(e.target.value)} name="content" aria-label="Сообщение бригаде" placeholder="Напишите бригаде" required maxLength={2000} /><button className="button primary" disabled={busy || !draft.trim() || (live && !online)}>Отправить</button></form>
    </div>}
  </section>;
}
