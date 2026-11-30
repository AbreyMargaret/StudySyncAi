import {
  ConfidenceAssessment,
  LearningMaterial,
  QuizAttempt,
  QuizQuestion,
  Student,
  StudyPlan,
  Subject,
  TeachBackSubmission,
  Topic,
  WellnessCheckIn,
} from '../types/studysync';
import {
  DEMO_STUDENT,
  SAMPLE_CONFIDENCE_ASSESSMENTS,
  SAMPLE_MATERIALS,
  SAMPLE_QUIZ_ATTEMPTS,
  SAMPLE_SUBJECTS,
  SAMPLE_TOPICS,
  SAMPLE_WELLNESS_CHECKIN,
  SAMPLE_QUESTIONS,
} from '../data/sampleData';

const STORAGE_KEY = 'studysync_ai_workspace_v1';

export interface PersistedWorkspaceState {
  version: number;
  student: Student;
  subjects: Subject[];
  topics: Topic[];
  materials: LearningMaterial[];
  generatedQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  confidenceAssessments: ConfidenceAssessment[];
  wellnessHistory: WellnessCheckIn[];
  activeStudyPlan: StudyPlan | null;
  teachBackHistory: TeachBackSubmission[];
  theme: 'dark' | 'light';
}

export function createDemoWorkspaceState(
  theme: 'dark' | 'light' = 'dark'
): PersistedWorkspaceState {
  return {
    version: 1,
    student: DEMO_STUDENT,
    subjects: SAMPLE_SUBJECTS,
    topics: SAMPLE_TOPICS,
    materials: SAMPLE_MATERIALS,
    generatedQuestions: [],
    quizAttempts: SAMPLE_QUIZ_ATTEMPTS,
    confidenceAssessments: SAMPLE_CONFIDENCE_ASSESSMENTS,
    wellnessHistory: [SAMPLE_WELLNESS_CHECKIN],
    activeStudyPlan: null,
    teachBackHistory: [],
    theme,
  };
}


export function createEmptyWorkspaceState(
  theme: 'dark' | 'light' = 'dark'
): PersistedWorkspaceState {
  const base = createDemoWorkspaceState(theme);

  return {
    ...base,
    student: {
      ...base.student,
      displayName: 'Student',
      isDemoUser: false,
    },
    subjects: [],
    topics: [],
    materials: [],
    generatedQuestions: [],
    quizAttempts: [],
    confidenceAssessments: [],
    wellnessHistory: [],
    activeStudyPlan: null,
    teachBackHistory: [],
  };
}


/**
 * Loads workspace state from localStorage with defensive validation
 * so corrupted or partial browser data gracefully recovers to demo defaults.
 */
export function loadWorkspaceState(): PersistedWorkspaceState {
  const fallback = createEmptyWorkspaceState('dark');
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return fallback;
    }

    return {
      version: 1,
      student:
        parsed.student && typeof parsed.student.displayName === 'string'
          ? parsed.student
          : fallback.student,
      subjects: Array.isArray(parsed.subjects)
        ? parsed.subjects
        : fallback.subjects,
      topics: Array.isArray(parsed.topics) ? parsed.topics : fallback.topics,
      materials: Array.isArray(parsed.materials)
        ? parsed.materials
        : fallback.materials,
      generatedQuestions: Array.isArray(parsed.generatedQuestions)
        ? parsed.generatedQuestions
        : [],
      quizAttempts: Array.isArray(parsed.quizAttempts)
        ? parsed.quizAttempts
        : fallback.quizAttempts,
      confidenceAssessments: Array.isArray(parsed.confidenceAssessments)
        ? parsed.confidenceAssessments
        : fallback.confidenceAssessments,
      wellnessHistory: Array.isArray(parsed.wellnessHistory)
        ? parsed.wellnessHistory
        : fallback.wellnessHistory,
      activeStudyPlan:
        parsed.activeStudyPlan && Array.isArray(parsed.activeStudyPlan.tasks)
          ? parsed.activeStudyPlan
          : null,
      teachBackHistory: Array.isArray(parsed.teachBackHistory)
        ? parsed.teachBackHistory
        : [],
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return fallback;
  }
}

export function saveWorkspaceState(state: PersistedWorkspaceState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetWorkspaceToDemo(
  theme: 'dark' | 'light' = 'dark'
): PersistedWorkspaceState {
  const fresh = createDemoWorkspaceState(theme);
  saveWorkspaceState(fresh);
  return fresh;
}



const WORKSPACE_TOKEN_KEY = 'studysync_workspace_token';

function getWorkspaceToken(): string {
  const existing = localStorage.getItem(WORKSPACE_TOKEN_KEY);

  if (existing && /^[a-f0-9]{64}$/.test(existing)) {
    return existing;
  }

  const bytes = crypto.getRandomValues(new Uint8Array(32));

  const token = Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');

  localStorage.setItem(WORKSPACE_TOKEN_KEY, token);

  return token;
}





let syncQueue: Promise<void> = Promise.resolve();

export function syncQuizDataToD1(
  state: PersistedWorkspaceState
): Promise<void> {
  const task = async () => {
    const validTopics = new Set(
      state.topics.map(topic => topic.id)
    );

    const questions = Array.from(
      new Map(
        [
          ...SAMPLE_QUESTIONS,
          ...state.generatedQuestions,
        ]
          .filter(q => validTopics.has(q.topicId))
          .map(q => [q.id, q])
      ).values()
    ).map(({ sourceQuote, ...question }) => question);

    const questionIds = new Set(
      questions.map(question => question.id)
    );

    const attempts = state.quizAttempts.filter(
      attempt =>
        validTopics.has(attempt.topicId) &&
        attempt.answers.every(
          answer => questionIds.has(answer.questionId)
        )
    );

    const response = await fetch('/api/workspace/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-Token': getWorkspaceToken(),
      },
      body: JSON.stringify({
        questions,
        attempts,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `D1 synchronization failed: ${response.status}`
      );
    }

    console.info(
      'StudySync D1 sync:',
      await response.json()
    );
  };

  const next = syncQueue.catch(() => { }).then(task);
  syncQueue = next;

  return next;
}

