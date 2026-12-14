import Crew, { workStages } from "./Crew";
import { priorities } from "./work";
import MobileWorkspace from "./MobileWorkspace";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Building2,
  CalendarRange,
  ClipboardCheck,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCheck,
  Clock3,
  MapPin,
  MoreHorizontal,
  X,
  Send,
  LogIn,
  LogOut,
  Download,
  AlertCircle,
  SlidersHorizontal,
  Layers,
  PanelLeftClose,
  Menu,
  Loader2,
  HardHat,
  MoveUpRight,
  Ruler,
  Wallet,
  Flag,
  MessageSquare,
} from "lucide-react";
import {
  initialData,
  normalizeTask,
  demoUser,
  day,
  money,
  date,
  progress,
  statusNames,
  defectNames,
} from "./data";
import "./styles.css";

const crewPages = {
  scope: "Виды ремонтных работ",
  board: "Доска задач",
  analytics: "Аналитика объекта",
  needs: "Что нужно для объекта",
  teamchat: "Чат бригады",
};
const nav = [
  ["scope", crewPages.scope, HardHat],
  ["board", crewPages.board, Layers],
  ["analytics", crewPages.analytics, LayoutDashboard],
  ["needs", crewPages.needs, ClipboardCheck],
  ["teamchat", crewPages.teamchat, MessageSquare],
  ["overview", "Обзор", LayoutDashboard],
  ["projects", "Объекты", Building2],
  ["schedule", "График работ", CalendarRange],
  ["quality", "Контроль качества", ClipboardCheck],
  ["assistant", "Помощник", Sparkles],
];
const stages = workStages;
const roles = {
  master: "Мастер",
  manager: "Руководитель проектов",
  foreman: "Прораб",
  client: "Заказчик",
};
async function api(path, method = "GET", body) {
  const r = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    let e;
    try {
      e = await r.json();
    } catch {}
    throw new Error(e?.error || "Сервер недоступен. Запустите Docker Compose.");
  }
  return r.status === 204 ? null : r.json();
}
function stored() {
  try {
    const data = JSON.parse(localStorage.getItem("kontur-demo-v1")) || initialData();
    return {...data, tasks: data.tasks.map(normalizeTask)};
  } catch {
    return initialData();
  }
}
function Blueprint({ variant = 0, large = false }) {
  return (
    <svg
      className={"blueprint " + (large ? "large" : "")}
      viewBox="0 0 430 240"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={"grid" + variant + (large ? "l" : "")}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M20 0H0V20"
            stroke="currentColor"
            strokeOpacity=".12"
            strokeWidth=".6"
          />
        </pattern>
      </defs>
      <rect
        width="430"
        height="240"
        fill={`url(#grid${variant}${large ? "l" : ""})`}
      />
      <g
        transform={
          variant === 1
            ? "translate(35 15) scale(.9)"
            : variant === 2
              ? "translate(20 0)"
              : "translate(0 0)"
        }
        stroke="currentColor"
      >
        <path d="M80 48H344V192H80V48Z" strokeWidth="3" />
        <path
          d="M235 48V128H344M80 128H170V192M170 48V90M170 116V128M235 157V192"
          strokeWidth="2"
        />
        <path
          d="M170 90a26 26 0 0 1 26 26h-26M235 128a29 29 0 0 1 29 29h-29"
          strokeWidth=".8"
        />
        <path
          d="M94 62H145V100H94ZM98 67H109V95H98ZM294 62H330V111H294ZM299 67H325V79H299ZM95 148H146V179H95Z"
          strokeWidth=".8"
        />
        <path
          d="M186 144H218V177H186ZM190 148H214M190 173H214M280 155h42v22h-42zM285 153v26M310 153v26"
          strokeWidth=".8"
        />
        <path
          d="M61 48V192M56 48H66M56 192H66M80 213H344M80 208V218M344 208V218"
          strokeWidth=".6"
          strokeDasharray="2 2"
        />
        <path
          d="M80 44H120M140 44H180M250 44H310M348 70V112M348 145V175"
          strokeWidth="4"
        />
        <path
          d="M55 42l12 12M55 186l12 12M74 207l12 12M338 207l12 12"
          strokeWidth=".6"
        />
      </g>
      <g fill="currentColor" fontFamily="monospace" fontSize="8" opacity=".7">
        <text x="194" y="230">
          12 400
        </text>
        <text x="41" y="128" transform="rotate(-90 41 128)">
          8 600
        </text>
        <text x="194" y="84">
          01 / LIVING
        </text>
        <text x="105" y="119">
          02
        </text>
        <text x="291" y="137">
          03
        </text>
      </g>
    </svg>
  );
}
function Badge({ status, defect = false }) {
  return (
    <span className={"badge " + status}>
      <i />
      {(defect ? defectNames : statusNames)[status]}
    </span>
  );
}
function Empty({
  title = "Пока ничего нет",
  text = "Добавьте первую запись, чтобы начать работу.",
}) {
  return (
    <div className="empty">
      <Layers size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function App() {
  const [data, setData] = useState(stored),
    [mode, setMode] = useState("demo"),
    [user, setUser] = useState(demoUser),
    [page, setPage] = useState(() => {
      const view = new URLSearchParams(location.search).get("view");
      return nav.some(([id]) => id === view) ? view : "overview";
    }),
    [selected, setSelected] = useState(1),
    [search, setSearch] = useState(""),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [loading, setLoading] = useState(false),
    [mobile, setMobile] = useState(false),
    [users, setUsers] = useState([]),
    [filter, setFilter] = useState("all"),
    [messages, setMessages] = useState([]),
    [draft, setDraft] = useState(""),
    [sending, setSending] = useState(false),
    [chatError, setChatError] = useState("");
  const chatEnd = useRef(null);
  const editing = ["manager", "foreman"].includes(user.role);
  const projects = data.projects;
  const project = projects.find((p) => p.id === selected) || projects[0];
  const pid = project?.id;
  const activePid = useRef(pid);
  activePid.current = pid;
  const tasks = data.tasks.filter((t) => t.project_id === pid),
    defects = data.defects.filter((d) => d.project_id === pid);
  const notify = (msg) => setToast(msg);
  useEffect(() => {
    if (mode === "demo")
      (() => {
        try {
          localStorage.setItem("kontur-demo-v1", JSON.stringify(data));
        } catch {}
      })();
  }, [data, mode]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    setFilter("all");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, sending]);
  useEffect(() => {
    let active = true;
    setMessages([]);
    setChatError("");
    if (mode === "live" && pid)
      api(`/projects/${pid}/messages`)
        .then((m) => active && setMessages(m))
        .catch((e) => active && setChatError(e.message));
    return () => {
      active = false;
    };
  }, [pid, mode]);
  async function loadLive() {
    const ps = await api("/projects");
    const lists = await Promise.all(
      ps.map(async (p) => {
        const [ts, ds] = await Promise.all([
          api(`/projects/${p.id}/tasks`),
          api(`/projects/${p.id}/defects`),
        ]);
        return { ts, ds };
      }),
    );
    setData({
      projects: ps,
      tasks: lists.flatMap((l) => l.ts),
      defects: lists.flatMap((l) => l.ds),
    });
  }
  useEffect(() => {
    let active = true;
    if (sessionStorage.getItem("kontur-mode") === "live") {
      api("/me")
        .then(async (u) => {
          await loadLive();
          if (!active) return;
          setUser(u);
          setMode("live");
          if (u.role === "master") setPage("board");
          if (u.role === "manager") setUsers(await api("/users"));
        })
        .catch(() => {
          sessionStorage.removeItem("kontur-mode");
        });
    }
    return () => {
      active = false;
    };
  }, []);
  async function login(form) {
    const u = await api("/login", "POST", form);
    await loadLive();
    setMode("live");
    sessionStorage.setItem("kontur-mode", "live");
    setUser(u);
    if (u.role === "master") setPage("board");
    if (u.role === "manager") setUsers(await api("/users"));
    setModal(null);
    notify("Вы вошли в рабочее пространство");
  }
  async function demo() {
    setMobile(false);
    if (mode === "live") {
      try {
        await api("/logout", "POST");
      } catch {}
      sessionStorage.removeItem("kontur-mode");
      setData(stored());
      setMode("demo");
      setUser(demoUser);
      setSelected(1);
      setMessages([]);
      notify("Включён деморежим: данные хранятся в этом браузере");
    } else setModal({ type: "login" });
  }
  async function save(kind, form) {
    if (kind === "login") return login(form);
    const collection = kind === "project" ? data.projects : kind === "task" ? data.tasks : data.defects;
    const id = Math.max(0, ...collection.map(item => item.id)) + 1;
    if (mode === "live") {
      const path =
        kind === "project"
          ? "/projects"
          : `/projects/${pid}/${kind === "task" ? "tasks" : "defects"}`;
      await api(path, "POST", form);
      await loadLive();
    } else
      setData((d) => ({
        ...d,
        [kind === "project"
          ? "projects"
          : kind === "task"
            ? "tasks"
            : "defects"]: [
          ...d[
            kind === "project"
              ? "projects"
              : kind === "task"
                ? "tasks"
                : "defects"
          ],
          {
            ...form,
            id,
            ...(kind === "project" ? {} : { project_id: pid }),
            ...(kind === "task"
              ? { status: "planned", progress: 0 }
              : kind === "defect"
                ? { status: "open" }
                : {}),
          },
        ],
      }));
    setModal(null);
    notify(
      kind === "project"
        ? "Объект добавлен"
        : kind === "task"
          ? "Работа добавлена в план"
          : "Замечание зафиксировано",
    );
  }
  async function update(kind, item, patch) {
    try {
      if (mode === "live") {
        await api(`/projects/${pid}/${kind}/${item.id}`, "PATCH", patch);
        await loadLive();
      } else
        setData((d) => ({
          ...d,
          [kind]: d[kind].map((x) =>
            x.id === item.id ? { ...x, ...patch } : x,
          ),
        }));
      notify("Изменения сохранены");
      return true;
    } catch (e) {
      notify(e.message);
      return false;
    }
  }
  function exportCSV() {
    const rows = [
      [
        "Работа",
        "Этап",
        "Исполнитель",
        "Начало",
        "Окончание",
        "Статус",
        "Прогресс",
        "Плановая стоимость",
      ],
      ...tasks.map((t) => [
        t.title,
        t.stage,
        t.assignee,
        t.start_date.slice(0, 10),
        t.end_date.slice(0, 10),
        statusNames[t.status],
        t.progress,
        t.cost,
      ]),
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((row) =>
          row
            .map((v) => {
              let s = String(v);
              if (/^[=+\-@]/.test(s)) s = "'" + s;
              return '"' + s.replaceAll('"', '""') + '"';
            })
            .join(";"),
        )
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "kontur-plan.csv";
    a.click();
    URL.revokeObjectURL(url);
    notify("План работ выгружен в CSV");
  }
  async function send(text = draft) {
    if (!text.trim() || sending || !pid) return;
    if (mode === "demo") {
      setDraft(text);
      setModal({ type: "login" });
      return;
    }
    const target = pid;
    setDraft("");
    setChatError("");
    setSending(true);
    try {
      const answer = await api(`/projects/${target}/messages`, "POST", {
        content: text,
      });
      if (activePid.current === target)
        setMessages((m) => [...m, { role: "user", content: text }, answer]);
    } catch (e) {
      setChatError(e.message);
      setDraft(text);
    } finally {
      setSending(false);
    }
  }
  function go(p, id) {
    setPage(p);
    if (id) setSelected(id);
    setMobile(false);
  }
  const visibleTasks = tasks.filter(
    (t) =>
      (filter === "all" || t.status === filter) &&
      `${t.title} ${t.assignee}`.toLowerCase().includes(search.toLowerCase()),
  );
  const activeTasks = data.tasks.filter((t) => t.status === "active");
  const done = data.tasks.filter((t) => t.status === "done").length;
  const openDefects = data.defects.filter(
    (d) => d.status !== "accepted",
  ).length;
  const completion = progress(tasks);
  const plannedCost = tasks.reduce((s, t) => s + Number(t.cost), 0);
  const today = new Date().toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="app">
      <aside className={"sidebar " + (mobile ? "visible" : "")}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go("overview");
          }}
        >
          <span className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          КОНТУР<span className="brand-dot">®</span>
        </a>
        <div className="brand-caption">ПРОСТРАНСТВО ПОД КОНТРОЛЕМ</div>
        <div className="workspace">
          <span className="workspace-icon">
            <Building2 size={19} />
          </span>
          <div>
            <b>Строй Ателье</b>
            <small>Рабочее пространство</small>
          </div>
          <span className="workspace-dot" />
        </div>
        <div className="nav-label">УПРАВЛЕНИЕ</div>
        <nav>
          {nav.filter(([key]) => key !== "teamchat" || user.role !== "client").map(([key, label, Icon]) => (
            <button
              key={key}
              className={page === key ? "nav-item active" : "nav-item"}
              onClick={() => go(key)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {key === "projects" && <em>{projects.length}</em>}
              {key === "assistant" && <span className="ai-tag">AI</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-note">
            <span className="little-cross">✳</span>
            <h4>От плана — к результату.</h4>
            <p>
              Все этапы ремонта.
              <br />
              Одна общая картина.
            </p>
            <div className="mini-line" />
          </div>
          {mode === "demo" ? (
            <button className="profile" onClick={demo}>
              <b>Войти</b>
              <LogIn size={16} aria-hidden="true" />
            </button>
          ) : (
            <button className="profile" onClick={demo} title="Выйти из системы">
              <span className="avatar" aria-hidden="true">
                {user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </span>
              <span>
                <b>{user.name}</b>
                <small>{roles[user.role]}</small>
              </span>
              <LogOut size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
      {mobile && (
        <div className="mobile-overlay" onClick={() => setMobile(false)} />
      )}
      <main>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              aria-label="Открыть меню"
              onClick={() => setMobile(true)}
            >
              <Menu size={22} />
            </button>
            <span>Рабочее пространство</span>
            <ChevronRight size={14} />
            <b>{nav.find((n) => n[0] === page)[1]}</b>
          </div>
          <div className="topbar-right">
            <span className="today">
              <span className="green-dot" />
              {today}
            </span>
            <button className={"mode-button " + mode} onClick={demo}>
              {mode === "demo" ? "Деморежим" : "Рабочий режим"}
              <ChevronDown size={13} />
            </button>
          </div>
        </header>
        <div className="content">
          <div className="page-heading" key={page}>
            <div>
              <div className="eyebrow">
                КОНТУР /{" "}
                {page === "overview"
                  ? "ЦЕНТР УПРАВЛЕНИЯ"
                  : page === "assistant"
                    ? "ВАШ ЛИЧНЫЙ НАВИГАТОР"
                    : "РАБОЧЕЕ ПРОСТРАНСТВО"}
              </div>
              <h1>
                {crewPages[page] || (page === "overview"
                  ? "Каждая деталь под контролем."
                  : page === "projects"
                    ? "Ваши объекты."
                    : page === "schedule"
                      ? "От замысла к результату."
                      : page === "quality"
                        ? "Качество в деталях."
                        : "Ремонт становится понятнее.")}
              </h1>
              <p>
                {!crewPages[page] && (page === "overview"
                  ? "Планы, команда и ход работ — в одном пространстве."
                  : page === "projects"
                    ? "У каждого пространства — своя история. Держите её в фокусе."
                    : page === "schedule"
                      ? "Планируйте этапы, распределяйте работы и следите за сроками."
                      : page === "quality"
                        ? "Фиксируйте замечания и принимайте результат без упущений."
                        : "Спросите о сроках, этапах и приёмке — мы поможем разобраться.")}
              </p>
            </div>
            {page === "projects" && user.role === "manager" ? (
              <button
                className="button primary"
                onClick={() => setModal({ type: "project" })}
              >
                <Plus size={17} />
                Новый объект
              </button>
            ) : page === "overview" ? (
              <button
                className="button secondary"
                onClick={() => go("schedule")}
              >
                <CalendarRange size={17} />
                Открыть график
                <ArrowUpRight size={15} />
              </button>
            ) : null}
          </div>
          {page === "overview" && (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-label">
                    <span /> ФОКУС НА СЕГОДНЯ
                  </span>
                  <h2>
                    Большие перемены.
                    <br />
                    <span>Точный план.</span>
                  </h2>
                  <p>
                    {activeTasks.length}{" "}
                    {activeTasks.length === 1
                      ? "работа в процессе"
                      : "работы в процессе"}
                    . Команда создаёт новые
                    <br className="desktop-br" /> пространства, а вы видите
                    каждый шаг.
                  </p>
                  <button onClick={() => go("schedule")} className="hero-link">
                    Перейти к работам <ArrowUpRight size={18} />
                  </button>
                </div>
                <div className="hero-drawing">
                  <Blueprint large />
                  <span className="drawing-label">ПЛАН / МАСШТАБ 1:100</span>
                  <div className="drawing-compass">
                    N<span>↑</span>
                  </div>
                </div>
                <span className="hero-index">01 — ОБЩАЯ КАРТИНА</span>
              </section>
              <section className="stats">
                {[
                  [
                    Building2,
                    "Активных объектов",
                    String(projects.length).padStart(2, "0"),
                    "В вашем рабочем пространстве",
                    "projects",
                  ],
                  [
                    HardHat,
                    "Работ в процессе",
                    String(activeTasks.length).padStart(2, "0"),
                    "Команда на объектах",
                    "schedule",
                  ],
                  [
                    CheckCheck,
                    "Работ завершено",
                    String(done).padStart(2, "0"),
                    `Из ${data.tasks.length} запланированных`,
                    "schedule",
                  ],
                  [
                    Flag,
                    "Требуют внимания",
                    String(openDefects).padStart(2, "0"),
                    "Замечания к качеству",
                    "quality",
                  ],
                ].map(([Icon, label, value, sub, p], i) => (
                  <button
                    className={"stat stat-" + i}
                    key={label}
                    onClick={() => go(p)}
                  >
                    <div className="stat-top">
                      <span>{label}</span>
                      <Icon size={19} />
                    </div>
                    <strong>
                      {value}
                      <ArrowUpRight size={19} />
                    </strong>
                    <small>{sub}</small>
                  </button>
                ))}
              </section>
              <div className="section-heading">
                <h2>
                  Объекты в работе <span>{projects.length}</span>
                </h2>
                <button className="text-button" onClick={() => go("projects")}>
                  Все объекты
                  <ArrowRight size={16} />
                </button>
              </div>
              <div className="project-grid">
                {projects.slice(0, 3).map((p, i) => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    tasks={data.tasks.filter((t) => t.project_id === p.id)}
                    index={i}
                    onClick={() => go("schedule", p.id)}
                  />
                ))}
              </div>
              <div className="bottom-grid">
                <section className="panel">
                  <div className="panel-heading">
                    <h2>Ближайшие работы</h2>
                    <button
                      className="icon-button"
                      aria-label="Открыть все работы"
                      onClick={() => go("schedule")}
                    >
                      <ArrowUpRight size={19} />
                    </button>
                  </div>
                  {data.tasks
                    .filter((t) => t.status !== "done")
                    .sort((a, b) => a.end_date.localeCompare(b.end_date))
                    .slice(0, 3)
                    .map((t) => (
                      <button
                        className="upcoming"
                        key={t.id}
                        onClick={() => go("schedule", t.project_id)}
                      >
                        <span className="task-square">
                          <Layers size={16} />
                        </span>
                        <div>
                          <b>{t.title}</b>
                          <small>
                            {projects.find((p) => p.id === t.project_id)?.name}
                          </small>
                        </div>
                        <span className="upcoming-date">
                          {date(t.end_date)}
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  {!data.tasks.some((t) => t.status !== "done") && (
                    <Empty
                      title="План выполнен"
                      text="Добавьте следующие работы в график."
                    />
                  )}
                </section>
                <section className="assistant-card">
                  <span className="assistant-star">
                    <Sparkles size={23} />
                  </span>
                  <span className="eyebrow">КОНТУР ПОМОЖЕТ</span>
                  <h3>
                    Всё начинается
                    <br />с понятного ответа.
                  </h3>
                  <p>
                    Что идёт после штукатурки?
                    <br />
                    Как принять скрытые работы?
                  </p>
                  <button
                    className="text-button"
                    onClick={() => go("assistant")}
                  >
                    Спросить помощника <ArrowUpRight size={17} />
                  </button>
                </section>
              </div>
            </>
          )}
          {page === "projects" && (
            <>
              <div className="toolbar">
                <label className="search">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Найти объект или адрес"
                  />
                </label>
                <span className="muted">
                  {projects.length} объекта в пространстве
                </span>
              </div>
              <div className="project-grid full">
                {projects
                  .filter((p) =>
                    `${p.name} ${p.address}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((p, i) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      tasks={data.tasks.filter((t) => t.project_id === p.id)}
                      index={i}
                      onClick={() => go("schedule", p.id)}
                    />
                  ))}
              </div>
              {!projects.filter((p) =>
                `${p.name} ${p.address}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              ).length && (
                <Empty
                  title="Объекты не найдены"
                  text="Измените запрос или добавьте новый объект."
                />
              )}
            </>
          )}
          {(["schedule", "quality", "assistant"].includes(page) || !!crewPages[page]) && (
            <div className="project-selector">
              <span className="selector-icon">
                <Building2 size={20} />
              </span>
              <div>
                <small>ВЫБРАННЫЙ ОБЪЕКТ</small>
                <select
                  aria-label="Выбрать объект"
                  value={pid || ""}
                  disabled={sending}
                  onChange={(e) => setSelected(Number(e.target.value))}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <span className="project-address">
                <MapPin size={14} />
                {project?.address}
              </span>
            </div>
          )}
          {crewPages[page] && project && (page !== "teamchat" || user.role !== "client") && (
            <Crew
              key={`${page}-${project.id}-${mode}-${user.id}`}
              page={page}
              project={project}
              tasks={tasks}
              defects={defects}
              user={user}
              mode={mode}
              api={api}
              editing={editing}
              editTask={(item) => setModal({ type: "taskDetail", item })}
              addTask={() => setModal({ type: "task" })}
              reload={loadLive}
              updateTask={(item, patch) => update("tasks", item, patch)}
              openLogin={() => setModal({ type: "login" })}
            />
          )}
          {page === "schedule" && project && (
            <>
              <section className="project-summary">
                <div>
                  <span className="muted">Общая готовность</span>
                  <strong>
                    {completion}
                    <small>%</small>
                  </strong>
                  <div className="progress-track">
                    <div style={{ width: completion + "%" }} />
                  </div>
                </div>
                <div>
                  <span className="muted">Период работ</span>
                  <h3>
                    {date(project.start_date)} — {date(project.end_date)}
                  </h3>
                  <small>
                    {tasks.filter((t) => t.status === "done").length} из{" "}
                    {tasks.length} работ завершено
                  </small>
                </div>
                <div>
                  <span className="muted">Бюджет объекта</span>
                  <h3>{money(project.budget)}</h3>
                  <small
                    className={plannedCost > project.budget ? "danger" : ""}
                  >
                    План работ: {money(plannedCost)}
                  </small>
                </div>
                <button className="button secondary" onClick={exportCSV}>
                  <Download size={16} />
                  Выгрузить план
                </button>
              </section>
              <div className="section-heading">
                <h2>
                  План выполнения <span>{tasks.length}</span>
                </h2>
                {editing && (
                  <button
                    className="button primary"
                    onClick={() => setModal({ type: "task" })}
                  >
                    <Plus size={17} />
                    Добавить работу
                  </button>
                )}
              </div>
              <div className="toolbar">
                <div className="tabs">
                  {[
                    ["all", "Все работы"],
                    ["active", "В работе"],
                    ["review", "На проверке"],
                    ["done", "Завершены"],
                  ].map(([s, label]) => (
                    <button
                      key={s}
                      onClick={() => setFilter(s)}
                      className={filter === s ? "selected" : ""}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="search compact">
                  <Search size={16} />
                  <input
                    placeholder="Поиск работы"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              <section className="panel task-table">
                <div className="task-table-head">
                  <span>РАБОТА / ИСПОЛНИТЕЛЬ</span>
                  <span>СРОКИ</span>
                  <span>ГОТОВНОСТЬ</span>
                  <span>СТАТУС</span>
                </div>
                {visibleTasks.map((t, i) => (
                  <button
                    key={t.id}
                    className="task-row"
                    onClick={() => setModal({ type: "taskDetail", item: t })}
                  >
                    <div className="task-title">
                      <span className={"row-number " + t.status}>
                        {t.status === "done" ? (
                          <Check size={16} />
                        ) : (
                          String(i + 1).padStart(2, "0")
                        )}
                      </span>
                      <div>
                        <b>{t.title}</b>
                        <small>
                          {t.stage} · {t.assignee}
                        </small>
                      </div>
                    </div>
                    <span className="dates">
                      {date(t.start_date)} — {date(t.end_date)}
                      {t.status !== "done" &&
                        t.end_date.slice(0, 10) < day() && (
                          <small className="danger">Срок прошёл</small>
                        )}
                    </span>
                    <span className="row-progress">
                      <span className="progress-track">
                        <span style={{ width: t.progress + "%" }} />
                      </span>
                      <small>{t.progress}%</small>
                    </span>
                    <Badge status={t.status} />
                  </button>
                ))}
                {!visibleTasks.length && (
                  <Empty
                    title="Работ пока нет"
                    text="Измените фильтр или добавьте работу в план."
                  />
                )}
              </section>
              <div className="section-heading">
                <h2>Лента времени</h2>
                <span className="muted">Весь период объекта</span>
              </div>
              <Timeline tasks={tasks} project={project} />
            </>
          )}
          {page === "quality" && project && (
            <>
              <div className="quality-intro">
                <div>
                  <ClipboardCheck size={24} />
                  <h3>
                    {defects.filter((d) => d.status === "accepted").length} из{" "}
                    {defects.length} замечаний принято
                  </h3>
                  <p>Открыто → исправлено → принято заказчиком</p>
                </div>
                <button
                  className="button primary"
                  onClick={() => setModal({ type: "defect" })}
                >
                  <Plus size={17} />
                  Новое замечание
                </button>
              </div>
              <div className="toolbar">
                <div className="tabs">
                  {[
                    ["all", "Все"],
                    ["open", "Открытые"],
                    ["fixed", "Исправленные"],
                    ["accepted", "Принятые"],
                  ].map(([s, label]) => (
                    <button
                      key={s}
                      className={filter === s ? "selected" : ""}
                      onClick={() => setFilter(s)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="defect-grid">
                {defects
                  .filter((d) => filter === "all" || d.status === filter)
                  .map((d) => (
                    <article className="defect-card" key={d.id}>
                      <div className="defect-top">
                        <span className={"priority " + d.priority}>
                          {d.priority === "high"
                            ? "Высокий"
                            : d.priority === "medium"
                              ? "Средний"
                              : "Низкий"}{" "}
                          приоритет
                        </span>
                        <span className="muted">#{String(d.id).slice(-4)}</span>
                      </div>
                      <h3>{d.title}</h3>
                      <p>
                        <MapPin size={14} />
                        {d.room}
                      </p>
                      <div className="defect-bottom">
                        <Badge defect status={d.status} />
                        {d.status === "open" && editing ? (
                          <button
                            className="text-button"
                            onClick={() =>
                              update("defects", d, { status: "fixed" })
                            }
                          >
                            Исправлено
                            <Check size={16} />
                          </button>
                        ) : d.status === "fixed" && (editing || user.role === "client") ? (
                          <button
                            className="text-button"
                            onClick={() =>
                              update("defects", d, { status: "accepted" })
                            }
                          >
                            Принять
                            <CheckCheck size={16} />
                          </button>
                        ) : d.status === "accepted" && (editing || user.role === "client") ? (
                          <button
                            className="text-button"
                            onClick={() =>
                              update("defects", d, { status: "open" })
                            }
                          >
                            Открыть снова
                          </button>
                        ) : null}
                      </div>
                    </article>
                  ))}
              </div>
              {!defects.filter((d) => filter === "all" || d.status === filter)
                .length && (
                <Empty
                  title="Здесь всё в порядке"
                  text="Замечаний с выбранным статусом нет."
                />
              )}
            </>
          )}
          {page === "assistant" && project && (
            <div className="chat-layout">
              <section className="chat panel">
                <div className="chat-heading">
                  <span className="assistant-star">
                    <Sparkles size={21} />
                  </span>
                  <div>
                    <b>КОНТУР · помощник заказчика</b>
                    <small>
                      {mode === "demo"
                        ? "Ollama доступна после входа"
                        : "Ollama · учитывает данные объекта"}
                    </small>
                  </div>
                  <span className={"chat-state " + mode}>
                    {mode === "demo" ? "ДЕМО" : "AI"}
                  </span>
                </div>
                <div className="chat-messages">
                  {messages.length === 0 && (
                    <div className="chat-welcome">
                      <div className="welcome-symbol">✳</div>
                      <h2>
                        Давайте разберёмся
                        <br />в вашем ремонте.
                      </h2>
                      <p>
                        Помогу понять, что происходит на объекте,
                        <br />к чему готовиться и на что обратить внимание.
                      </p>
                      {mode === "demo" && (
                        <button
                          className="button primary chat-login"
                          onClick={() => setModal({ type: "login" })}
                        >
                          <LogIn size={16} />
                          Войти и открыть чат
                        </button>
                      )}
                      <div className="suggestions">
                        {[
                          "Что сейчас происходит на объекте?",
                          "Какие работы запланированы дальше?",
                          "На что обратить внимание при приёмке?",
                        ].map((q) => (
                          <button key={q} onClick={() => send(q)}>
                            {q}
                            <ArrowUpRight size={16} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {messages.map((m, i) => (
                    <div key={m.id || i} className={"message " + m.role}>
                      <span className="message-avatar">
                        {m.role === "assistant" ? (
                          <Sparkles size={16} />
                        ) : (
                          user.name[0]
                        )}
                      </span>
                      <div>
                        <small>
                          {m.role === "assistant" ? "КОНТУР" : "Вы"}
                        </small>
                        <p>{m.content}</p>
                      </div>
                    </div>
                  ))}
                  {sending && (
                    <div className="message assistant">
                      <span className="message-avatar">
                        <Sparkles size={16} />
                      </span>
                      <p className="thinking">
                        <Loader2 size={16} className="spin" />
                        Помощник изучает план работ…
                      </p>
                    </div>
                  )}
                  <div ref={chatEnd} />
                </div>
                {chatError && (
                  <div className="chat-error" role="alert">
                    <AlertCircle size={17} />
                    {chatError}
                  </div>
                )}
                <form
                  className="chat-input"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send();
                  }}
                >
                  <textarea
                    aria-label="Сообщение помощнику"
                    placeholder="Что вы хотите узнать о ремонте?"
                    maxLength={2000}
                    value={draft}
                    disabled={sending}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                  />
                  <button
                    className="send-button"
                    disabled={sending || !draft.trim()}
                    aria-label="Отправить сообщение"
                  >
                    {sending ? (
                      <Loader2 className="spin" size={20} />
                    ) : (
                      <ArrowRight size={20} />
                    )}
                  </button>
                </form>
                <p className="chat-disclaimer">
                  {mode === "demo"
                    ? "Войдите, чтобы отправить вопрос. Черновик сохранится при входе."
                    : "Ответы AI помогают ориентироваться. Изменения сроков и стоимости согласуйте с прорабом."}
                </p>
              </section>
              <aside className="chat-context">
                <span className="eyebrow">В КОНТЕКСТЕ ОБЪЕКТА</span>
                <Blueprint />
                <h3>{project.name}</h3>
                <p>
                  {project.area} м² · {project.type}
                </p>
                <div className="context-line">
                  <span>Готовность</span>
                  <b>{completion}%</b>
                </div>
                <div className="progress-track">
                  <div style={{ width: completion + "%" }} />
                </div>
                <div className="context-line">
                  <span>Сдача по плану</span>
                  <b>{date(project.end_date)}</b>
                </div>
                <div className="context-line">
                  <span>Замечания</span>
                  <b>{defects.filter((d) => d.status !== "accepted").length}</b>
                </div>
                <div className="context-note">
                  <Layers size={19} />
                  <p>
                    Помощник видит план работ и замечания выбранного объекта.
                  </p>
                </div>
              </aside>
            </div>
          )}
          {!project && (["schedule", "quality", "assistant"].includes(page) || !!crewPages[page]) && (
            <Empty
              title="Сначала добавьте объект"
              text="Руководитель может создать объект в разделе «Объекты»."
            />
          )}
          <footer>
            <span>
              КОНТУР <i>·</i> Пространство под контролем
            </span>
            <span>
              {mode === "demo"
                ? "Демонстрационные данные · сохраняются в браузере"
                : "Рабочее пространство · данные на сервере"}
              <span className="green-dot" />
            </span>
          </footer>
        </div>
      </main>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
          <button aria-label="Закрыть уведомление" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <MobileWorkspace page={page} setPage={page => { setPage(page); setMobile(false); }} role={user.role} />
      {modal && (
        <Modal
          modal={modal}
          close={() => setModal(null)}
          save={save}
          users={users}
          mode={mode}
          editing={editing || (user.role === "master" && modal.type === "taskDetail" && modal.item.assignee_id === user.id && modal.item.status !== "done")}
          isMaster={user.role === "master"}
          update={update}
        />
      )}
    </div>
  );
}
function ProjectCard({ project: p, tasks, index, onClick }) {
  const pc = progress(tasks);
  return (
    <button className={"project-card variant-" + (index % 3)} onClick={onClick}>
      <div className="project-visual">
        <span className="project-type">
          {p.type} <span>·</span> {p.area} м²
        </span>
        <Blueprint variant={index % 3} />
        <span className="project-open">
          <ArrowUpRight size={19} />
        </span>
        <span className="project-code">
          КТ / {String(p.id).padStart(3, "0")}
        </span>
      </div>
      <div className="project-body">
        <h3>{p.name}</h3>
        <p>
          <MapPin size={13} />
          {p.address}
        </p>
        <div className="project-progress-label">
          <span>Общая готовность</span>
          <b>
            {pc}
            <small>%</small>
          </b>
        </div>
        <div className="progress-track">
          <div style={{ width: pc + "%" }} />
        </div>
        <div className="project-bottom">
          <span>
            <Clock3 size={13} />
            До {date(p.end_date)}
          </span>
          <span>
            {tasks.filter((t) => t.status === "done").length}/{tasks.length}{" "}
            работ
            <ArrowRight size={14} />
          </span>
        </div>
      </div>
    </button>
  );
}
function Timeline({ tasks, project }) {
  const start = new Date(project.start_date).getTime(),
    end = new Date(project.end_date).getTime(),
    total = Math.max(end - start, 86400000),
    pct = (d) =>
      Math.max(
        0,
        Math.min(100, ((new Date(d).getTime() - start) / total) * 100),
      );
  return (
    <div className="timeline panel">
      <div className="timeline-head">
        <span>ЭТАП / РАБОТА</span>
        <div>
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i}>
              {date(new Date(start + (total * i) / 4).toISOString())}
            </span>
          ))}
        </div>
      </div>
      {tasks.map((t) => (
        <div className="timeline-row" key={t.id}>
          <span title={t.title}>{t.title}</span>
          <div className="timeline-track">
            <div
              className={"timeline-bar " + t.status}
              style={{
                left: pct(t.start_date) + "%",
                width: Math.max(1, pct(t.end_date) - pct(t.start_date)) + "%",
              }}
              title={`${t.title}: ${date(t.start_date)} — ${date(t.end_date)}`}
            >
              <span>{t.progress}%</span>
            </div>
          </div>
        </div>
      ))}
      {!tasks.length && <Empty title="График ещё не заполнен" />}
    </div>
  );
}
function Modal({ modal, close, save, users, mode, editing, isMaster, update }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const dialog = useRef(null);
  const t = modal.type,
    item = modal.item;
  const [value, setValue] = useState(item?.progress || 0);
  const [status, setStatus] = useState(
    isMaster && editing && item?.status === "planned" ? "active" : item?.status || "planned",
  );
  useEffect(() => {
    const old = document.activeElement;
    dialog.current?.focus();
    function key(e) {
      if (e.key === "Escape" && !busy) close();
      if (e.key === "Tab") {
        const nodes = dialog.current?.querySelectorAll(
          'button:not(:disabled),input,select,textarea,[tabindex="0"]',
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === dialog.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      old?.focus();
    };
  }, [busy]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = Object.fromEntries(new FormData(e.target));
      for (const k of ["budget", "area", "cost", "client_id", "foreman_id"])
        if (k in form) form[k] = Number(form[k]);
      if (form.end_date && form.start_date && form.end_date < form.start_date)
        throw new Error("Окончание не может быть раньше начала");
      if (t === "taskDetail") {
        const ok = await update("tasks", item, {
          status,
          ...(editing && !isMaster ? {priority: form.priority, room: form.room, description: form.description} : {}),
          progress:
            status === "done" ? 100 : status === "planned" ? 0 : Number(value),
        });
        if (ok) close();
        else setError("Не удалось сохранить изменения. Попробуйте снова.");
      } else await save(t, form);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        ref={dialog}
      >
        <div className="modal-heading">
          <div>
            <div className="eyebrow">
              КОНТУР /{" "}
              {t === "login" ? "РАБОЧЕЕ ПРОСТРАНСТВО" : "НОВАЯ ДЕТАЛЬ ПЛАНА"}
            </div>
            <h2 id="modal-title">
              {t === "project"
                ? "Новый объект"
                : t === "task"
                  ? "Новая работа"
                  : t === "defect"
                    ? "Замечание к качеству"
                    : t === "taskDetail"
                      ? "Карточка работы"
                      : "Вход в систему"}
            </h2>
          </div>
          <button
            className="icon-button"
            type="button"
            disabled={busy}
            aria-label="Закрыть"
            onClick={close}
          >
            <X size={21} />
          </button>
        </div>
        <form onSubmit={submit}>
          {t === "login" && (
            <>
              <p className="form-note">
                Для работы с PostgreSQL и Ollama запустите Docker Compose.
                Демоданные останутся в браузере.
              </p>
              <label>
                Электронная почта
                <input
                  type="email"
                  name="email"
                  defaultValue="manager@kontur.local"
                  required
                  autoComplete="username"
                />
              </label>
              <label>
                Пароль
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              <p className="demo-credentials">
                Демоаккаунты: manager / foreman / client / master / electrician @kontur.local
                <br />
                Пароль: Kontur2026! (если включён SEED_DEMO)
              </p>
            </>
          )}
          {t === "project" && (
            <>
              <label>
                Название объекта
                <input
                  name="name"
                  placeholder="Например, квартира на Арбате"
                  maxLength={200}
                  required
                />
              </label>
              <label>
                Адрес
                <input
                  name="address"
                  placeholder="Город, улица, дом"
                  required
                />
              </label>
              <div className="form-grid">
                <label>
                  Тип объекта
                  <select name="type">
                    <option>Квартира</option>
                    <option>Офис</option>
                    <option>Загородный дом</option>
                    <option>Коммерческое помещение</option>
                  </select>
                </label>
                <label>
                  Площадь, м²
                  <input
                    name="area"
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                  />
                </label>
              </div>
              <label>
                Бюджет, ₽
                <input name="budget" type="number" min="0" step="1" required />
              </label>
              <div className="form-grid">
                <label>
                  Заказчик
                  <select name="client_id">
                    <option value="0">Не назначен</option>
                    {(mode === "demo"
                      ? [{ id: 3, name: "Анна Смирнова", role: "client" }]
                      : users
                    )
                      .filter((u) => u.role === "client")
                      .map((u) => (
                        <option value={u.id} key={u.id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Прораб
                  <select name="foreman_id">
                    <option value="0">Не назначен</option>
                    {(mode === "demo"
                      ? [{ id: 2, name: "Михаил Соколов", role: "foreman" }]
                      : users
                    )
                      .filter((u) => u.role === "foreman")
                      .map((u) => (
                        <option value={u.id} key={u.id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            </>
          )}
          {t === "task" && (
            <>
              <label>
                Название работы
                <input
                  name="title"
                  maxLength={200}
                  required
                  placeholder="Например, укладка паркета"
                />
              </label>
              <label>
                Этап
                <select name="stage">
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Исполнитель
                <input
                  name="assignee"
                  required
                  placeholder="Имя специалиста или бригада"
                />
              </label>
              <div className="form-grid">
                <label>Помещение<input name="room" maxLength={120} placeholder="Например, кухня" /></label>
                <label>Приоритет<select name="priority" defaultValue="medium">{Object.entries(priorities).map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></label>
              </div>
              <label>Задание и ожидаемый результат<textarea name="description" maxLength={3000} placeholder="Объём работ, требования к качеству и что проверить перед приёмкой" /></label>
              <label>
                Плановая стоимость, ₽
                <input
                  name="cost"
                  type="number"
                  min="0"
                  defaultValue="0"
                  required
                />
              </label>
            </>
          )}
          {["project", "task"].includes(t) && (
            <div className="form-grid">
              <label>
                Начало
                <input
                  name="start_date"
                  type="date"
                  defaultValue={day()}
                  required
                />
              </label>
              <label>
                Окончание
                <input
                  name="end_date"
                  type="date"
                  defaultValue={day(14)}
                  required
                />
              </label>
            </div>
          )}
          {t === "defect" && (
            <>
              <label>
                Что нужно исправить?
                <textarea
                  name="title"
                  maxLength={1000}
                  required
                  placeholder="Опишите замечание и ожидаемый результат"
                />
              </label>
              <label>
                Помещение
                <input name="room" required placeholder="Например, гостиная" />
              </label>
              <label>
                Приоритет
                <select name="priority" defaultValue="medium">
                  <option value="low">Низкий</option>
                  <option value="medium">Средний</option>
                  <option value="high">Высокий</option>
                </select>
              </label>
            </>
          )}
          {t === "taskDetail" && (
            <>
              <h3>{item.title}</h3>
              <p className="form-note">КТ-{item.id} · {priorities[item.priority || "medium"]} приоритет{item.room ? ` · ${item.room}` : ""}</p>
              {editing && !isMaster ? <>
                <div className="form-grid"><label>Помещение<input name="room" defaultValue={item.room || ""} maxLength={120}/></label><label>Приоритет<select name="priority" defaultValue={item.priority || "medium"}>{Object.entries(priorities).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label></div>
                <label>Задание и ожидаемый результат<textarea name="description" defaultValue={item.description || ""} maxLength={3000}/></label>
              </> : item.description && <p className="task-description">{item.description}</p>}
              <p className="form-note">
                {item.stage} · {item.assignee}
                <br />
                {date(item.start_date)} — {date(item.end_date)} ·{" "}
                {money(item.cost)}
              </p>
              <label>
                Статус
                <select
                  disabled={!editing}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    if (e.target.value === "done") setValue(100);
                    if (e.target.value === "planned") setValue(0);
                  }}
                >
                  {Object.entries(statusNames).filter(([s]) => !isMaster || !editing || s === status || ["active", "review"].includes(s)).map(([s, n]) => (
                    <option value={s} key={s}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Готовность: {value}%
                <input
                  disabled={!editing || ["done", "planned"].includes(status)}
                  type="range"
                  min="0"
                  max="100"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </label>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="button secondary"
              type="button"
              onClick={close}
              disabled={busy}
            >
              Закрыть
            </button>
            {(t !== "taskDetail" || editing) && (
              <button className="button primary" disabled={busy}>
                {busy ? (
                  <Loader2 size={17} className="spin" />
                ) : t === "login" ? (
                  <LogIn size={17} />
                ) : (
                  <Check size={17} />
                )}{" "}
                {t === "login"
                  ? "Войти"
                  : t === "taskDetail"
                    ? "Сохранить"
                    : "Добавить"}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
if ("serviceWorker" in navigator && !navigator.userAgent.includes("KonturAndroid/")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(console.warn);
  });
}
createRoot(document.getElementById("root")).render(<App />);
