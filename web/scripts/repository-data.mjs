import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const TOPIC_STATUSES = new Set(['active', 'planned', 'paused', 'done'])
const DIFFICULTIES = new Set(['easy', 'medium', 'hard'])

const LANGUAGE_REGISTRY_URL = new URL('../../tools/languages.json', import.meta.url)

/** Display name to Shiki language id, from tools/languages.json. */
export function loadShikiLanguages(registryUrl = LANGUAGE_REGISTRY_URL) {
  const { languages } = JSON.parse(readFileSync(registryUrl, 'utf8'))

  return Object.fromEntries(languages.map((language) => [language.name, language.shiki]))
}

/** File extension (lowercase, with the dot) to display name, from tools/languages.json. */
export function loadLanguageNames(registryUrl = LANGUAGE_REGISTRY_URL) {
  const { languages } = JSON.parse(readFileSync(registryUrl, 'utf8'))
  const names = {}

  for (const language of languages) {
    for (const extension of language.extensions) {
      if (Object.hasOwn(names, extension)) {
        throw new Error(
          `Extension ${extension} is listed for both ${names[extension]} and ${language.name}`
        )
      }

      names[extension] = language.name
    }
  }

  return names
}

const LANGUAGE_NAMES = loadLanguageNames()

function repositoryPath(value) {
  return value instanceof URL ? fileURLToPath(value) : value
}

function toPosix(value) {
  return value.split(path.sep).join('/')
}

function relativePath(repoRoot, target) {
  return toPosix(path.relative(repositoryPath(repoRoot), target))
}

/** The `key: value` lines between the leading `---` fences, with surrounding quotes removed. */
export function parseFrontmatter(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content)

  if (!match) {
    return {}
  }

  return match[1]
    .split(/\r?\n/)
    .map((line) => /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line))
    .filter(Boolean)
    .reduce((frontmatter, match) => {
      frontmatter[match[1]] = match[2].replace(/^["']|["']$/g, '')
      return frontmatter
    }, {})
}

/** Splits a `concepts: A, B` frontmatter value into trimmed, non-empty names. */
function conceptList(value) {
  return (value ?? '')
    .split(',')
    .map((concept) => concept.trim())
    .filter(Boolean)
}

/** Sections whose top-level bullets are review cards, and the kind of card each one holds. */
const CARD_SECTIONS = [
  { heading: /^##\s+Questions this answers\s*$/, kind: 'recall' },
  { heading: /^##\s+Interview drills\s*$/, kind: 'interview' },
]

/** Markdown inline syntax reduced to plain text: links keep their text, code keeps its content. */
function plainText(markdown) {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_]+)[*_](?=[^\w*]|$)/g, '$1$2')
    .trim()
}

/**
 * Review cards of a note, in order. A top-level bullet under `## Questions this answers`
 * (recall) or `## Interview drills` (interview) is a question; the bullets nested under it are
 * its reference answer, one line each. Indented text continues the line above it. A bullet with
 * no words, such as the template's `- ...`, is not a card.
 */
