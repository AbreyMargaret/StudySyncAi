import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useStudySync } from '../hooks/useStudySync';
import { generateQuizFromMaterial } from '../services/aiService';
import type { ConfidenceAssessment, QuizAttempt, QuizQuestion, Topic } from '../types/studysync';

/** These panels use Hania's .panel and .button classes plus a small matching CSS layer. */
export function TopicManager({ onViewTopic }: { onViewTopic?: (topicId: string) => void } = {}) {
  const {
    state,
    addTopic,
    updateTopic,
    removeTopic,
    addMaterial,
    questionsBank,
    navigateToQuizForTopic,
    selectedSubjectId,
    setSelectedSubjectId,
  } = useStudySync();
  const activeSubjects = state.subjects.filter(s => !s.archivedAt);
  const subjectId = activeSubjects.some(s => s.id === selectedSubjectId)
    ? selectedSubjectId
    : activeSubjects[0]?.id ?? '';
  const [showForm, setShowForm] = useState(false);

  const [editingTopicId, setEditingTopicId] =
    useState<string | null>(null);

  const [deletingTopicId, setDeletingTopicId] =
    useState<string | null>(null);
  const [noteTopicId, setNoteTopicId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const topics = state.topics.filter(t => t.subjectId === subjectId);

  function createTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectId) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') ?? '').trim();
    if (!title) return;
    if (topics.some(t => t.title.toLowerCase() === title.toLowerCase())) {
      setNotice('That topic already exists under this subject.');
      return;
    }
    const concepts = String(data.get('concepts') ?? '').split(',')
      .map(value => value.trim()).filter(Boolean);
    addTopic({
      subjectId,
      title,
      summary: String(data.get('summary') ?? '').trim(),
      keyConcepts: concepts.length ? concepts : [title],
      difficulty: String(data.get('difficulty')) as Topic['difficulty'],
      estimatedStudyMinutes: Number(data.get('minutes')) || 30,
    });
    setShowForm(false);
    setNotice(`Added topic: ${title}. You can now attach notes or files to it.`);
  }

  function editTopic(
    event: FormEvent<HTMLFormElement>,
    topic: Topic
  ) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') ?? '').trim();

    if (!title) return;

    if (topics.some(t =>
      t.id !== topic.id &&
      t.title.toLowerCase() === title.toLowerCase()
    )) {
      setNotice('Another topic already has this title.');
      return;
    }

    const concepts = String(data.get('concepts') ?? '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean);

    updateTopic({
      ...topic,
      title,
      summary: String(data.get('summary') ?? '').trim(),
      keyConcepts: [...new Set(concepts)],
      difficulty: String(
        data.get('difficulty')
      ) as Topic['difficulty'],
      estimatedStudyMinutes: Math.max(
        15,
        Math.min(240, Number(data.get('minutes')) || 30)
      ),
    });

    setEditingTopicId(null);
    setNotice(`Updated topic: ${title}`);
  }

  function addNoteForTopic(event: FormEvent<HTMLFormElement>, topic: Topic) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') ?? '').trim();
    const body = String(data.get('body') ?? '').trim();
    if (!title || !body) {
      setNotice('Enter a title and note text.');
      return;
    }
    addMaterial({
      id: `mat-topic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      subjectId: topic.subjectId,
      topicId: topic.id,
      fileName: title,
      format: 'txt',
      fileSizeBytes: new Blob([body]).size,
      uploadedAt: new Date().toISOString(),
      processingStatus: 'parsed_client',
      processingNote: 'Pasted notes linked to a specific topic.',
      extractedText: body,
      extractedTopics: [topic.title],
      isSampleData: false,
    });
    setNoteTopicId(null);
    setNotice(`Saved “${title}” under ${topic.title}.`);
    onViewTopic?.(topic.id);
  }

  return (
    <section className="panel ssi-panel" aria-label="Learning topics">
      <div className="ssi-section-head">
        <div>
          <h2>Topics & knowledge areas <span className="count-badge">{topics.length}</span></h2>
          <p className="panel-description">Organize your subject into topics, notes and quiz practice.</p>
        </div>
        {subjectId && <button className="button primary" type="button" onClick={() => setShowForm(v => !v)}>
          {showForm ? 'Cancel' : '+ Add topic'}
        </button>}
      </div>
      {activeSubjects.length > 0 ? <>
        <label className="ssi-label">Subject
          <select className="ssi-input" value={subjectId} onChange={e => {setSelectedSubjectId(e.target.value);setNotice('');setNoteTopicId(null);}}>
            {activeSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {showForm && <form className="ssi-form" onSubmit={createTopic}>
          <label className="ssi-label">Topic title <input className="ssi-input" name="title" placeholder="e.g. Cognitive Psychology" required maxLength={100}/></label>
          <label className="ssi-label">Summary <textarea className="ssi-input" name="summary" rows={2} placeholder="What will this topic cover?"/></label>
          <label className="ssi-label">Key concepts / tags (comma-separated) <input className="ssi-input" name="concepts" placeholder="memory, attention, perception"/></label>
          <div className="ssi-fields">
            <label className="ssi-label">Difficulty <select className="ssi-input" name="difficulty" defaultValue="introductory"><option value="introductory">Introductory</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
            <label className="ssi-label">Study minutes <input className="ssi-input" type="number" min={15} max={240} defaultValue={30} name="minutes"/></label>
          </div>
          <button className="button primary" type="submit">Save topic</button>
        </form>}
        {topics.length ? <div className="ssi-topic-list lib6-topic-list">
          {topics.map(topic => {
            const materialCount = state.materials.filter(m => m.topicId === topic.id).length;
            const questionCount = questionsBank.filter(q => q.topicId === topic.id && q.subjectId === topic.subjectId).length;
            return <article className="ssi-topic lib6-topic-card" key={topic.id}>
              <div className="lib6-topic-title"><strong>{topic.title}</strong><span>{topic.difficulty} · {topic.estimatedStudyMinutes} min</span></div>
              {topic.summary && <p>{topic.summary}</p>}
              <div className="lib6-tag-list" aria-label="Key concepts">
                {topic.keyConcepts.map((tag, i) => <span key={`${tag}-${i}`} className="lib6-tag">{tag}</span>)}
              </div>
              <p className="lib6-topic-meta">{materialCount} notes/files · {questionCount} quiz questions</p>
              <div className="lib6-topic-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    setEditingTopicId(topic.id);
                    setDeletingTopicId(null);
                    setNoteTopicId(null);
                  }}
                >
                  Edit topic
                </button>

                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    setDeletingTopicId(topic.id);
                    setEditingTopicId(null);
                    setNoteTopicId(null);
                  }}
                >
                  Delete topic
                </button>

                <button className="button secondary" type="button" onClick={() => {setNoteTopicId(noteTopicId === topic.id ? null : topic.id);setNotice('');}}>
                  {noteTopicId === topic.id ? 'Cancel note' : '+ Add note to topic'}
                </button>
                {onViewTopic && <button className="button secondary" type="button" onClick={() => onViewTopic(topic.id)}>View topic materials</button>}
                <button className="button secondary" type="button" onClick={() => navigateToQuizForTopic(topic.subjectId, topic.id)}>
                  {questionCount ? 'Practice quiz' : 'Generate / practice quiz'}
                </button>
              </div>



              {editingTopicId === topic.id && (
                <form
                  className="ssi-form"
                  onSubmit={e => editTopic(e, topic)}
                >
                  <label className="ssi-label">
                    Topic title
                    <input
                      className="ssi-input"
                      name="title"
                      defaultValue={topic.title}
                      required
                      maxLength={100}
                    />
                  </label>

                  <label className="ssi-label">
                    Summary
                    <textarea
                      className="ssi-input"
                      name="summary"
                      defaultValue={topic.summary}
                      rows={3}
                    />
                  </label>

                  <label className="ssi-label">
                    Key concepts / tags (comma-separated)
                    <input
                      className="ssi-input"
                      name="concepts"
                      defaultValue={topic.keyConcepts.join(', ')}
                    />
                  </label>

                  <label className="ssi-label">
                    Difficulty
                    <select
                      className="ssi-input"
                      name="difficulty"
                      defaultValue={topic.difficulty}
                    >
                      <option value="introductory">Introductory</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </label>

                  <label className="ssi-label">
                    Study minutes
                    <input
                      className="ssi-input"
                      type="number"
                      name="minutes"
                      min={15}
                      max={240}
                      defaultValue={topic.estimatedStudyMinutes}
                    />
                  </label>

                  <div className="lib6-topic-actions">
                    <button className="button primary" type="submit">
                      Save changes
                    </button>

                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => setEditingTopicId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}




              {deletingTopicId === topic.id && (
                <div className="lib4-delete-confirm" role="alertdialog" aria-label="Confirm topic deletion">
                  <h3>Delete {topic.title}?</h3>

                  <p>
                    This will remove its generated questions,
                    quiz history and related study records.
                    Learning materials will remain under the subject.
                    This action cannot be undone.
                  </p>

                  <div className="lib6-topic-actions">
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => setDeletingTopicId(null)}
                    >
                      Cancel
                    </button>

                    <button
                      className="button primary"
                      type="button"
                      onClick={() => {
                        removeTopic(topic.id);
                        setDeletingTopicId(null);
                        setNotice(`Deleted topic: ${topic.title}`);
                      }}
                    >
                      Confirm deletion
                    </button>
                  </div>
                </div>
              )}







              {noteTopicId === topic.id && <form className="lib6-note-form" onSubmit={e => addNoteForTopic(e, topic)}>
                <p>New note for <strong>{topic.title}</strong>. It will appear under this topic in Notes & Files.</p>
                <label className="ssi-label">Note title <input className="ssi-input" name="title" maxLength={100} required placeholder="e.g. Chapter 1 — Memory"/></label>
                <label className="ssi-label">Your study notes <textarea className="ssi-input" name="body" rows={5} maxLength={12000} required placeholder="Write or paste content for this topic…"/></label>
                <button className="button primary" type="submit">Save note under {topic.title}</button>
              </form>}
            </article>;
          })}
        </div> : <p className="ssi-hint">No topics yet. Add one, attach notes to it, and generate quiz questions for that topic.</p>}
      </> : <p className="ssi-hint">Add a subject first, then create its topics here.</p>}
      {notice && <p className="ssi-message" role="status">{notice}</p>}
    </section>
  );
}

export function QuizWorkspace({ onOpenLibrary }: { onOpenLibrary: () => void }) {
  const {
    state, questionsBank, addGeneratedQuestions, submitQuizAttempt,
    selectedSubjectId, setSelectedSubjectId, selectedTopicId, setSelectedTopicId,
  } = useStudySync();
  const subject = state.subjects.find((s) => s.id === selectedSubjectId) ?? state.subjects[0];
  const topics = state.topics.filter((t) => t.subjectId === subject?.id);
  const topic = topics.find((t) => t.id === selectedTopicId) ?? topics[0];
  const materials = state.materials.filter((m) => m.subjectId === subject?.id && !!m.extractedText);
  const [materialId, setMaterialId] = useState('');
  const [stage, setStage] = useState<'setup' | 'active' | 'result'>('setup');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [confidence, setConfidence] = useState(70);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [result, setResult] = useState<{attempt: QuizAttempt; confidenceAssessment: ConfidenceAssessment} | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [showManual, setShowManual] = useState(false);
  const topicQuestions = useMemo(() => questionsBank.filter((q) => q.topicId === topic?.id && q.subjectId === subject?.id), [questionsBank, topic?.id, subject?.id]);

  useEffect(() => {
    setStage('setup'); setNotice(''); setAnswers({}); setResult(null);
  }, [subject?.id, topic?.id]);

  async function generate() {
    if (!subject || !topic) return;
    setBusy(true); setNotice('');
    try {
      const material = materials.find((m) => m.id === materialId) ?? materials[0];
      const response = await generateQuizFromMaterial({ subject, topic, material, questionCount: 4 });
      if (response.result.questions.length && response.result.mode === 'live_gemini') {
        addGeneratedQuestions(response.result.questions);
        setNotice(response.result.statusMessage);
      } else {
        setNotice(response.apiError ?? response.result.statusMessage);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setBusy(false);
    }
  }

  function createManualQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject || !topic) return;
    const data = new FormData(event.currentTarget);
    const entries = [1, 2, 3, 4].map((n) => ({
      originalIndex: n - 1,
      value: String(data.get(`option${n}`) ?? '').trim(),
    }));

    if (!entries[0].value || !entries[1].value) {
      setNotice("Please fill in at least answer options 1 and 2.");
      return;
    }

    const filledEntries = entries.filter((entry) => entry.value.length > 0);

    const correctOriginalIndex = Number(data.get("correct"));
    const correctIndex = filledEntries.findIndex(
      (entry) => entry.originalIndex === correctOriginalIndex
    );

    if (correctIndex === -1) {
      setNotice("Please select a correct answer that has been filled in.");
      return;
    }

    const options = filledEntries.map((entry) => entry.value);

    const question: QuizQuestion = {
      id: `q-manual-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      subjectId: subject.id,
      topicId: topic.id,
      prompt: String(data.get('prompt') ?? '').trim(),
      options,
      correctIndex,
      explanation: String(data.get('explanation') ?? '').trim(),
      difficulty: 'medium',
    };
    if (!question.prompt || !question.explanation) return;
    addGeneratedQuestions([question]);
    setShowManual(false);
    setNotice('Saved a manually authored question (not AI-generated).');
  }

  function start() {
    if (!subject || !topic || !topicQuestions.length) return;
    const prioritized = [...topicQuestions].sort((a,b) => Number(b.origin === 'gemini_generated') - Number(a.origin === 'gemini_generated'));
    setQuestions(prioritized.slice(0,5));
    setAnswers({});
    setStartedAt(Date.now());
    setResult(null);
    setNotice('');
    setStage('active');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject || !topic || questions.some((q) => answers[q.id] === undefined)) {
      setNotice('Please answer every question before submitting.'); return;
    }
    const evaluated = submitQuizAttempt({
      subjectId: subject.id,
      topicId: topic.id,
      questions,
      selectedIndices: answers,
      reportedConfidence: confidence,
      durationSeconds: Math.max(1, Math.round((Date.now() - startedAt)/1000)),
    });
    setResult(evaluated); setStage('result'); setNotice('');
  }

  if (!subject || !topic) return <section className="panel ssi-panel">
    <h2>AI Quizzes & Confidence Gap</h2>
    <p className="ssi-hint">Create a subject and at least one topic in your Learning Library before taking a quiz.</p>
    <button className="button primary" type="button" onClick={onOpenLibrary}>Open Learning Library</button>
  </section>;

  return <div className="ssi-stack">
    <section className="panel ssi-panel">
      <h2>AI Quizzes & Confidence Gap</h2>
      <p className="panel-description">Questions are grouped by topic. Quiz scoring and confidence analysis use StudySync AI's existing TypeScript engine.</p>
      <div className="ssi-fields">
        <label className="ssi-label">Subject
          <select className="ssi-input" value={subject.id} onChange={(e) => setSelectedSubjectId(e.target.value)}>
            {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="ssi-label">Topic
          <select className="ssi-input" value={topic.id} onChange={(e) => setSelectedTopicId(e.target.value)}>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </label>
      </div>
      {stage === 'setup' && <>
        <div className="ssi-fields">
          <label className="ssi-label">Source material (optional, but recommended)
            <select className="ssi-input" value={materials.some((m) => m.id === materialId) ? materialId : materials[0]?.id ?? ''} onChange={(e) => setMaterialId(e.target.value)}>
              {materials.length ? materials.map((m) => <option key={m.id} value={m.id}>{m.fileName}</option>) : <option value="">No saved notes yet</option>}
            </select>
          </label>
          <div className="ssi-counter">{topicQuestions.length} question{topicQuestions.length === 1 ? '' : 's'} available for this topic</div>
        </div>
        <div className="ssi-actions">
          <button className="button primary" type="button" onClick={generate} disabled={busy}>{busy ? 'Generating…' : 'Generate with Gemini'}</button>
          <button className="button secondary" type="button" onClick={start} disabled={!topicQuestions.length}>Start quiz</button>
          <button className="button secondary" type="button" onClick={() => setShowManual((v) => !v)}>{showManual ? 'Close manual editor' : 'Add test question manually'}</button>
        </div>
        {showManual && <form className="ssi-form" onSubmit={createManualQuestion}>
          <p className="ssi-hint">This creates a student-authored test question, not an AI-generated question.</p>
          <label className="ssi-label">Question <textarea className="ssi-input" name="prompt" rows={2} required/></label>
          {[1, 2, 3, 4].map((n) => (
            <label key={n} className="ssi-label">
              Answer option {n}{n > 2 ? " (optional)" : ""}
              <input
                className="ssi-input"
                name={`option${n}`}
                required={n <= 2}
              />
            </label>
          ))}
          <label className="ssi-label">Correct option <select className="ssi-input" name="correct" defaultValue="0">{[0,1,2,3].map((i) => <option key={i} value={i}>Option {i+1}</option>)}</select></label>
          <label className="ssi-label">Explanation <textarea className="ssi-input" name="explanation" required rows={2}/></label>
          <button className="button primary" type="submit">Save manual question</button>
        </form>}
      </>}
      {stage === 'active' && <form className="ssi-form" onSubmit={submit}>
        {questions.map((question, idx) => <fieldset className="ssi-question" key={question.id}>
          <legend><strong>{idx + 1}. {question.prompt}</strong></legend>
          {question.options.map((option, optIdx) => <label className="ssi-choice" key={optIdx}>
            <input type="radio" name={question.id} checked={answers[question.id] === optIdx} onChange={() => setAnswers((prev) => ({...prev,[question.id]:optIdx}))}/>{option}
          </label>)}
        </fieldset>)}
        <label className="ssi-label">How confident were you in your answers? <strong>{confidence}%</strong>
          <input type="range" min={0} max={100} step={5} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))}/>
        </label>
        <div className="ssi-actions"><button className="button primary" type="submit">Submit quiz</button><button className="button secondary" type="button" onClick={() => setStage('setup')}>Cancel quiz</button></div>
      </form>}
      {stage === 'result' && result && <div className="ssi-result">
        <strong className="ssi-score">{result.attempt.score}/{result.attempt.totalQuestions} correct · {result.attempt.accuracyPercent}% accuracy</strong>
        <p><strong>Confidence gap:</strong> {result.confidenceAssessment.confidenceGap > 0 ? '+' : ''}{result.confidenceAssessment.confidenceGap} percentage points</p>
        <p>{result.confidenceAssessment.interpretation}</p>
        <details><summary>Review answers and explanations</summary>
          {questions.map((q) => <div key={q.id} className="ssi-explanation"><strong>{q.prompt}</strong><p>Correct answer: {q.options[q.correctIndex]}</p><p>{q.explanation}</p></div>)}
        </details>
        <button className="button primary" type="button" onClick={() => setStage('setup')}>Take another quiz</button>
      </div>}
      {notice && <p className="ssi-message" role="status">{notice}</p>}
      <p className="ssi-hint">Gemini generation requires the server-side API and your own configured key. Without it, saved/manual questions still use real quiz scoring—no fake AI output.</p>
    </section>
  </div>;
}

