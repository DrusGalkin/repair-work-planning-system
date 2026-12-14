import { day, progress } from './data.js';

export const workScopes = [
  ['Демонтаж и подготовка', 'Обмеры, защита сохраняемых поверхностей, демонтаж покрытий и перегородок, вывоз мусора.', 'Акт осмотра, обмерный план, согласованный объём демонтажа.'],
  ['Черновая отделка', 'Перегородки, штукатурка, стяжка, выравнивание, гидроизоляция и подготовка оснований.', 'Контроль геометрии, влажности основания и акты скрытых работ.'],
  ['Электромонтаж', 'Кабельные трассы, щит, розетки, выключатели, освещение и слаботочные линии.', 'Согласованная схема, проверка линий и исполнительная документация.'],
  ['Сантехника и отопление', 'Водоснабжение, канализация, радиаторы, тёплый пол и установка сантехники.', 'Опрессовка, проверка герметичности, доступ к узлам обслуживания.'],
  ['Вентиляция', 'Воздуховоды, вытяжные решётки, подключение и проверка вентиляции помещения.', 'Проверка тяги и доступа к оборудованию.'],
  ['Чистовая отделка', 'Плитка, окраска, обои, напольные покрытия, потолки и декоративные элементы.', 'Проверка образцов, качества поверхности, швов и примыканий.'],
  ['Двери и комплектация', 'Двери, плинтусы, фурнитура, встроенные элементы и согласованное оборудование.', 'Проверка комплектности, размеров и работы механизмов.'],
  ['Уборка и сдача', 'Финишная уборка, обход с заказчиком, устранение замечаний и передача объекта.', 'Закрытый перечень замечаний и решение о приёмке.'],
];
export const workStages = workScopes.map(([name]) => name);
export const priorities = { high: 'Высокий', medium: 'Обычный', low: 'Низкий' };
// Demo record IDs are not credentials; fallback also supports local HTTP on phones.
export const localRecordId = () => globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const needTemplate = [
  ['Защитная плёнка и укрывные материалы', 'Материалы', 'Уточнить по площади'],
  ['Смеси для подготовки оснований', 'Материалы', 'По ведомости объёмов'],
  ['Лазерный уровень и измерительный инструмент', 'Инструменты', '1 комплект'],
  ['Средства индивидуальной защиты', 'Инструменты', 'По числу сотрудников'],
  ['Согласованный план и обмеры', 'Документы', '1 комплект'],
  ['Схемы инженерных коммуникаций', 'Документы', '1 комплект'],
  ['Выбор чистовых материалов и образцов', 'Решения заказчика', 'По помещениям'],
  ['Допуск на объект и график шумных работ', 'Документы', 'Согласовать с УК'],
];

export function taskMetrics(tasks, today = day()) {
  const overdue = tasks.filter(t => t.status !== 'done' && t.end_date.slice(0, 10) < today);
  const totalCost = tasks.reduce((sum, t) => sum + Number(t.cost || 0), 0);
  const earned = tasks.reduce((sum, t) => sum + Number(t.cost || 0) * t.progress / 100, 0);
  const groups = new Map();
  for (const t of tasks) {
    const key = t.assignee_id ? `id:${t.assignee_id}` : `name:${t.assignee}`;
    if (!groups.has(key)) groups.set(key, { key, name: t.assignee || 'Не назначен', tasks: [] });
    groups.get(key).tasks.push(t);
  }
  return { overdue, average: progress(tasks), weighted: totalCost ? Math.round(earned / totalCost * 100) : null,
    workers: [...groups.values()].map(g => ({ ...g, progress: progress(g.tasks), active: g.tasks.filter(t => t.status === 'active').length,
      overdue: g.tasks.filter(t => overdue.includes(t)).length })) };
}

export function filterTasks(tasks, { mine = false, userId, stage = '', priority = '', query = '', late = false, today = day() } = {}) {
  const search = query.trim().toLocaleLowerCase('ru');
  return tasks.filter(t => (!mine || t.assignee_id === userId) && (!stage || t.stage === stage) &&
    (!priority || (t.priority || 'medium') === priority) && (!late || (t.status !== 'done' && t.end_date.slice(0, 10) < today)) &&
    (!search || `${t.title} ${t.assignee} ${t.room || ''} КТ-${t.id}`.toLocaleLowerCase('ru').includes(search)))
    .sort((a,b) => ({ high: 0, medium: 1, low: 2 }[a.priority || 'medium'] - { high: 0, medium: 1, low: 2 }[b.priority || 'medium']) || a.end_date.localeCompare(b.end_date));
}
