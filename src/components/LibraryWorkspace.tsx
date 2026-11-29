import { useMemo, useRef, useState, type FormEvent } from 'react';
import { TopicManager } from './StudySyncIntegration';
import { useStudySync } from '../hooks/useStudySync';
import { formatFileSize, getSessionFile, processUploadedLearningFile } from '../utils/fileProcessor';
import { requestBackendMaterialExtraction } from '../services/aiService';
import type { LearningMaterial, Subject } from '../types/studysync';
import './LibraryWorkspace.css';

type MaterialSort = 'recent' | 'oldest' | 'name' | 'type';
const FILE_TYPES = '.txt,.md,.pdf,.docx,.pptx,.mp3,.mp4';

function dateLabel(date?: string) {
  if (!date) return 'No exam date';
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? 'No exam date' : parsed.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}
function materialStatus(material: LearningMaterial) {
  if (material.extractedText) return 'Text ready for quizzes';
  if (material.format === 'pdf' && getSessionFile(material.id)) return 'PDF ready for Gemini extraction';
  if (material.format === 'pdf') return 'PDF metadata only — re-upload to extract';
  return 'Metadata only — original file not stored';
}

export function LibraryWorkspace({ onAddSubject, onAddNotes }: { onAddSubject: () => void; onAddNotes: () => void }) {
  const { state, updateSubject, removeSubject, addMaterial, updateMaterial, removeMaterial, setSelectedSubjectId, storageQuotaWarning } = useStudySync();
  const active = state.subjects.filter((subject) => !subject.archivedAt);
  const archived = state.subjects.filter((subject) => !!subject.archivedAt);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteMaterialId, setDeleteMaterialId] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState('all');
  // Folder navigation keeps the library manageable even with many courses.
  const [view, setView] = useState<'subjects' | 'subject' | 'all'>('subjects');
  const [folderId, setFolderId] = useState('');
  const [subjectQuery, setSubjectQuery] = useState('');
  const [subjectPage, setSubjectPage] = useState(1);
  const [materialPage, setMaterialPage] = useState(1);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [uploadTopicId, setUploadTopicId] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<MaterialSort>('recent');
  const [formatFilter, setFormatFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = state.subjects.find((subject) => subject.id === editingId);
  const deleting = state.subjects.find((subject) => subject.id === deleteId);
  const availableUploadSubject = active.find((s) => s.id === uploadSubjectId) ?? active[0];
  const uploadTopics = state.topics.filter((t) => t.subjectId === availableUploadSubject?.id);
  const filterTopics = state.topics.filter((t) => {
    if (view === 'subject') return t.subjectId === folderId;
    if (selectedSubject !== 'all') return t.subjectId === selectedSubject;
    return active.some(s => s.id === t.subjectId);
  });
  const folderSubject = active.find(s => s.id === folderId);
  const subjectMatches = active.filter(s => `${s.name} ${s.code}`.toLowerCase().includes(subjectQuery.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  const SUBJECT_PAGE_SIZE = 8;
  const subjectPageCount = Math.max(1, Math.ceil(subjectMatches.length / SUBJECT_PAGE_SIZE));
  const visibleSubjects = subjectMatches.slice((Math.min(subjectPage, subjectPageCount) - 1) * SUBJECT_PAGE_SIZE, Math.min(subjectPage, subjectPageCount) * SUBJECT_PAGE_SIZE);

  function openSubject(id: string) {
    setFolderId(id);
    setSelectedSubject(id);
    setSelectedSubjectId(id);
    setUploadSubjectId(id);
    setUploadTopicId('');
    setMaterialPage(1);
    setQuery('');
    setFormatFilter('all');
    setTopicFilter('all');
    setPreviewId(null);
    setView('subject');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function browseAllMaterials() {
    setSelectedSubject('all');
    setMaterialPage(1);
    setQuery('');
    setTopicFilter('all');
    setPreviewId(null);
    setView('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function backToSubjects() {
    setView('subjects');
    setPreviewId(null);
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function viewTopicMaterials(topicId: string) {
    setTopicFilter(topicId);
    setUploadTopicId(topicId);
    setMaterialPage(1);
    setPreviewId(null);
    setQuery('');
    document.getElementById('lib4-materials')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const MATERIAL_PAGE_SIZE = 8;

  const matchingMaterials = useMemo(() => {
    const match = state.materials.filter((m) => {
      if (view === 'subject' && m.subjectId !== folderId) return false;
      if (view === 'all' && selectedSubject !== 'all' && m.subjectId !== selectedSubject) return false;
      if (view === 'all' && selectedSubject === 'all' && state.subjects.some(s => s.id === m.subjectId && s.archivedAt)) return false;
      if (formatFilter !== 'all' && m.format !== formatFilter) return false;
      if (topicFilter === 'unassigned' && m.topicId) return false;
      if (topicFilter !== 'all' && topicFilter !== 'unassigned' && m.topicId !== topicFilter) return false;
      const subjectName = state.subjects.find((s) => s.id === m.subjectId)?.name ?? 'General notes';
      const term = query.trim().toLowerCase();
      return !term || `${m.fileName} ${subjectName} ${(m.extractedText ?? '').slice(0, 400)}`.toLowerCase().includes(term);
    });
    return match.sort((a, b) => sort === 'name'
      ? a.fileName.localeCompare(b.fileName)
      : sort === 'type'
      ? a.format.localeCompare(b.format) || a.fileName.localeCompare(b.fileName)
      : sort === 'oldest'
      ? a.uploadedAt.localeCompare(b.uploadedAt)
      : b.uploadedAt.localeCompare(a.uploadedAt));
  }, [state.materials, state.subjects, view, folderId, selectedSubject, formatFilter, topicFilter, query, sort]);

  const materialPageCount = Math.max(1, Math.ceil(matchingMaterials.length / MATERIAL_PAGE_SIZE));
  const currentMaterialPage = Math.min(materialPage, materialPageCount);
  const visibleMaterials = matchingMaterials.slice((currentMaterialPage - 1) * MATERIAL_PAGE_SIZE, currentMaterialPage * MATERIAL_PAGE_SIZE);
  const previewMaterial = state.materials.find(m => m.id === previewId);

  function updateExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    const newName = String(data.get('name') ?? '').trim();
    const examDate = String(data.get('exam') ?? '');
    if (!newName) return;
    if (state.subjects.some((s) => s.id !== editing.id && s.name.toLowerCase() === newName.toLowerCase())) {
      setNotice('Another subject already has this name.'); return;
    }
    updateSubject({ ...editing, name: newName, examDate });
    setNotice(`Updated ${newName}. Rebuild the study plan to apply the updated exam date.`);
    setEditingId(null);
  }

  function archiveSubject(subject: Subject) {
    updateSubject({ ...subject, archivedAt: new Date().toISOString() });
    if (selectedSubject === subject.id) setSelectedSubject('all');
    if (folderId === subject.id) backToSubjects();
    if (uploadSubjectId === subject.id) setUploadSubjectId('');
    setNotice(`${subject.name} archived. Its materials and quiz history are preserved; restore it below to resume studying.`);
  }
  function restoreSubject(subject: Subject) {
    updateSubject({ ...subject, archivedAt: undefined });
    setNotice(`${subject.name} restored.`);
  }
  function deleteSubjectConfirmed() {
    if (!deleting) return;
    removeSubject(deleting.id);
    if (selectedSubject === deleting.id) setSelectedSubject('all');
    if (folderId === deleting.id) backToSubjects();
    setDeleteId(null);
    setEditingId(null);
    setNotice(`Permanently deleted ${deleting.name} and its linked topics, materials and study records.`);
  }

  async function uploadFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const files = Array.from(fileRef.current?.files ?? []);
    if (!availableUploadSubject || !files.length) { setNotice('Choose a subject and at least one file.'); return; }
    setUploading(true);
    let accepted = 0;
    const errors: string[] = [];
    for (const file of files) {
      try {
        const processed = await processUploadedLearningFile({ file, subjectId: availableUploadSubject.id, topicId: uploadTopicId || undefined });
        if (processed.material) { addMaterial(processed.material); accepted++; }
        else errors.push(processed.error ?? `${file.name}: processing failed`);
      } catch (error) { errors.push(`${file.name}: ${error instanceof Error ? error.message : 'Could not read file'}`); }
    }
    if (fileRef.current) fileRef.current.value = '';
    setUploading(false);
    setNotice(`${accepted} material(s) added. ${errors.join(' ')}${accepted ? ' TXT excerpts persist locally; binary originals are NOT stored in this prototype.' : ''}`);
  }

  async function extractPdf(material: LearningMaterial) {
    if (!getSessionFile(material.id)) { setNotice('Re-upload this PDF: its original file is no longer available after refresh.'); return; }
    setExtractingId(material.id);
    try {
      const response = await requestBackendMaterialExtraction({ material, subjectName: state.subjects.find((s) => s.id === material.subjectId)?.name ?? 'General' });
      if (!response.connected || !response.extractedText) {
        setNotice(response.error ?? response.summaryNote ?? 'Gemini PDF extraction unavailable.');
      } else {
        updateMaterial({ ...material, extractedText: response.extractedText, extractedTopics: response.extractedTopics ?? [], processingStatus: 'ai_processed', processingNote: response.summaryNote ?? 'Extracted using Gemini.' });
        setNotice(`${material.fileName}: extracted text saved to this browser and ready for quizzes.`);
      }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'PDF extraction failed'); }
    setExtractingId(null);
  }

  return <div className="lib4-root lib5-root">
    {view === 'subjects' ? <>
    <div className="section-toolbar lib4-subject-header">
      <h2>Your subjects <span className="count-badge">{active.length}</span></h2>
      <div className="lib5-toolbar-buttons"><button className="button secondary" onClick={browseAllMaterials}>Browse all materials</button><button className="button secondary" onClick={onAddSubject}>+ Add subject</button><button className="button primary" onClick={onAddNotes}>+ Paste notes</button></div>
    </div>
    {active.length > 0 && <div className="lib5-search-row">
      <label htmlFor="lib5-subject-search">Find a subject</label>
      <input id="lib5-subject-search" type="search" value={subjectQuery} placeholder="Search subjects by name or code…" onChange={e => { setSubjectQuery(e.target.value); setSubjectPage(1); }}/>
      <span>{subjectMatches.length} of {active.length} subjects</span>
    </div>}
    {subjectMatches.length ? <div className="subject-grid lib4-subject-grid lib5-subject-grid">
      {visibleSubjects.map((subject, index) => <section className="panel subject-card lib4-subject-card" key={subject.id}>
        <span className={`small-icon ${['blue','violet','mint'][index % 3]}`} aria-hidden="true">▣</span>
        <h2>{subject.name}</h2>
        <p>{state.materials.filter(m => m.subjectId === subject.id).length} materials · {state.topics.filter(t => t.subjectId === subject.id).length} topics</p>
        <p>Exam: {dateLabel(subject.examDate)}</p>
        <div className="lib4-subject-actions">
          <button className="lib4-inline" type="button" onClick={() => { setEditingId(subject.id); setDeleteId(null); }}>Edit / Exam date</button>
          <button className="lib4-inline" type="button" onClick={() => openSubject(subject.id)}>Open subject</button>
          <button className="lib4-inline" type="button" onClick={() => archiveSubject(subject)}>Archive</button>
          <button className="lib4-inline lib4-danger-link" type="button" onClick={() => { setDeleteId(subject.id); setEditingId(null); }}>Delete</button>
        </div>
      </section>)}
    </div> : <section className="panel lib4-empty"><strong>{active.length ? 'No subjects found.' : 'No active subjects yet.'}</strong><p>{active.length ? 'Try a different search.' : 'Restore an archived subject or add a new one.'}</p>{!active.length && <button className="button primary" onClick={onAddSubject}>Add subject</button>}</section>}
    {subjectMatches.length > SUBJECT_PAGE_SIZE && <div className="lib5-pagination" aria-label="Subject pages"><button className="button secondary" type="button" disabled={subjectPage <= 1} onClick={() => setSubjectPage(p => Math.max(1,p - 1))}>Previous</button><span>Page {Math.min(subjectPage,subjectPageCount)} of {subjectPageCount}</span><button className="button secondary" type="button" disabled={subjectPage >= subjectPageCount} onClick={() => setSubjectPage(p => Math.min(subjectPageCount,p + 1))}>Next</button></div>}

    {editing && <section className="panel lib4-editor" aria-label="Edit subject">
      <h2>Edit subject and exam date</h2>
      <form onSubmit={updateExam} className="lib4-form-grid">
        <label>Subject name <input name="name" defaultValue={editing.name} required maxLength={70}/></label>
        <label>Exam date (optional) <input type="date" name="exam" defaultValue={editing.examDate}/></label>
        <div className="lib4-form-buttons"><button className="button primary" type="submit">Save changes</button><button className="button secondary" type="button" onClick={() => setEditingId(null)}>Cancel</button></div>
      </form>
    </section>}
    {deleting && <section className="panel lib4-delete-confirm" role="alertdialog" aria-label="Confirm subject deletion" aria-describedby="lib4-delete-desc">
      <h2>Permanently delete {deleting.name}?</h2>
      <p id="lib4-delete-desc">This removes its {state.topics.filter(t => t.subjectId === deleting.id).length} topics, {state.materials.filter(m => m.subjectId === deleting.id).length} materials and related quiz history. Archive instead if you want to keep them. This cannot be undone.</p>
      <div className="lib4-form-buttons"><button className="button secondary" onClick={() => setDeleteId(null)}>Cancel</button><button className="button primary" onClick={deleteSubjectConfirmed}>Yes, permanently delete</button></div>
    </section>}
    {archived.length > 0 && <details className="panel lib4-archived"><summary>Archived subjects ({archived.length})</summary>
      <div className="lib4-archive-list">{archived.map(subject => <div key={subject.id}><span>{subject.name} · {dateLabel(subject.examDate)}</span><button className="button secondary" type="button" onClick={() => restoreSubject(subject)}>Restore</button></div>)}</div>
    </details>}
    <section className="panel lib5-quick-tip">
      <div><strong>Organized by subject, not one endless list.</strong><p>Open a subject to see its notes, files and topics. You can also browse all materials across courses.</p></div>
      <button className="button secondary" type="button" onClick={browseAllMaterials}>Browse all materials</button>
    </section>
    </> : <>
      <nav className="lib5-breadcrumb" aria-label="Library location"><button type="button" className="lib4-inline" onClick={backToSubjects}>← All subjects</button><span aria-hidden="true">/</span><strong>{view === 'subject' ? folderSubject?.name ?? 'Subject' : 'All materials'}</strong></nav>
      {view === 'subject' && folderSubject && <section className="panel lib5-folder-header">
        <div><p className="lib5-eyebrow">SUBJECT FOLDER</p><h2>{folderSubject.name}</h2><p>{state.topics.filter(t=>t.subjectId===folderSubject.id).length} topics · {state.materials.filter(m=>m.subjectId===folderSubject.id).length} materials · Exam: {dateLabel(folderSubject.examDate)}</p></div>
        <div className="lib5-toolbar-buttons"><button type="button" className="button secondary" onClick={() => {setView('subjects');setEditingId(folderSubject.id);}}>Edit subject</button><button type="button" className="button secondary" onClick={onAddNotes}>Paste notes</button><button type="button" className="button primary" onClick={() => document.getElementById('lib5-uploader')?.scrollIntoView({behavior:'smooth'})}>Upload files</button></div>
      </section>}
      {view === 'subject' && <details className="panel lib5-topics"><summary>Topics & knowledge areas ({state.topics.filter(t => t.subjectId === folderId).length})</summary><div className="lib4-topic-block"><TopicManager onViewTopic={viewTopicMaterials} /></div></details>}

    <section className="panel lib4-materials" id="lib4-materials" aria-label="Organized learning materials">
      <div className="lib4-heading"><div><h2>{view === 'subject' ? 'Notes & files' : 'All learning materials'} <span className="count-badge">{matchingMaterials.length}</span></h2><p className="panel-description">{view === 'subject' ? `Everything saved under ${folderSubject?.name ?? 'this subject'}. Open a note to read it.` : 'Search and filter files across your active courses.'}</p></div></div>
      <div className="lib4-filter-grid">
        {view === 'all' && <label>Subject <select value={selectedSubject} onChange={e => {setSelectedSubject(e.target.value);setTopicFilter('all');setMaterialPage(1);setPreviewId(null);}}><option value="all">All active subjects</option>{active.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label>Search <input type="search" value={query} onChange={e => { setQuery(e.target.value); setMaterialPage(1); setPreviewId(null); }} placeholder="Search title, subject or notes"/></label>
        <label>Topic <select value={topicFilter} onChange={e => {setTopicFilter(e.target.value);setMaterialPage(1);setPreviewId(null);}}><option value="all">All topics</option><option value="unassigned">Unassigned materials</option>{filterTopics.map(t => <option key={t.id} value={t.id}>{view === 'all' && selectedSubject === 'all' ? `${state.subjects.find(s => s.id === t.subjectId)?.name ?? 'Subject'} — ` : ''}{t.title}</option>)}</select></label>
        <label>File type <select value={formatFilter} onChange={e => { setFormatFilter(e.target.value); setMaterialPage(1); setPreviewId(null); }}><option value="all">All formats</option>{['txt','pdf','docx','pptx','mp3','mp4'].map(f => <option value={f} key={f}>{f.toUpperCase()}</option>)}</select></label>
        <label>Sort <select value={sort} onChange={e => { setSort(e.target.value as MaterialSort); setMaterialPage(1); }}><option value="recent">Newest first</option><option value="oldest">Oldest first</option><option value="name">Title (A–Z)</option><option value="type">File type</option></select></label>
      </div>
      <div className="lib4-material-list">
        {matchingMaterials.length ? visibleMaterials.map(material => <article className="lib4-material-row" key={material.id}>
          <span className="lib4-file-icon" aria-hidden="true">▤</span>
          <div className="lib4-material-info"><strong>{material.fileName}</strong>
            <span>{state.subjects.find(s => s.id === material.subjectId)?.name ?? 'General notes'} · {material.format.toUpperCase()} · {material.fileSizeBytes ? formatFileSize(material.fileSizeBytes) : 'Pasted notes'}</span>
            <span>{materialStatus(material)} · {new Date(material.uploadedAt).toLocaleDateString('en-PH')}</span>
            <label className="lib6-assign-topic">Topic <select aria-label={`Assign ${material.fileName} to topic`} value={material.topicId ?? ''} onChange={e => updateMaterial({ ...material, topicId: e.target.value || undefined })}><option value="">Unassigned</option>{state.topics.filter(t => t.subjectId === material.subjectId).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
            <button type="button" className="lib4-inline" onClick={() => setPreviewId(previewId === material.id ? null : material.id)}>{previewId === material.id ? 'Close preview' : material.extractedText ? 'Open notes' : 'View file details'}</button>
            {material.format === 'pdf' && !material.extractedText && getSessionFile(material.id) && <button className="lib4-inline" disabled={extractingId !== null} onClick={() => void extractPdf(material)}>{extractingId === material.id ? 'Extracting…' : 'Extract PDF with Gemini'}</button>}
          </div>
          <div className="lib4-material-actions">{deleteMaterialId === material.id ? <><span>Remove?</span><button className="lib4-inline" onClick={() => {removeMaterial(material.id); setDeleteMaterialId(null);}}>Yes</button><button className="lib4-inline" onClick={() => setDeleteMaterialId(null)}>No</button></> : <button className="lib4-inline lib4-danger-link" onClick={() => setDeleteMaterialId(material.id)}>Remove</button>}</div>
        </article>) : <p className="lib4-muted">No materials match your filters. Choose another subject or add notes/files.</p>}
      </div>
      {matchingMaterials.length > MATERIAL_PAGE_SIZE && <div className="lib5-pagination" aria-label="Material pages"><button type="button" className="button secondary" disabled={currentMaterialPage <= 1} onClick={() => {setMaterialPage(p=>Math.max(1,p-1));setPreviewId(null);}}>Previous</button><span>Page {currentMaterialPage} of {materialPageCount} · {matchingMaterials.length} materials</span><button type="button" className="button secondary" disabled={currentMaterialPage >= materialPageCount} onClick={() => {setMaterialPage(p=>Math.min(materialPageCount,p+1));setPreviewId(null);}}>Next</button></div>}
      {previewMaterial && matchingMaterials.some(m=>m.id===previewMaterial.id) && <section className="lib5-reader" aria-label="Material preview">
        <div className="lib5-reader-head"><div><p className="lib5-eyebrow">MATERIAL PREVIEW</p><h3>{previewMaterial.fileName}</h3><p>{previewMaterial.format.toUpperCase()} · {materialStatus(previewMaterial)} · Topic: {state.topics.find(t => t.id === previewMaterial.topicId)?.title ?? 'Unassigned'}</p></div><button className="button secondary" type="button" onClick={()=>setPreviewId(null)}>Close</button></div>
        {previewMaterial.extractedText ? <pre className="lib5-reader-content">{previewMaterial.extractedText}</pre> : <p>This entry contains file details only. The original file is not permanently stored in this browser. Re-upload and extract it to read the content here.</p>}
      </section>}
    </section>

    <section className="panel lib4-uploader" id="lib5-uploader" aria-label="Upload study files">
      <h2>Add files to a subject</h2>
      <p className="panel-description">TXT/MD content is readable immediately. PDF can be extracted through a configured Gemini backend. DOCX, PPTX, MP3 and MP4 are cataloged as metadata only until proper cloud file storage and processing are connected.</p>
      <form onSubmit={e => void uploadFiles(e)}>
        <div className="lib4-filter-grid lib4-upload-fields">
          {view === 'subject' ? <label>Subject <input type="text" value={folderSubject?.name ?? ''} readOnly aria-label="Selected subject" /></label> :
          <label>Subject <select value={availableUploadSubject?.id ?? ''} onChange={e => {setUploadSubjectId(e.target.value);setUploadTopicId('');}} required><option value="" disabled>Choose subject</option>{active.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
          <label>Topic (optional) <select value={uploadTopicId} onChange={e => setUploadTopicId(e.target.value)}><option value="">Not tied to a topic</option>{uploadTopics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
        </div>
        <label className="lib4-file-picker">Choose study files <input ref={fileRef} type="file" accept={FILE_TYPES} multiple required/></label>
        <div className="lib4-form-buttons"><button className="button primary" type="submit" disabled={!active.length || uploading}>{uploading ? 'Checking files…' : 'Add selected files'}</button><button className="button secondary" type="button" onClick={onAddNotes}>Or paste notes</button></div>
      </form>
      <p className="lib4-storage-note">Prototype storage: TXT excerpts (up to 12,000 characters) and document metadata are saved in this browser. Original PDF, Office, audio and video files are <strong>not permanently stored</strong>; PDF bytes stay available only until refresh. For a permanent, large file library the next step is Cloudflare R2 or another authenticated storage service.</p>
    </section>

    </>}
    {(notice || storageQuotaWarning) && <p className="lib4-notice" role="status">{notice} {storageQuotaWarning && 'Browser storage is full. Some changes may not be saved: export your work and avoid further large text uploads.'}</p>}
  </div>;
}
