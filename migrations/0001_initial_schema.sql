
CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS questions (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    prompt TEXT NOT NULL,
    options TEXT NOT NULL,
    correct_index INTEGER NOT NULL,
    explanation TEXT NOT NULL,
    difficulty TEXT NOT NULL
        CHECK (difficulty IN ('easy', 'medium', 'hard')),
    origin TEXT,
    source_material_id TEXT,
    source_quote TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    accuracy_percent REAL NOT NULL,
    reported_confidence REAL NOT NULL,
    completed_at TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS question_attempts (
    workspace_id TEXT NOT NULL,
    attempt_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    selected_index INTEGER NOT NULL,
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    answered_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, attempt_id, question_id),
    FOREIGN KEY (workspace_id, attempt_id)
        REFERENCES quiz_attempts(workspace_id, id),
    FOREIGN KEY (workspace_id, question_id)
        REFERENCES questions(workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_questions_topic
ON questions(workspace_id, topic_id);

CREATE INDEX IF NOT EXISTS idx_question_attempt_history
ON question_attempts(workspace_id, question_id, answered_at);
