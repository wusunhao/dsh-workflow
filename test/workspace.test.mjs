import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  WORKSPACE_READ_LIMIT_BYTES,
  listWorkspace,
  readWorkspaceFile,
  resolveWorkspaceRoot,
  resolveWorkspaceTarget,
} from '../workspace.js'

function createWorkspace() {
  const root = mkdtempSync(path.join(tmpdir(), 'dify-workflow-workspace-'))
  mkdirSync(path.join(root, 'src'))
  writeFileSync(path.join(root, 'hello.js'), "return { result: 'hi' }")
  writeFileSync(path.join(root, 'src', 'util.js'), 'export const answer = 42')
  writeFileSync(path.join(root, 'src', 'data.bin'), Buffer.from([0, 1, 2, 3]))
  writeFileSync(path.join(root, 'big.js'), 'x'.repeat(WORKSPACE_READ_LIMIT_BYTES + 1))
  mkdirSync(path.join(root, '.git'))
  writeFileSync(path.join(root, '.git', 'config'), '[core]')
  mkdirSync(path.join(root, 'node_modules'))
  writeFileSync(path.join(root, 'node_modules', 'a.js'), 'a')
  writeFileSync(path.join(root, 'bom.js'), '\uFEFFreturn { ok: true }')
  return { root, realRoot: realpathSync.native(root) }
}

test('listWorkspace lists folders first, hides .git and node_modules, and confines paths', () => {
  const { root, realRoot } = createWorkspace()
  try {
    const listing = listWorkspace(root, '')
    assert.equal(listing.root, path.basename(realRoot))
    assert.equal(listing.path, '')
    assert.equal(listing.truncated, false)
    assert.deepEqual(listing.entries.map((entry) => entry.name), ['src', 'big.js', 'bom.js', 'hello.js'])
    assert.equal(listing.entries[0].type, 'directory')
    assert.equal(listing.entries.find((entry) => entry.name === 'hello.js').type, 'file')
    assert.equal(listing.entries.find((entry) => entry.name === 'hello.js').path, 'hello.js')

    const nested = listWorkspace(root, 'src')
    assert.equal(nested.path, 'src')
    assert.deepEqual(nested.entries.map((entry) => entry.name), ['data.bin', 'util.js'])
    assert.equal(nested.entries[1].path, 'src/util.js')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('readWorkspaceFile returns text, strips BOM, and rejects binary, oversize and escaped paths', () => {
  const { root } = createWorkspace()
  try {
    const text = readWorkspaceFile(root, 'hello.js')
    assert.equal(text.path, 'hello.js')
    assert.equal(text.name, 'hello.js')
    assert.equal(text.content, "return { result: 'hi' }")
    assert.equal(text.bytes, Buffer.byteLength("return { result: 'hi' }"))

    assert.equal(readWorkspaceFile(root, 'bom.js').content, 'return { ok: true }')

    assert.throws(() => readWorkspaceFile(root, 'src/data.bin'), (error) => error.code === 'binary')
    assert.throws(() => readWorkspaceFile(root, 'big.js'), (error) => error.code === 'too-large')
    assert.throws(() => readWorkspaceFile(root, '../outside.js'), (error) => error.code === 'forbidden')
    assert.throws(() => resolveWorkspaceTarget(root, '..'), (error) => error.code === 'forbidden')
    assert.throws(() => readWorkspaceFile(root, 'missing.js'), (error) => error.code === 'not-found')
    assert.throws(() => readWorkspaceFile(root, 'src'), (error) => error.code === 'not-file')
    assert.throws(() => readWorkspaceFile(root, ''), (error) => error.code === 'not-file')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('resolveWorkspaceRoot resolves the session cwd first, then registry and sandbox fallbacks', () => {
  const { root, realRoot } = createWorkspace()
  try {
    const agents = {
      get(sessionId) {
        return sessionId === 'session-1' ? { session: { header: { cwd: root } } } : undefined
      },
    }
    assert.equal(resolveWorkspaceRoot({ get: (name) => (name === 'agents' ? agents : undefined) }, 'session-1'), realRoot)
    assert.equal(resolveWorkspaceRoot({ get: (name) => (name === 'agents' ? agents : undefined) }, 'other'), undefined)
    assert.equal(resolveWorkspaceRoot({ get: (name) => (name === 'agents' ? agents : undefined) }, ''), undefined)

    const registry = { list: () => [{ path: root, sessionIds: ['session-2'] }] }
    assert.equal(resolveWorkspaceRoot({ get: (name) => (name === 'workspaceRegistry' ? registry : undefined) }, 'session-2'), realRoot)

    const policy = { workspaceRoot: root }
    assert.equal(resolveWorkspaceRoot({ get: (name) => (name === 'sandboxPolicy' ? policy : undefined) }, 'session-3'), realRoot)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
