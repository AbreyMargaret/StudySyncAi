import { useMemo } from 'react';
import { useStudySync } from '../hooks/useStudySync';
import './RecentActivityPanel.css';

type RecentEvent = { id: string; at: string; title: string; detail: string; kind: 'material' | 'quiz' | 'wellness' };

export function RecentActivityPanel({ onOpenLibrary }: { onOpenLibrary: () => void }) {
  const { state } = useStudySync();
  const entries = useMemo<RecentEvent[]>(() => [
    ...state.materials.map(m => ({
      id: `material-${m.id}`, at: m.uploadedAt, title: `Added ${m.fileName}`,
      detail: state.subjects.find(s => s.id === m.subjectId)?.name ?? 'Learning material',
      kind: 'material' as const,
    })),
    ...state.quizAttempts.map(q => ({
      id: `quiz-${q.id}`, at: q.completedAt, title: `Completed a quiz · ${q.accuracyPercent}% accuracy`,
      detail: state.topics.find(t => t.id === q.topicId)?.title ?? 'Quiz attempt',
      kind: 'quiz' as const,
    })),
    ...state.wellnessHistory.filter(w => !w.isOptionalSkipped).map(w => ({
      id: `wellness-${w.id}`, at: w.recordedAt, title: 'Saved a wellness check-in',
      detail: `${w.energyLevel} energy`, kind: 'wellness' as const,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5),
  [state.materials, state.subjects, state.quizAttempts, state.topics, state.wellnessHistory]);

  return <section className="panel lib5-recent-panel" aria-label="Recent activity">
    <div className="panel-heading lib5-recent-heading">
      <div><h2>Recent activity</h2><p className="panel-description">Your most recent materials, quizzes and study check-ins.</p></div>
      <button type="button" className="text-button" onClick={onOpenLibrary}>Open library →</button>
    </div>
    {entries.length ? <ol className="lib5-activity-items">
      {entries.map(entry => <li key={entry.id}>
        <span className="lib5-activity-marker" aria-hidden="true">{entry.kind === 'quiz' ? '✓' : entry.kind === 'wellness' ? '♡' : '▤'}</span>
        <div><strong>{entry.title}</strong><p>{entry.detail}</p></div>
        <time dateTime={entry.at}>{new Date(entry.at).toLocaleString('en-PH', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' })}</time>
      </li>)}
    </ol> : <p className="lib5-activity-empty">Activity will appear here as you add files, take quizzes and save check-ins.</p>}
  </section>;
}
