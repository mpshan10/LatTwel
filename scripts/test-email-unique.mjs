import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

test('email uniqueness in a local test database', () => {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec('CREATE TABLE test_accounts (email TEXT NOT NULL UNIQUE)')
    const insert = db.prepare('INSERT INTO test_accounts (email) VALUES (?)')
    const normalize = email => email.trim().toLowerCase()
    insert.run(normalize('worker@example.com'))
    assert.throws(() => insert.run(normalize(' Worker@Example.com ')), /UNIQUE constraint failed/)
    insert.run(normalize('vendor@example.com'))
    assert.equal(db.prepare('SELECT count(*) AS count FROM test_accounts').get().count, 2)
  } finally {
    db.close()
  }
})
