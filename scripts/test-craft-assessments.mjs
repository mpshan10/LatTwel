import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
const catalog = JSON.parse(read('src/lib/data/craft-catalog.json'))
const assessments = JSON.parse(read('src/lib/data/craft-assessments.json'))
const migration = read('supabase/migrations/0005_seed_catalog.sql')
const modules = catalog.flatMap(category => category.modules)

test('six categories contain eighteen unique assessments', () => {
  assert.equal(catalog.length, 6)
  assert.equal(modules.length, 18)
  assert.equal(new Set(modules.map(module => module.id)).size, 18)
  assert.equal(new Set(Object.values(assessments).map(item => item.activity)).size, 18)
  assert.equal(Object.keys(assessments).length, 18)
})

for (const module of modules) {
  test(module.title, () => {
    const assessment = assessments[module.id]
    assert.ok(module.materials.length && module.steps.length && module.checklist.length)
    assert.ok(assessment?.activity && assessment.photoGuidance && assessment.criteria.length)
    assert.ok(assessment.requiredPhotos >= 1 && assessment.requiredPhotos <= 3)
    assert.ok(migration.includes("'"+module.id+"'"))
    if (assessment.requiredPhotos > 1) {
      assert.ok(
        new RegExp("'" + module.id + "'[^\\n]+, " + assessment.requiredPhotos + "\\)").test(migration)
      )
    }
  })
}
