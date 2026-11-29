import { TopicManager, QuizWorkspace } from './components/StudySyncIntegration';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { QuizzesPage } from './pages/QuizzesPage';
import { PlannerPage } from './pages/PlannerPage';
import { WellnessPage } from './pages/WellnessPage';
import type { NavigationSection } from './types/studysync';
import './StudySyncIntegration.css';

import { useStudySync } from './hooks/useStudySync';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";


type IconName =
  | "grid"
  | "book"
  | "spark"
  | "chart"
  | "calendar"
  | "heart"
  | "arrow"
  | "plus"
  | "upload"
  | "chevron"
  | "bell"
  | "sun"
  | "moon"
  | "help"
  | "settings"
  | "close"
  | "check"
  | "clock"
  | "target"
  | "file"
  | "menu"
  | "leaf"
  | "logout";

function Icon({
  name,
  size = 20,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const paths: Record<IconName, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.6" />
        <rect x="14" y="3" width="7" height="7" rx="1.6" />
        <rect x="3" y="14" width="7" height="7" rx="1.6" />
        <rect x="14" y="14" width="7" height="7" rx="1.6" />
      </>
    ),
    book: (
      <>
        <path d="M12 5.5C9 3.4 5.5 3.5 3 4.5v15c3-1 6-1 9 1 3-2 6-2 9-1v-15c-3-1-6-1-9 1Z" />
        <path d="M12 5.5v15" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        <path d="m20 2 .7 2.3L23 5l-2.3.7L20 8l-.7-2.3L17 5l2.3-.7L20 2Z" />
      </>
    ),
    chart: (
      <>
        <path d="M4 3v17h17M9 15v-4m5 4V7m5 8v-5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4m10-4v4M3 11h18m-14 4h2m4 0h2m-8 3h2" />
      </>
    ),
    heart: (
      <path d="M20.3 4.8a5.5 5.5 0 0 0-7.8 0l-.5.5-.5-.5a5.5 5.5 0 0 0-7.8 7.8L12 21l8.3-8.4a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    upload: (
      <>
        <path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </>
    ),
    moon: <path d="M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z" />,
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.5M12 17h.01" />
      </>
    ),
    settings: (
      <>
        <path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 2 3h3l1-3 3-1 2-3-2-2 1-3-2-3-3 1-2-3H9Z" />
        <circle cx="11.5" cy="11.5" r="3" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    target: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8m-8 4h5" />
      </>
    ),
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    leaf: (
      <>
        <path d="M20 3C8 2 1 8 5 16c8 6 16-1 15-13ZM4 21 15 9" />
      </>
    ),
    logout: (
      <>
        <path d="M9 3H4v18h5m6-5 4-4-4-4m-6 4h12" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const navigation: { id: string; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Dashboard", icon: "grid" },
  { id: "library", label: "Learning Library", icon: "book" },
  { id: "quizzes", label: "AI Quizzes", icon: "spark" },
  { id: "analytics", label: "Performance Analytics", icon: "chart" },
  { id: "planner", label: "Study Planner", icon: "calendar" },
  { id: "wellness", label: "Student Wellness", icon: "heart" },
];

type Material = { title: string; subject: string; text: string };
type Modal = "subject" | "material" | "help" | "profile" | null;

function StudyArtwork() {
  return (
    <div className="study-art" aria-hidden="true">
      <div className="art-orbit orbit-one" />
      <div className="art-orbit orbit-two" />
      <div className="art-star star-one">
        <Icon name="spark" size={22} />
      </div>
      <div className="art-star star-two">
        <Icon name="spark" size={15} />
      </div>
      <div className="floating-chip chip-check">
        <Icon name="check" size={18} />
      </div>
      <div className="floating-chip chip-spark">
        <Icon name="spark" size={23} />
      </div>
      <svg className="book-art" width="240" height="195" viewBox="0 0 240 195" fill="none">
        <ellipse cx="124" cy="169" rx="83" ry="12" fill="#070e21" opacity=".35" />
        <path d="m43 131 99-22 63 28-98 24-64-30Z" fill="#3C66BB" />
        <path d="m43 131 64 29v13l-64-29v-13Z" fill="#28477F" />
        <path d="m107 160 98-23v13l-98 23v-13Z" fill="#7896C8" />
        <path d="m110 164 91-22m-91 26 91-22" stroke="#B3C7E7" strokeWidth="2" />
        <path d="m52 109 96-23 57 29-96 24-57-30Z" fill="#91B2EC" />
        <path d="m52 109 57 30v12l-57-30v-12Z" fill="#456AA9" />
        <path d="m109 139 96-24v12l-96 24v-12Z" fill="#D0DEF3" />
        <path d="m113 143 87-22m-87 26 87-22" stroke="#94ADD4" strokeWidth="1.5" />
        <path
          d="M64 60c21-5 42-2 60 10 14-17 33-25 56-26l-1 64c-23 1-41 9-55 23-18-12-38-17-61-12l1-59Z"
          fill="#AFC9F7"
          stroke="#5586DC"
          strokeWidth="2"
        />
        <path d="M66 54c20-2 39 3 58 16v56c-19-12-38-16-58-12V54Z" fill="#DBE8FF" />
        <path d="M124 70c16-18 34-26 53-27v59c-20 1-38 10-53 24V70Z" fill="#AAC8FB" />
        <path d="M124 72v54" stroke="#7199DE" strokeWidth="2" />
        <path
          d="m77 70 33 12m-33-2 33 12m-33-2 25 9m33-20c10-9 21-15 31-17m-31 27c10-9 21-15 31-17m-31 27c8-7 15-11 23-14"
          stroke="#7199D6"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="m150 49 10-4v28l-5-2-5 7V49Z" fill="#4C7DE5" />
      </svg>
      <span className="art-dot dot-one" />
      <span className="art-dot dot-two" />
      <span className="art-dot dot-three" />
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  children,
  compact = false,
}: {
  icon: IconName;
  title: string;
  description: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <div className="empty-icon">
        <Icon name={icon} size={25} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const modalRef = useRef<HTMLElement>(null);
  const [notifications, setNotifications] = useState(false);
  
  const { state, activeSection, setActiveSection, toggleTheme, updateStudyTaskStatus, addSubject: addStoredSubject, addMaterial: addStoredMaterial, removeMaterial: removeStoredMaterial } = useStudySync();
  const light = state.theme === 'light';
  // Keep the original Studio pages' internal links in sync with Hania's sidebar.
  useEffect(() => { setPage(activeSection); setMobileNav(false); }, [activeSection]);

  const subjects = state.subjects.map((subject) => ({
   ...subject,
   exam: subject.examDate,
  }));

  const materials = state.materials.map((material) => ({
    id: material.id,
    title: material.fileName,
    subject:
     state.subjects.find(
      (subject) => subject.id === material.subjectId
     )?.name ?? "General notes",
    text: material.extractedText ?? "",
  }));
  const [name, setName] = useState("");
  const [mood, setMood] = useState<number | null>(null);
  const [savedMood, setSavedMood] = useState<number | null>(null);
  // Study plans now come from the persistent shared scheduler.
  // Active schedule dates and tasks come from state.activeStudyPlan.
  const [notice, setNotice] = useState("");
  const current = navigation.find((item) => item.id === page)!;
  const completed = [subjects.length > 0, materials.length > 0, Boolean(state.activeStudyPlan)].filter(
    Boolean,
  ).length;
  const date = new Date();
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const moods = ["Very low", "Low", "Okay", "Good", "Great"];
  useEffect(() => {
    document.documentElement.style.colorScheme = light ? "light" : "dark";
    document.documentElement.style.backgroundColor = light ? "#f4f6fa" : "#0b101b";
    document.body.style.backgroundColor = light ? "#f4f6fa" : "#0b101b";
  }, [light]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = modalRef.current;
    if (!dialog?.contains(document.activeElement))
      dialog?.querySelector<HTMLElement>("input, button")?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModal(null);
      if (event.key !== "Tab" || !dialog) return;
      const controls = [
        ...dialog.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input, select, textarea, a[href]",
        ),
      ];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", trapFocus);
      previous?.focus();
    };
  }, [modal]);
  const navigate = (id: string) => {
    setActiveSection(id as NavigationSection);
    setPage(id);
    setMobileNav(false);
    setNotice("");
  };
  const addSubject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subjectName = String(data.get("subject")).trim();
    if (!subjectName) return;
    if (subjects.some((subject) => subject.name.toLowerCase() === subjectName.toLowerCase())) {
      const input = event.currentTarget.elements.namedItem("subject") as HTMLInputElement;
      input.setCustomValidity("This subject is already in your library.");
      input.reportValidity();
      input.oninput = () => input.setCustomValidity("");
      return;
    }
    addStoredSubject({
      name: subjectName,
      code: '',
      description: '',
      examDate: String(data.get('exam') || ''),
      targetMastery: 80,
    });
    setModal(null);
  };

  