export function AnalyticsWorkspace({ onOpenQuiz }: { onOpenQuiz: () => void }) {
  const { state, topicPerformances } = useStudySync();
  const attempts = state.quizAttempts;
  const average = attempts.length ? Math.round(attempts.reduce((total, a) => total + a.accuracyPercent, 0)/attempts.length) : null;
  const reviewed = topicPerformances.filter((p) => p.attemptsCount > 0);
  const needsReview = reviewed.filter((p) => p.needsReview).length;
  return <div className="ssi-stack">
    <section className="panel ssi-panel">
      <h2>Your learning performance</h2>
      <p className="panel-description">Actual saved quiz results—not placeholder statistics.</p>
      <div className="ssi-metrics">
        <div><span>Quizzes completed</span><strong>{attempts.length}</strong></div>
        <div><span>Average accuracy</span><strong>{average === null ? '—' : `${average}%`}</strong></div>
        <div><span>Topics assessed</span><strong>{reviewed.length}</strong></div>
        <div><span>Topics needing review</span><strong>{needsReview}</strong></div>
      </div>
      {reviewed.length === 0 ? <><p className="ssi-hint">Complete your first quiz to see performance insights.</p><button className="button primary" type="button" onClick={onOpenQuiz}>Open quizzes</button></> : <div className="ssi-topic-list">
        {reviewed.map((p) => <div className="ssi-topic" key={p.topicId}>
          <strong>{p.topicTitle}</strong> <span>{p.subjectName} · {p.attemptsCount} attempt{p.attemptsCount === 1 ? '' : 's'}</span>
          <div className="ssi-meter"><div style={{width:`${p.latestAccuracy ?? 0}%`}}/></div>
          <p>Latest accuracy: {p.latestAccuracy}% · Confidence gap: {p.latestConfidenceGap === null ? '—' : `${p.latestConfidenceGap > 0 ? '+' : ''}${p.latestConfidenceGap} pts`}</p>
          <p>{p.reviewReason}</p>
        </div>)}
      </div>}
    </section>
  </div>;
}
