export const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const demoUser = {
  id: 1,
  name: "Андрей Волков",
  email: "manager@kontur.local",
  role: "manager",
};
export function normalizeTask(task) {
  let stage = task.stage;
  if (stage === 'Подготовка') stage = 'Демонтаж и подготовка';
  if (stage === 'Комплектация') stage = /при[её]м|сдач|уборк/i.test(task.title) ? 'Уборка и сдача' : 'Двери и комплектация';
  if (stage === 'Инженерия') {
    if (/электр|кабел|слаботоч/i.test(task.title)) stage = 'Электромонтаж';
    else if (/вод|сантех|отоплен/i.test(task.title)) stage = 'Сантехника и отопление';
    else if (/вентиляц/i.test(task.title)) stage = 'Вентиляция';
  }
  return {...task, stage, priority: task.priority || 'medium', room: task.room || '', description: task.description || ''};
}
export function initialData() {
  return {
    projects: [
      {
        id: 1,
        name: "Квартира в ЖК «Ривер Парк»",
        address: "Москва, ул. Корабельная, 6 · кв. 142",
        type: "Квартира",
        area: 86,
        budget: 3240000,
        start_date: day(-35),
        end_date: day(38),
        client_id: 3,
        foreman_id: 2,
      },
      {
        id: 2,
        name: "Офис на Покровке",
        address: "Москва, ул. Покровка, 17",
        type: "Офис",
        area: 140,
        budget: 4850000,
        start_date: day(-12),
        end_date: day(62),
        client_id: 3,
        foreman_id: 2,
      },
      {
        id: 3,
        name: "Дом в Сосновом бору",
        address: "МО, пос. Сосновый бор, 24",
        type: "Загородный дом",
        area: 210,
        budget: 7600000,
        start_date: day(-60),
        end_date: day(20),
        client_id: 3,
        foreman_id: 2,
      },
    ],
    tasks: [
      [
        1,
        1,
        "Демонтаж и подготовка",
        "Подготовка",
        "Бригада А. Белова",
        -35,
        -28,
        "done",
        100,
        180000,
      ],
      [
        2,
        1,
        "Электрика и слаботочные сети",
        "Инженерия",
        "Илья Морозов",
        -27,
        -15,
        "done",
        100,
        420000,
      ],
      [
        3,
        1,
        "Штукатурка стен по маякам",
        "Черновая отделка",
        "Бригада А. Белова",
        -14,
        3,
        "active",
        75,
        360000,
      ],
      [
        4,
        1,
        "Разводка водоснабжения",
        "Инженерия",
        "Дмитрий Орлов",
        -7,
        2,
        "review",
        90,
        240000,
      ],
      [
        5,
        1,
        "Укладка керамогранита",
        "Чистовая отделка",
        "Сергей Ким",
        4,
        18,
        "planned",
        0,
        480000,
      ],
      [
        6,
        1,
        "Покраска стен и потолков",
        "Чистовая отделка",
        "Бригада А. Белова",
        19,
        30,
        "planned",
        0,
        320000,
      ],
      [
        7,
        1,
        "Установка дверей и плинтусов",
        "Комплектация",
        "Максим Петров",
        31,
        38,
        "planned",
        0,
        260000,
      ],
      [
        8,
        2,
        "Подготовка помещений",
        "Подготовка",
        "Бригада В. Котова",
        -12,
        -5,
        "done",
        100,
        340000,
      ],
      [
        9,
        2,
        "Монтаж перегородок",
        "Черновая отделка",
        "Бригада В. Котова",
        -4,
        10,
        "active",
        35,
        670000,
      ],
      [
        10,
        2,
        "Отделка и освещение",
        "Чистовая отделка",
        "Илья Морозов",
        11,
        62,
        "planned",
        0,
        1800000,
      ],
      [
        11,
        3,
        "Черновая отделка",
        "Черновая отделка",
        "Бригада А. Белова",
        -60,
        -10,
        "done",
        100,
        2900000,
      ],
      [
        12,
        3,
        "Чистовая отделка",
        "Чистовая отделка",
        "Сергей Ким",
        -9,
        12,
        "active",
        80,
        2300000,
      ],
      [
        13,
        3,
        "Финальная приёмка",
        "Комплектация",
        "Михаил Соколов",
        13,
        20,
        "planned",
        0,
        140000,
      ],
    ].map(
      ([
        id,
        project_id,
        title,
        stage,
        assignee,
        start,
        end,
        status,
        progress,
        cost,
      ]) => ({
        id,
        project_id,
        title,
        stage,
        assignee,
        start_date: day(start),
        end_date: day(end),
        status,
        progress,
        cost,
      }),
    ).map(normalizeTask),
    defects: [
      {
        id: 1,
        project_id: 1,
        title: "Проверить примыкание штукатурки к оконному откосу",
        room: "Гостиная",
        priority: "medium",
        status: "open",
      },
      {
        id: 2,
        project_id: 1,
        title: "Перенести вывод розетки по согласованной схеме",
        room: "Кухня",
        priority: "high",
        status: "open",
      },
      {
        id: 3,
        project_id: 3,
        title: "Скорректировать затирку в углу",
        room: "Санузел",
        priority: "low",
        status: "open",
      },
    ],
  };
}
export const statusNames = {
  planned: "В плане",
  active: "В работе",
  review: "На проверке",
  done: "Завершено",
};
export const defectNames = {
  open: "Открыто",
  fixed: "Исправлено",
  accepted: "Принято",
};
export const money = (n) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(n);
export const date = (s) =>
  s
    ? new Date(s.slice(0, 10) + "T12:00:00").toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
      })
    : "—";
export const progress = (tasks) =>
  tasks.length
    ? Math.round(tasks.reduce((sum, t) => sum + t.progress, 0) / tasks.length)
    : 0;
