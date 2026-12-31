import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const packageVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

function setup(services = {}) {
  const routes = new Map()
  const connection = {
    fetch: {
      register(route) {
        assert.equal(routes.has(route.path), false, `duplicate route ${route.path}`)
        routes.set(route.path, route)
        return () => { routes.delete(route.path) }
      },
    },
  }
  let tool = null
  let command = null
  const ctx = {
    tools: { register(definition) { tool = definition } },
    commands: { register(definition) { command = definition } },
    get(name) { return services[name] },
    inject(deps, callback) {
      assert.deepEqual(deps, ['connection'])
      callback({
        get(name) { return name === 'connection' ? connection : services[name] },
        effect(run) {
          const dispose = run()
          return typeof dispose === 'function' ? dispose : () => {}
        },
      })
    },
  }
  apply(ctx)
  return { routes, tool, command }
}

test('apply registers the tool, command, and authenticated /api RPC routes', () => {
  const { routes, tool, command } = setup()
  assert.equal(tool.name, 'dify_workflow')
  assert.equal(command.name, 'dify')
  assert.equal(routes.size, 15)
  for (const path of [
    '/api/dify-workflow/list',
    '/api/dify-workflow/catalog',
    '/api/dify-workflow/get',
    '/api/dify-workflow/save',
    '/api/dify-workflow/delete',
    '/api/dify-workflow/validate',
    '/api/dify-workflow/run',
    '/api/dify-workflow/repo/list',
    '/api/dify-workflow/repo/save',
    '/api/dify-workflow/repo/delete',
    '/api/dify-workflow/repo/refresh',
    '/api/dify-workflow/repo/available',
    '/api/dify-workflow/repo/add-model',
    '/api/dify-workflow/workspace/list',
    '/api/dify-workflow/workspace/read',
  ]) {
    const route = routes.get(path)
    assert.ok(route, `missing route ${path}`)
    assert.deepEqual(route.methods, ['POST'])
    assert.equal(route.requestBody, 'buffered')
  }
})

test('an exact route answers a client-request envelope with a server-response envelope', async () => {
  const { routes } = setup()
  const route = routes.get('/api/dify-workflow/validate')
  const response = await route.fetch(new Request('http://localhost/api/dify-workflow/validate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'client-request',
      rpcId: 'rpc-1',
      method: 'dify-workflow/validate',
      payload: { workflow: { name: 'probe', nodes: [{ id: 's', type: 'start', data: {} }], edges: [] } },
    }),
  }))
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.type, 'server-response')
  assert.equal(body.rpcId, 'rpc-1')
  assert.equal(body.result.ok, true)
  assert.ok(Array.isArray(body.result.value.errors))
})

test('an exact route rejects a mismatched method or envelope', async () => {
  const { routes } = setup()
  const route = routes.get('/api/dify-workflow/repo/list')
  const badMethod = await route.fetch(new Request('http://localhost/api/dify-workflow/repo/list', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: 'rpc-2', method: 'dify-workflow/save', payload: {} }),
  }))
  assert.equal(badMethod.status, 400)
  const badContent = await route.fetch(new Request('http://localhost/api/dify-workflow/repo/list', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '{}',
  }))
  assert.equal(badContent.status, 415)
})

test('workspace RPC routes list and read files inside the session workspace', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dify-workflow-rpc-ws-'))
  writeFileSync(join(dir, 'hello.js'), 'return { ok: true }')
  try {
    const services = {
      agents: {
        get(sessionId) {
          return sessionId === 'session-ws' ? { session: { header: { cwd: dir } } } : undefined
        },
      },
    }
    const { routes } = setup(services)
    const call = async (endpoint, payload) => {
      const route = routes.get(`/api/dify-workflow/${endpoint}`)
      const response = await route.fetch(new Request(`http://localhost/api/dify-workflow/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'client-request',
          rpcId: `rpc-${endpoint}`,
          method: `dify-workflow/${endpoint}`,
          payload,
        }),
      }))
      assert.equal(response.status, 200)
      return response.json()
    }

    const listed = await call('workspace/list', { sessionId: 'session-ws', path: '' })
    assert.equal(listed.result.ok, true)
    assert.ok(listed.result.value.entries.some((entry) => entry.name === 'hello.js' && entry.type === 'file'))

    const read = await call('workspace/read', { sessionId: 'session-ws', path: 'hello.js' })
    assert.equal(read.result.ok, true)
    assert.equal(read.result.value.content, 'return { ok: true }')
    assert.equal(read.result.value.name, 'hello.js')

    const denied = await call('workspace/read', { sessionId: 'session-ws', path: '../escape.js' })
    assert.equal(denied.result.ok, false)
    assert.equal(denied.result.error.code, 'forbidden')

    const missing = await call('workspace/list', { sessionId: 'unknown', path: '' })
    assert.equal(missing.result.ok, false)
    assert.equal(missing.result.error.code, 'no-workspace')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('list and catalog RPC responses report the package version', async () => {
  const previousProfile = process.env.DSH_PROFILE_DIR
  const dir = mkdtempSync(join(tmpdir(), 'dify-workflow-rpc-'))
  process.env.DSH_PROFILE_DIR = dir
  try {
    const { routes } = setup()
    const call = async (endpoint) => {
      const route = routes.get(`/api/dify-workflow/${endpoint}`)
      const response = await route.fetch(new Request(`http://localhost/api/dify-workflow/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'client-request',
          rpcId: `rpc-${endpoint}`,
          method: `dify-workflow/${endpoint}`,
          payload: {},
        }),
      }))
      assert.equal(response.status, 200)
      return response.json()
    }
    const list = await call('list')
    assert.equal(list.result.ok, true)
    assert.equal(list.result.value.version, packageVersion)
    assert.ok(Array.isArray(list.result.value.workflows))
    const catalog = await call('catalog')
    assert.equal(catalog.result.ok, true)
    assert.equal(catalog.result.value.version, packageVersion)
    assert.ok(Array.isArray(catalog.result.value.providers))
  } finally {
    if (previousProfile === undefined) delete process.env.DSH_PROFILE_DIR
    else process.env.DSH_PROFILE_DIR = previousProfile
    rmSync(dir, { recursive: true, force: true })
  }
})
