import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { coursePath, defaultNotePath, findLesson, loadCourse, loadCourses, saveCourse, validateCourse } from './course.ts'
import { tempRepo } from './testing.ts'

test('loads the fixture course', () => {
  const course = loadCourse(tempRepo(), 'demo')

  assert.deepEqual(
    course?.modules.map((module) => [module.id, module.lessons.length]),
    [
      ['m1', 2],
      ['m2', 0],
    ],
  )
  assert.equal(findLesson(course!, 'm1/l2')?.lesson.note, 'lessons/m1/l2.md')
  assert.equal(findLesson(course!, 'm1/nope'), undefined)
})

test('a topic without a course file loads as null and is not listed', () => {
  const root = tempRepo()

  assert.equal(loadCourse(root, 'paused'), null)
  assert.deepEqual(
    loadCourses(root).map((course) => course.topic),
    ['demo'],
  )
})

test('validation names each problem', () => {
  const bad = {
    v: 1,
    topic: 'other',
    goal: 'g',
    modules: [
      {
        id: 'M1',
        title: 't',
        goal: 'g',
        evidence: 'e',
        reading: ['../x.md'],
        lessons: [
          { id: 'a', title: 't', idea: 'i', evidence: 'video', note: 'notes/a.md' },
          { id: 'a', title: 't', idea: 'i', evidence: 'sql', note: 'lessons/m/a.md' },
        ],
      },
    ],
  }
  const problems = validateCourse(bad, 'demo').join('\n')

  for (const word of ['topic', 'M1', 'reading', 'video', 'lessons/', 'duplicate']) {
    assert.match(problems, new RegExp(word))
  }
})

test('an invalid course file throws with its path and problems', () => {
  const root = tempRepo()
  writeFileSync(path.join(root, coursePath('demo')), JSON.stringify({ v: 1, topic: 'demo', goal: 'g', modules: 'none' }))

  assert.throws(() => loadCourse(root, 'demo'), /notes\/demo\/curriculum\/course\.json is invalid[\s\S]*modules must be a list/)
})

test('save then load round-trips', () => {
  const root = tempRepo()
  const course = loadCourse(root, 'demo')!

  course.modules[1]!.lessons.push({ id: 'l3', title: 'T', idea: 'I', evidence: 'design', note: defaultNotePath('m2', 'l3') })
  saveCourse(root, course)

  assert.equal(loadCourse(root, 'demo')?.modules[1]?.lessons[0]?.note, 'lessons/m2/l3.md')
})
