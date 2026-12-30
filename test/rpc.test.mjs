import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

function setup() {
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
    get() { return undefined },
    inject(deps, callback) {
      assert.deepEqual(deps, ['connection'])
      callback({
        get(name) { return name === 'connection' ? connection : undefined },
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
  assert.equal(routes.size, 13)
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