const addMaterial = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  const data = new FormData(event.currentTarget);

  const title = String(data.get("title") ?? "").trim();
  const text = String(data.get("notes") ?? "").trim();
  const subjectName = String(data.get("subject") ?? "");

  if (!title || !text) return;

  const selectedSubject = state.subjects.find(
    (subject) => subject.name === subjectName
  );

  addStoredMaterial({
    id: `mat-${crypto.randomUUID()}`,
    subjectId: selectedSubject?.id ?? "",
    fileName: title,
    format: "txt",
    fileSizeBytes: new Blob([text]).size,
    uploadedAt: new Date().toISOString(),
    processingStatus: "parsed_client",
    processingNote: "Pasted study notes saved locally.",
    extractedText: text,
    extractedTopics: [],
    isSampleData: false,
  });

  setModal(null);
 };



  const createPlan = () => navigate('planner');

  const wellness = (
    <section className="panel wellness-panel">
      <div className="panel-heading">
        <div className="heading-with-icon">
          <span className="small-icon mint">
            <Icon name="heart" size={17} />
          </span>
          <h2>A little check-in</h2>
        </div>
        <span className="subtle-tag">Optional</span>
      </div>
      <p className="panel-description">How’s your energy today? Make room for you, too.</p>
      <div className="mood-options">
        {moods.map((label, index) => (
          <button
            key={label}
            className={`mood-option ${mood === index ? "selected" : ""}`}
            onClick={() => setMood(index)}
            aria-pressed={mood === index}
          >
            <span className="mood-face">
              <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <circle cx="16" cy="16" r="13" />
                <circle cx="11" cy="13" r="1" fill="currentColor" />
                <circle cx="21" cy="13" r="1" fill="currentColor" />
                <path
                  d={
                    index < 2
                      ? "M11 22Q16 15 21 22"
                      : index === 2
                        ? "M11 21H21"
                        : "M10 19Q16 26 22 19"
                  }
                />
              </svg>
            </span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <button
        className="button secondary full"
        disabled={mood === null}
        onClick={() => setSavedMood(mood)}
      >
        {savedMood === mood && mood !== null ? (
          <>
            <Icon name="check" size={16} />
            Check-in recorded for this session
          </>
        ) : (
          "Save check-in"
        )}
      </button>
      <div className="wellness-note">
        <Icon name="leaf" size={14} />
        <span>Small steps count. So do breaks.</span>
      </div>
    </section>
  );
  const gettingStarted = (
    <section className="panel getting-started">
      <div className="panel-heading">
        <h2>Make yourself at home</h2>
        <span className="step-count">{completed} of 3</span>
      </div>
      <p className="panel-description">A few small steps. A smarter way to study.</p>
      <div className="progress-track">
        <div style={{ width: `${(completed / 3) * 100}%` }} />
      </div>
      {[
        {
          title: "Add your first subject",
          description: "Give your learning a little structure",
          done: subjects.length > 0,
          action: () => setModal("subject"),
        },
        {
          title: "Bring your materials",
          description: "Keep your study notes in one place",
          done: materials.length > 0,
          action: () => setModal("material"),
        },
        {
          title: "Build your study plan",
          description: "Turn your goals into a daily routine",
          done: Boolean(state.activeStudyPlan),
          action: createPlan,
        },
      ].map((step, index) => (
        <button
          className={`setup-step ${step.done ? "is-done" : ""}`}
          key={step.title}
          onClick={step.action}
        >
          <span className="step-number">
            {step.done ? <Icon name="check" size={15} /> : `0${index + 1}`}
          </span>
          <span className="step-copy">
            <strong>{step.title}</strong>
            <small>{step.description}</small>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      ))}
      <div className="setup-footer">
        <Icon name="clock" size={13} />
        Just a couple of minutes to get going
      </div>
    </section>
  );
  const planPanel = (
    <section className="panel plan-panel">
      <div className="panel-heading">
        <div>
          <h2>Your adaptive study plan</h2>
          <p className="panel-description">Prioritized using your quizzes, upcoming exams, and optional wellness check-ins.</p>
        </div>
        <button className="text-button" onClick={() => navigate("planner")}>Open planner <Icon name="arrow" size={15}/></button>
      </div>
      {state.activeStudyPlan?.tasks?.length ? (
        <div className="task-list">
          {state.activeStudyPlan.tasks.slice(0, 5).map((task) => (
            <button key={task.id} className={`task ${task.status === 'completed' ? 'task-done' : ''}`}
              disabled={task.taskType === 'break'}
              onClick={() => updateStudyTaskStatus(task.id, task.status === 'completed' ? 'scheduled' : 'completed')}>
              <span className="task-check">{task.status === 'completed' && <Icon name="check" size={14}/>}</span>
              <span><strong>{task.title}</strong><small>{task.startTimeLabel} · {task.durationMinutes} min · {task.status}</small></span>
              <Icon name={task.taskType === 'break' ? 'clock' : 'book'} size={18}/>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState compact icon="calendar" title="Your personalized plan is waiting" description="Build an adaptive schedule using your subjects, topic results, and available study time.">
          <button className="button secondary" onClick={() => navigate('planner')}>Open adaptive planner</button>
        </EmptyState>
      )}
      {state.activeStudyPlan?.crammingMode && <p className="panel-description">Cramming Mode is active. Breaks remain included.</p>}
    </section>
  );

  return (
    <div className={`app ${light ? "light" : ""}`}>
      {mobileNav && (
        <button
          className="nav-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <aside className={`sidebar ${mobileNav ? "is-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("dashboard");
          }}
        >
          <span className="brand-mark">
            <Icon name="book" size={22} />
            <span className="brand-spark">+</span>
          </span>
          <span>
            StudySync<span className="brand-ai">AI</span>
          </span>
        </a>
        <div className="workspace-label">
          <span className="workspace-dot" />
          Your learning workspace
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {navigation.map((item) => (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              aria-current={page === item.id ? "page" : undefined}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {item.id === "quizzes" && <span className="ai-pill">AI</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-icon">
              <Icon name="spark" size={20} />
            </span>
            <h3>Big goals. Small steps.</h3>
            <p>
              Your next chapter starts with
              <br />
              one study session.
            </p>
            <button onClick={() => setModal("help")}>
              Let’s get you started
              <Icon name="arrow" size={14} />
            </button>
          </div>
          <button className="nav-item utility" onClick={() => setModal("help")}>
            <Icon name="help" size={18} />
            <span>Help & getting started</span>
            <Icon name="chevron" size={14} />
          </button>
          <button className="profile" onClick={() => setModal("profile")}>
            <span className="avatar">{name ? name.charAt(0).toUpperCase() : "S"}</span>
            <span>
              <strong>{name || "Your workspace"}</strong>
              <small>Personal account</small>
            </span>
            <Icon name="settings" size={17} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileNav(true)}
              aria-label="Open navigation"
            >
              <Icon name="menu" />
            </button>
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{current.label}</strong>
          </div>
          <div className="topbar-actions">
            <span className="personal-badge">
              <span />
              Personal workspace
            </span>
            <span className="topbar-divider" />
            <div className="theme-switch" role="group" aria-label="Color theme">
              <button
                className={light ? "selected" : ""}
                onClick={() => { if (!light) toggleTheme(); }}
                aria-pressed={light}
                title="Light mode"
              >
                <Icon name="sun" size={15} />
                <span>Light</span>
              </button>
              <button
                className={!light ? "selected" : ""}
                onClick={() => { if (light) toggleTheme(); }}
                aria-pressed={!light}
                title="Dark mode"
              >
                <Icon name="moon" size={15} />
                <span>Dark</span>
              </button>
            </div>
            <div className="notification-wrap">
              <button
                className={`icon-button ${notifications ? "pressed" : ""}`}
                onClick={() => setNotifications(!notifications)}
                aria-label="Notifications"
                aria-expanded={notifications}
              >
                <Icon name="bell" size={19} />
              </button>
              {notifications && (
                <div className="notification-popover">
                  <h3>You’re all caught up</h3>
                  <p>Study reminders and updates will appear here.</p>
                </div>
              )}
            </div>
            <button
              className="avatar top-avatar"
              onClick={() => setModal("profile")}
              aria-label="Your profile"
            >
              {name ? name.charAt(0).toUpperCase() : "S"}
            </button>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "dashboard" ? "YOUR LEARNING, IN SYNC" : "YOUR PERSONAL WORKSPACE"}
              </div>
              <h1>
                {page === "dashboard"
                  ? `A fresh start${name ? `, ${name}` : ""}. A world of possibility.`
                  : current.label}
              </h1>
              <p>
                {page === "dashboard"
                  ? "Welcome to your learning space. Let’s make progress, one day at a time."
                  : {
                      library: "Your subjects, notes, and learning materials. All in one place.",
                      quizzes: "Get to know what you know. Find a little room to grow.",
                      analytics: "See the bigger picture of your learning journey.",
                      planner: "Make time for learning, without forgetting time for yourself.",
                      wellness: "You’re more than your study schedule. Let’s check in.",
                    }[page]}
              </p>
            </div>
            <div className="date-label">
              <Icon name="calendar" size={16} />
              {date.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          </div>
          {notice && (
            <div className="notice" role="status">
              <Icon name="help" size={18} />
              {notice}
              <button onClick={() => setNotice("")} aria-label="Dismiss">
                <Icon name="close" size={16} />
              </button>
            </div>
          )}
          {page === "dashboard" && (
            <>
              <section className="welcome-banner">
                <div className="welcome-content">
                  <span className="welcome-badge">
                    <Icon name="spark" size={13} />A SMARTER WAY TO LEARN
                  </span>
                  <h2>
                    Your next chapter
                    <br />
                    starts here.
                  </h2>
                  <p>
                    Bring your notes. Find your focus. Build your confidence.
                    <br className="desktop-break" /> Your study journey is yours to shape.
                  </p>
                  <div className="banner-actions">
                    <button className="button primary" onClick={() => setModal("material")}>
                      <Icon name="plus" size={17} />
                      Add your first material
                      <Icon name="arrow" size={16} />
                    </button>
                    <button className="banner-link" onClick={() => setModal("help")}>
                      How it works
                      <Icon name="chevron" size={14} />
                    </button>
                  </div>
                </div>
                <StudyArtwork />
                <span className="banner-bottom-label">
                  A little more clarity. A lot more possibility.
                </span>
              </section>
              <div className="stats-grid">
                {[
                  {
                    label: "Active subjects",
                    value: String(subjects.length).padStart(2, "0"),
                    detail: subjects.length
                      ? "Your learning, organized"
                      : "A blank page, ready for you",
                    icon: "book",
                    color: "blue",
                  },
                  {
                    label: "Materials added",
                    value: String(materials.length).padStart(2, "0"),
                    detail: materials.length ? "Ready when you are" : "Your knowledge starts here",
                    icon: "file",
                    color: "violet",
                  },
                  {
                    label: "Quizzes completed",
                    value: String(state.quizAttempts.length).padStart(2, "0"),
                    detail: "Every attempt is a step forward",
                    icon: "target",
                    color: "mint",
                  },
                  {
                    label: "Study time",
                    value: "0",
                    unit: "hrs",
                    detail: "Make your first minutes count",
                    icon: "clock",
                    color: "amber",
                  },
                ].map((stat) => (
                  <div className="stat-card" key={stat.label}>
                    <div className="stat-top">
                      <span>{stat.label}</span>
                      <span className={`small-icon ${stat.color}`}>
                        <Icon name={stat.icon as IconName} size={17} />
                      </span>
                    </div>
                    <div className="stat-value">
                      {stat.value}
                      <span>{stat.unit}</span>
                      <span className="stat-dash">—</span>
                    </div>
                    <p>{stat.detail}</p>
                  </div>
                ))}
              </div>
              <div className="dashboard-grid">
                {planPanel}
                {gettingStarted}
                <section className="panel library-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Your learning library</h2>
                      <p className="panel-description">A home for everything you’re learning.</p>
                    </div>
                    <button className="text-button" onClick={() => navigate("library")}>
                      View library
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                  {subjects.length ? (
                    <div className="subject-preview">
                      {subjects.slice(0, 3).map((subject) => (
                        <button key={subject.name} onClick={() => navigate("library")}>
                          <span className="small-icon blue">
                            <Icon name="book" size={18} />
                          </span>
                          <strong>{subject.name}</strong>
                          <Icon name="chevron" size={16} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="library-empty">
                      <div className="layered-books">
                        <Icon name="book" size={28} />
                      </div>
                      <div>
                        <h3>A space for your next big idea</h3>
                        <p>Add a subject to start building your library.</p>
                      </div>
                      <button className="button secondary" onClick={() => setModal("subject")}>
                        <Icon name="plus" size={15} />
                        Add subject
                      </button>
                    </div>
                  )}
                </section>
                {wellness}
              </div>
            </>
          )}
          {page === "library" && (
            <>
              <div className="section-toolbar">
                <h2>
                  Your subjects <span className="count-badge">{subjects.length}</span>
                </h2>
                <div>
                  <button className="button secondary" onClick={() => setModal("subject")}>
                    <Icon name="plus" size={16} />
                    Add subject
                  </button>
                  <button className="button primary" onClick={() => setModal("material")}>
                    <Icon name="plus" size={16} />
                    Add material
                  </button>
                </div>
              </div>
              {subjects.length ? (
                <div className="subject-grid">
                  {subjects.map((subject, index) => (
                    <section className="panel subject-card" key={`${subject.name}-${index}`}>
                      <span className={`small-icon ${["blue", "violet", "mint"][index % 3]}`}>
                        <Icon name="book" size={22} />
                      </span>
                      <h2>{subject.name}</h2>
                      <p>
                        {materials.filter((item) => item.subject === subject.name).length} materials
                        {subject.exam &&
                          ` · Exam ${new Date(`${subject.exam}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                      </p>
                      <button className="text-button" onClick={() => setModal("material")}>
                        Add study material
                        <Icon name="plus" size={15} />
                      </button>
                    </section>
                  ))}
                </div>
              ) : (
                <section className="panel">
                  <EmptyState
                    icon="book"
                    title="Your library is a blank canvas"
                    description="Start with a subject, then bring your study notes together. A little organization goes a long way."
                  >
                    <button className="button primary" onClick={() => setModal("subject")}>
                      <Icon name="plus" size={16} />
                      Add your first subject
                    </button>
                  </EmptyState>
                </section>
              )}
              <TopicManager />
              <div className="section-toolbar material-heading">
                <h2>
                  Study materials <span className="count-badge">{materials.length}</span>
                </h2>
                <span className="muted">Saved in this browser</span>
              </div>
              {materials.length ? (
                <div className="material-list">
                  {materials.map((material, index) => (
                    <article className="panel material-card" key={index}>
                      <span className="small-icon violet">
                        <Icon name="file" />
                      </span>
                      <div>
                        <h3>{material.title}</h3>
                        <p>{material.subject || "General notes"}</p>
                        <details>
                          <summary>Read notes</summary>
                          <div className="note-content">{material.text}</div>
                        </details>
                      </div>
                      <button
                        className="icon-button"
                        aria-label={`Remove ${material.title}`}
                        onClick={() => removeStoredMaterial(material.id)}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <section className="panel">
                  <EmptyState
                    compact
                    icon="file"
                    title="A new home for your notes"
                    description="Add your first study material to see it here."
                  />
                </section>
              )}
            </>
          )}
          {page === "quizzes" && <div className="studio-embedded"><QuizzesPage /><details className="studio-manual-tools"><summary>Manual test question editor (optional)</summary><QuizWorkspace onOpenLibrary={() => navigate("library")} /></details></div>}
          {page === "analytics" && <div className="studio-embedded"><AnalyticsPage /></div>}
          {page === "planner" && <div className="studio-embedded"><PlannerPage /></div>}
          {page === "wellness" && <div className="studio-embedded"><WellnessPage /></div>}
          <footer className="page-footer">
            <span>
              <span className="footer-logo">
                <Icon name="book" size={14} />
              </span>
              Made for your way of learning.
            </span>
            <span>
              One step at a time.
              <span className="footer-dot" />
              StudySync AI
            </span>
          </footer>
        </main>
      </div>
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <section
            ref={modalRef}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <button
              className="icon-button modal-close"
              onClick={() => setModal(null)}
              aria-label="Close dialog"
            >
              <Icon name="close" />
            </button>
            <span className="modal-icon">
              <Icon
                name={
                  modal === "subject"
                    ? "book"
                    : modal === "material"
                      ? "file"
                      : modal === "profile"
                        ? "settings"
                        : "spark"
                }
                size={25}
              />
            </span>
            <h2 id="modal-title">
              {
                {
                  subject: "A new subject. A new beginning.",
                  material: "Bring your ideas together.",
                  profile: "Make this space yours.",
                  help: "A little guidance to get going.",
                }[modal]
              }
            </h2>
            <p className="modal-intro">
              {modal === "help"
                ? "Your study space starts empty, so you can fill it with what matters to you."
                : "Subjects, notes, quiz results, wellness check-ins and study plans are saved in this browser."}
            </p>
            {modal === "subject" && (
              <form onSubmit={addSubject}>
                <label>
                  Subject name
                  <input
                    name="subject"
                    placeholder="e.g. Introduction to Psychology"
                    required
                    maxLength={70}
                    autoFocus
                  />
                </label>
                <label>
                  Exam date <span>(optional)</span>
                  <input name="exam" type="date" />
                </label>
                <button type="submit" className="button primary full">
                  <Icon name="plus" size={17} />
                  Add subject
                </button>
              </form>
            )}
            {modal === "material" && (
              <form onSubmit={addMaterial}>
                <label>
                  Material title
                  <input
                    name="title"
                    placeholder="e.g. Chapter 1 — The fundamentals"
                    required
                    maxLength={100}
                    autoFocus
                  />
                </label>
                <label>
                  Subject
                  <select name="subject">
                    <option value="">General notes</option>
                    {subjects.map((subject, index) => (
                      <option key={index}>{subject.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Your study notes
                  <textarea
                    name="notes"
                    rows={5}
                    placeholder="Paste your notes or a passage you want to study…"
                    required
                  />
                </label>
                <button type="submit" className="button primary full">
                  <Icon name="plus" size={17} />
                  Add material
                </button>
              </form>
            )}
            {modal === "profile" && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setName(String(new FormData(event.currentTarget).get("name")).trim());
                  setModal(null);
                }}
              >
                <label>
                  What should we call you?
                  <input
                    name="name"
                    placeholder="Your first name"
                    defaultValue={name}
                    maxLength={30}
                    autoFocus
                  />
                </label>
                <button className="button primary full" type="submit">
                  Save changes
                  <Icon name="check" size={16} />
                </button>
                <p className="form-footnote">No account or sign-in is connected in this preview.</p>
              </form>
            )}
            {modal === "help" && (
              <>
                <div className="help-steps">
                  <div>
                    <span>01</span>
                    <p>
                      <strong>Start with a subject</strong>Organize what you’re learning, your way.
                    </p>
                  </div>
                  <div>
                    <span>02</span>
                    <p>
                      <strong>Bring your notes</strong>Add your study material to the library.
                    </p>
                  </div>
                  <div>
                    <span>03</span>
                    <p>
                      <strong>Make a little time</strong>Build a simple plan and check off your
                      sessions.
                    </p>
                  </div>
                </div>
                <p className="help-disclaimer">
                  This frontend preview has no connected AI, file storage, or saved accounts. Notes,
                  plans, and check-ins reset on refresh.
                </p>
                <button className="button primary full" onClick={() => setModal("subject")}>
                  Let’s get started
                  <Icon name="arrow" size={16} />
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