export function extractCards(content) {
  const cards = []
  let kind = null
  let card = null
  let fenced = false

  const flush = () => {
    if (card !== null) {
      const question = plainText(card.question.join(' '))

      if (/[\p{L}\p{N}]/u.test(question)) {
        cards.push({
          kind: card.kind,
          question,
          answer: card.answer.map((line) => plainText(line.join(' '))).join('\n'),
        })
      }
    }

    card = null
  }

  for (const line of content.split(/\r?\n/)) {
    if (/^(```|~~~)/.test(line)) {
      fenced = !fenced
      flush()
      continue
    }

    if (fenced) {
      continue
    }

    if (/^#{1,6}\s/.test(line)) {
      flush()
      kind = CARD_SECTIONS.find((section) => section.heading.test(line))?.kind ?? null
      continue
    }

    if (kind === null || line.trim() === '') {
      continue
    }

    const bullet = /^[-*]\s+(.+)$/.exec(line)

    if (bullet) {
      flush()
      card = { kind, question: [bullet[1].trim()], answer: [] }
      continue
    }

    if (card === null) {
      continue
    }

    if (!/^\s/.test(line)) {
      flush()
      continue
    }

    const nested = /^\s{2,}[-*]\s+(.+)$/.exec(line)

    if (nested) {
      card.answer.push([nested[1].trim()])
    } else if (card.answer.length > 0) {
      card.answer.at(-1).push(line.trim())
    } else {
      card.question.push(line.trim())
    }
  }

  flush()

  return cards
}

function noteTitle(content, filename) {
  const heading = /^#\s+(.+)$/m.exec(content)

  if (heading?.[1]) {
    return heading[1].trim()
  }

  return filename.replace(/\.md$/, '').replace(/-/g, ' ')
}

const NON_NOTE_DIRECTORIES = new Set(['curriculum', 'labs'])

function collectNotes(repoRoot, topicSlug) {
  const topicRoot = path.join(repositoryPath(repoRoot), 'notes', topicSlug)

  const files = []
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) {
        continue
      }

      const entryPath = path.join(directory, entry.name)

      if (entry.isDirectory() && !NON_NOTE_DIRECTORIES.has(entry.name)) {
        visit(entryPath)
      } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md') {
        files.push(entryPath)
      }
    }
  }

  visit(topicRoot)

  const notes = files.map((notePath) => {
      const filename = path.relative(topicRoot, notePath).split(path.sep).join('/')
      const content = readFileSync(notePath, 'utf8')
      const frontmatter = parseFrontmatter(content)

      return {
        topicSlug,
        slug: path.basename(notePath, '.md'),
        title: noteTitle(content, filename),
        filename,
        path: relativePath(repoRoot, notePath),
        date: frontmatter.date ?? '',
        concepts: conceptList(frontmatter.concepts),
        cards: extractCards(content),
      }
    })

  const duplicate = notes.find(
    (note, index) => notes.findIndex((candidate) => candidate.slug === note.slug) !== index
  )

  if (duplicate !== undefined) {
    throw new Error(`Duplicate note slug in notes/${topicSlug}: ${duplicate.slug}`)
  }

  return notes.sort((left, right) => {
      if (left.date !== right.date) {
        return left.date < right.date ? 1 : -1
      }

      return left.filename.localeCompare(right.filename)
    })
}

function topicStatus(value) {
  if (!TOPIC_STATUSES.has(value)) {
    throw new Error(`Topic has an invalid status: ${value}`)
  }

  return value
}

/**
 * The topic README lists its concepts in display order; each note lists the ones it covers.
 * Every note concept must be one of the topic's, and every topic concept needs a note.
 */
function topicConcepts(slug, value, topicNotes) {
  const readme = `notes/${slug}/README.md`
  const concepts = conceptList(value)

  if (new Set(concepts).size !== concepts.length) {
    throw new Error(`${readme} lists a concept twice: ${concepts.join(', ')}`)
  }

  for (const note of topicNotes) {
    for (const concept of note.concepts) {
      if (!concepts.includes(concept)) {
        throw new Error(`${note.path} lists concept "${concept}", which ${readme} does not define`)
      }
    }
  }

  for (const concept of concepts) {
    if (!topicNotes.some((note) => note.concepts.includes(concept))) {
      throw new Error(`Concept "${concept}" in ${readme} has no notes`)
    }
  }

  return concepts
}

function collectTopics(repoRoot, notes) {
  const notesRoot = path.join(repositoryPath(repoRoot), 'notes')

  return readdirSync(notesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .filter((entry) => entry.name !== '_template')
    .map((entry) => {
      const readmePath = path.join(notesRoot, entry.name, 'README.md')

      if (!existsSync(readmePath)) {
        throw new Error(`Missing topic README: notes/${entry.name}/README.md`)
      }

      const frontmatter = parseFrontmatter(readFileSync(readmePath, 'utf8'))

      if (!frontmatter.title || !frontmatter.status || !frontmatter.started) {
        throw new Error(
          `Topic README is missing required frontmatter: notes/${entry.name}/README.md`
        )
      }

      const topicNotes = notes.filter((note) => note.topicSlug === entry.name)
      const concepts = topicConcepts(entry.name, frontmatter.concepts, topicNotes)

      return {
        slug: entry.name,
        title: frontmatter.title,
        status: topicStatus(frontmatter.status),
        focus: frontmatter.focus ?? '',
        next: frontmatter.next ?? '',
        started: frontmatter.started,
        lastNote: topicNotes[0]?.date ?? null,
        noteCount: topicNotes.length,
        concepts,
      }
    })
    .sort((left, right) => left.slug.localeCompare(right.slug))
}

function loadProblemIndex(repoRoot) {
  const indexPath = path.join(repositoryPath(repoRoot), 'tools', 'leetcode-index.tsv')
  const lines = readFileSync(indexPath, 'utf8').trimEnd().split(/\r?\n/)
  const header = lines[0]?.split('\t')

  if (
    !header ||
    header.length < 3 ||
    header[0] !== 'id' ||
    header[1] !== 'difficulty' ||
    header[2] !== 'title'
  ) {
    throw new Error('Invalid LeetCode index header')
  }

  const problems = new Map()

  for (const line of lines.slice(1)) {
    const [rawId, rawDifficulty, title, rawTags = ''] = line.split('\t')
    const id = Number(rawId)
    const difficulty = rawDifficulty.toLowerCase()

    if (!Number.isInteger(id) || id < 1) {
      throw new Error(`Invalid LeetCode problem id: ${rawId}`)
    }

    if (!DIFFICULTIES.has(difficulty)) {
      throw new Error(`Invalid LeetCode difficulty for problem ${id}: ${rawDifficulty}`)
    }

    if (!title) {
      throw new Error(`LeetCode problem ${id} is missing a title`)
    }

    if (problems.has(id)) {
      throw new Error(`Duplicate LeetCode index entry for problem ${id}`)
    }

    problems.set(id, {
      id,
      title,
      difficulty,
      tags: rawTags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    })
  }

  return problems
}

const NESTED_PROBLEM_FOLDER = /^\s*\d{1,4}\./

/**
 * Solution files under a problem folder, with their language, sorted by language then path.
 * `file` is relative to the problem folder (usually just `main.go`) to keep the snapshot small.
 */
function collectSolutions(repoRoot, problemRoot) {
  const solutions = []

  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) {
        continue
      }

      const entryPath = path.join(directory, entry.name)

      if (entry.isDirectory()) {
        if (NESTED_PROBLEM_FOLDER.test(entry.name)) {
          throw new Error(
            `Nested problem folder inside another problem: ${relativePath(repoRoot, entryPath)}`
          )
        }

        visit(entryPath)
        continue
      }

      if (!entry.isFile()) {
        continue
      }

      const language = LANGUAGE_NAMES[path.extname(entry.name).toLowerCase()]
      if (language) {
        solutions.push({ language, file: toPosix(path.relative(problemRoot, entryPath)) })
      }
    }
  }

  visit(problemRoot)
  return solutions.sort(
    (left, right) => left.language.localeCompare(right.language) || left.file.localeCompare(right.file)
  )
}

function problemIdFromFolder(name) {
  const match = /^\s*(\d{1,4})\b/.exec(name)
  const id = match ? Number(match[1]) : null

  if (!id) {
    throw new Error(`LeetCode problem folder has no numeric id: ${name}`)
  }

  return id
}

function collectProblems(repoRoot) {
  const index = loadProblemIndex(repoRoot)
  const problems = []
  const seen = new Map()
  const leetcodeRoot = path.join(repositoryPath(repoRoot), 'leetcode')

  for (const difficulty of ['easy', 'medium', 'hard']) {
    const difficultyRoot = path.join(leetcodeRoot, difficulty)

    if (!existsSync(difficultyRoot)) {
      continue
    }

    for (const entry of readdirSync(difficultyRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) {
        continue
      }

      const id = problemIdFromFolder(entry.name)
      const metadata = index.get(id)

      if (!metadata) {
        throw new Error(`LeetCode problem ${id} is missing from the index`)
      }

      if (seen.has(id)) {
        throw new Error(`Duplicate solved problem id ${id}: ${seen.get(id)} and ${entry.name}`)
      }

      const problemRoot = path.join(difficultyRoot, entry.name)
      const solutions = collectSolutions(repoRoot, problemRoot)
      const languages = [...new Set(solutions.map((solution) => solution.language))]

      if (languages.length === 0) {
        throw new Error(`LeetCode problem ${id} has no recognized solution files`)
      }

      seen.set(id, entry.name)
      problems.push({
        ...metadata,
        languages,
        solutions,
        path: relativePath(repoRoot, problemRoot),
      })
    }
  }

  return problems.sort((left, right) => left.id - right.id)
}

function snapshotDate(notes, topics) {
  const dates = [
    ...notes.map((note) => note.date),
    ...topics.map((topic) => topic.started),
  ].filter(Boolean).sort()
  const latest = dates.at(-1)

  return latest ? `${latest}T00:00:00.000Z` : '1970-01-01T00:00:00.000Z'
}

/** Topics and notes only: what the tutor tool needs, without reading `leetcode/`. */
export function collectNotesSnapshot(repoRoot) {
  const root = repositoryPath(repoRoot)
  const topicSlugs = readdirSync(path.join(root, 'notes'), { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith('.') &&
        entry.name !== '_template'
    )
    .map((entry) => entry.name)
  const notes = topicSlugs
    .flatMap((slug) => collectNotes(root, slug))
    .sort((left, right) => {
      if (left.date !== right.date) {
        return left.date < right.date ? 1 : -1
      }

      return left.filename.localeCompare(right.filename)
    })

  return { topics: collectTopics(root, notes), notes }
}

export function collectRepositorySnapshot(repoRoot) {
  const root = repositoryPath(repoRoot)
  const { topics, notes } = collectNotesSnapshot(root)
  const problems = collectProblems(root)
  const languages = [
    ...new Set(problems.flatMap((problem) => problem.languages)),
  ].sort((left, right) => left.localeCompare(right))

  return {
    generatedAt: snapshotDate(notes, topics),
    topics,
    notes,
    problems,
    counts: {
      topics: topics.length,
      notes: notes.length,
      solvedProblems: problems.length,
      languages,
    },
  }
}

export function renderRepositoryModule(snapshot) {
  return `import type { RepositorySnapshot } from '../types'\n\nexport const repositorySnapshot = ${JSON.stringify(
    snapshot,
    null,
    2
  )} as const satisfies RepositorySnapshot\n`
}
