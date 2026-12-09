export type TopicStatus = 'active' | 'planned' | 'paused' | 'done'
export type Difficulty = 'easy' | 'medium' | 'hard'

export interface TopicSummary {
  readonly slug: string
  readonly title: string
  readonly status: TopicStatus
  readonly focus: string
  readonly next: string
  readonly started: string
  readonly lastNote: string | null
  readonly noteCount: number
  /** Concepts in display order, from the topic README's `concepts:` frontmatter. */
  readonly concepts: readonly string[]
}

/** One review card: a question from a note and the reference answer nested under it. */
export interface NoteCard {
  /** `recall` comes from "Questions this answers", `interview` from "Interview drills". */
  readonly kind: 'recall' | 'interview'
  readonly question: string
  /** Plain text, one line per nested bullet; empty when the note gives no answer. */
  readonly answer: string
}

export interface NoteSummary {
  readonly topicSlug: string
  /** Base filename without `.md`; it must be unique within the topic. */
  readonly slug: string
  readonly title: string
  readonly filename: string
  readonly path: string
  readonly date: string
  /** Concepts this note covers, from its `concepts:` frontmatter; each one is in its topic's list. */
  readonly concepts: readonly string[]
  /** Review cards: bullets under `## Questions this answers` and `## Interview drills`. */
  readonly cards: readonly NoteCard[]
}

export interface SolutionFile {
  readonly language: string
  /** Path inside the problem folder, usually just the file name, such as `main.go`. */
  readonly file: string
}

export interface SolvedProblem {
  readonly id: number
  readonly title: string
  readonly difficulty: Difficulty
  readonly languages: readonly string[]
  readonly solutions: readonly SolutionFile[]
  readonly tags: readonly string[]
  readonly path: string
}

export interface RepositorySnapshot {
  readonly generatedAt: string
  readonly topics: readonly TopicSummary[]
  readonly notes: readonly NoteSummary[]
  readonly problems: readonly SolvedProblem[]
  readonly counts: {
    readonly topics: number
    readonly notes: number
    readonly solvedProblems: number
    readonly languages: readonly string[]
  }
}
