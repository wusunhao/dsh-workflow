// Tests for the pure Dify-style workflow engine (run with: node test/engine.test.mjs)
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
  VALID_OPERATORS,
  cloneJson,
  evaluateCondition,
  executeWorkflow,
  resolveTemplate,
  validateWorkflow,
} from '../engine.js'

function baseWorkflow(extra = {}) {
  return {
    name: 'test',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [{ name: 'name', type: 'text', required: true, default: 'DSH' }] } },
      ...(extra.nodes ?? []),
      { id: 'end', type: 'end', data: { outputs: [{ name: 'result', value: '{{#greet.result#}}' }] } },
    ],
    edges: [
      { source: 'start', target: 'greet' },
      ...(extra.edges ?? []),
    ],
  }
}

function greetingWorkflow() {
  return {
    name: 'greeting',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [{ name: 'name', type: 'text', required: true, default: 'DSH' }] } },
      { id: 'greet', type: 'code', data: { code: 'return { result: "Hello, " + inputs.name }' } },
      { id: 'end', type: 'end', data: { outputs: [{ name: 'greeting', value: '{{greet.result}}' }, { name: 'name', value: '{{name}}' }] } },
    ],
    edges: [
      { source: 'start', target: 'greet' },
      { source: 'greet', target: 'end' },
    ],
  }
}

test('VALID_OPERATORS is non-empty and unique', () => {
  assert.ok(VALID_OPERATORS.length > 0)
  assert.equal(new Set(VALID_OPERATORS).size, VALID_OPERATORS.length)
})

test('validates a simple workflow and rejects broken ones', () => {
  assert.deepEqual(validateWorkflow(greetingWorkflow()), [])
  assert.ok(validateWorkflow(null).length > 0)
  const noStart = greetingWorkflow()
  noStart.nodes = noStart.nodes.filter((node) => node.type !== 'start')
  assert.ok(validateWorkflow(noStart).some((msg) => msg.includes('start')))
  const cycle = greetingWorkflow()
  cycle.edges.push({ source: 'end', target: 'greet' })
  assert.ok(validateWorkflow(cycle).some((msg) => msg.includes('cycle')))
  const twoStarts = greetingWorkflow()
  twoStarts.nodes.push({ id: 'start2', type: 'start', data: {} })
  assert.ok(validateWorkflow(twoStarts).some((msg) => msg.includes('only have one start')))
  const badOperator = greetingWorkflow()
  badOperator.nodes.push({
    id: 'branch', type: 'if-else',
    data: { cases: [{ id: 'c1', conditions: [{ variable: 'name', operator: 'nope', value: 'x' }] }] },
  })
  assert.ok(validateWorkflow(badOperator).some((msg) => msg.includes('unknown operator')))
  const badHandle = greetingWorkflow()
  badHandle.nodes.push({
    id: 'branch', type: 'if-else',
    data: { cases: [{ id: 'c1', conditions: [{ variable: 'name', operator: 'is', value: 'x' }] }] },
  })
  badHandle.edges.push({ source: 'branch', sourceHandle: 'missing', target: 'end' })
  assert.ok(validateWorkflow(badHandle).some((msg) => msg.includes('unknown branch')))
})

test('template resolution handles inputs, node outputs and Dify-style hashes', () => {
  const state = { inputs: { name: 'DSH', nested: { a: 1 } }, nodes: { n1: { text: 'hello' } } }
  assert.equal(resolveTemplate('Hi {{name}}', state), 'Hi DSH')
  assert.equal(resolveTemplate('Hi {{start.name}}', state), 'Hi DSH')
  assert.equal(resolveTemplate('{{n1.text}}', state), 'hello')
  assert.equal(resolveTemplate('{{#n1.text#}}', state), 'hello')
  assert.equal(resolveTemplate('{{missing}}!', state), '!')
  assert.equal(resolveTemplate('{{nested.a}}', state), '1')
})

test('executeWorkflow runs start -> code -> end and reports trace', async () => {
  const result = await executeWorkflow(greetingWorkflow(), { name: 'World' })
  assert.equal(result.status, 'succeeded')
  assert.equal(result.outputs.greeting, 'Hello, World')
  assert.equal(result.outputs.name, 'World')
  assert.deepEqual(result.trace.map((entry) => entry.nodeId), ['start', 'greet', 'end'])
  assert.ok(result.trace.every((entry) => entry.status === 'succeeded'))
})

test('inputs honour defaults, types, required and select validation', async () => {
  const wf = {
    name: 'inputs',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [
        { name: 'missing', type: 'text', required: true },
      ] } },
      { id: 'end', type: 'end', data: { outputs: [] } },
    ],
    edges: [{ source: 'start', target: 'end' }],
  }
  const missing = await executeWorkflow(wf, {})
  assert.equal(missing.status, 'failed')
  assert.match(missing.error, /required/)

  const numeric = {
    name: 'numbers',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [
        { name: 'count', type: 'number', required: true, default: 0 },
        { name: 'flag', type: 'boolean', default: false },
        { name: 'mode', type: 'select', default: 'a', options: ['a', 'b'] },
      ] } },
      { id: 'end', type: 'end', data: { outputs: [
        { name: 'count', value: '{{count}}' },
        { name: 'flag', value: '{{flag}}' },
        { name: 'mode', value: '{{mode}}' },
      ] } },
    ],
    edges: [{ source: 'start', target: 'end' }],
  }
  const ok = await executeWorkflow(numeric, { count: '7', flag: 'true', mode: 'b' })
  assert.equal(ok.status, 'succeeded')
  assert.equal(ok.outputs.count, '7')
  assert.equal(ok.outputs.flag, 'true')
  assert.equal(ok.outputs.mode, 'b')

  const bad = await executeWorkflow(numeric, { count: 'nope' })
  assert.equal(bad.status, 'failed')
  assert.match(bad.error, /must be a number/)

  const badMode = await executeWorkflow(numeric, { count: 1, mode: 'z' })
  assert.equal(badMode.status, 'failed')
  assert.match(badMode.error, /must be one of/)
})

test('if-else selects a branch and skips the inactive one', async () => {
  const wf = {
    name: 'branching',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [{ name: 'age', type: 'number', default: 20 }] } },
      { id: 'branch', type: 'if-else', data: { cases: [
        { id: 'adult', logicalOperator: 'and', conditions: [{ variable: 'age', operator: 'gte', value: 18 }] },
        { id: 'child', logicalOperator: 'and', conditions: [{ variable: 'age', operator: 'lt', value: 18 }] },
      ] } },
      { id: 'adultNode', type: 'code', data: { code: 'return { label: "adult" }' } },
      { id: 'childNode', type: 'code', data: { code: 'return { label: "child" }' } },
      { id: 'end', type: 'end', data: { outputs: [{ name: 'label', value: '{{adultNode.label}}{{childNode.label}}' }] } },
    ],
    edges: [
      { source: 'start', target: 'branch' },
      { source: 'branch', sourceHandle: 'adult', target: 'adultNode' },
      { source: 'branch', sourceHandle: 'child', target: 'childNode' },
      { source: 'adultNode', target: 'end' },
      { source: 'childNode', target: 'end' },
    ],
  }
  assert.deepEqual(validateWorkflow(wf), [])
  const adult = await executeWorkflow(wf, { age: 30 })
  assert.equal(adult.status, 'succeeded')
  assert.equal(adult.outputs.label, 'adult')
  assert.ok(!adult.trace.some((entry) => entry.nodeId === 'childNode'))

  const child = await executeWorkflow(wf, { age: 10 })
  assert.equal(child.status, 'succeeded')
  assert.equal(child.outputs.label, 'child')
  assert.ok(!child.trace.some((entry) => entry.nodeId === 'adultNode'))
})

test('condition evaluation covers unary and string operators', () => {
  const state = { inputs: { text: 'hello world', list: ['a', 'b'], empty: '' }, nodes: {} }
  assert.equal(evaluateCondition({ variable: 'text', operator: 'start_with', value: 'hello' }, state), true)
  assert.equal(evaluateCondition({ variable: 'text', operator: 'end_with', value: 'world' }, state), true)
  assert.equal(evaluateCondition({ variable: 'list', operator: 'contains', value: 'b' }, state), true)
  assert.equal(evaluateCondition({ variable: 'missing', operator: 'is_empty' }, state), true)
  assert.equal(evaluateCondition({ variable: 'text', operator: 'not_exists' }, state), false)
})

test('llm nodes use the injected runtime and resolve prompts', async () => {
  const wf = baseWorkflow({ nodes: [
    { id: 'greet', type: 'llm', data: { provider: 'p', model: 'm', systemPrompt: 'Be brief for {{name}}', prompt: 'Say hi to {{name}}', outputVar: 'text' } },
  ], edges: [{ source: 'greet', target: 'end' }] })
  // baseWorkflow's end references greet.result; switch it to greet.text for this llm workflow.
  wf.nodes.find((node) => node.id === 'end').data.outputs = [
    { name: 'reply', value: '{{greet.text}}' },
    { name: 'sys', value: '{{greet.text}}' },
  ]
  const calls = []
  const result = await executeWorkflow(wf, { name: 'DSH' }, {
    runLlm: async (request) => { calls.push(request); return 'hi DSH' },
  })
  assert.equal(result.status, 'succeeded')
  assert.equal(result.outputs.reply, 'hi DSH')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].prompt, 'System instructions:\nBe brief for DSH\n\nUser request:\nSay hi to DSH')
  assert.equal(calls[0].provider, 'p')
  assert.equal(calls[0].model, 'm')
})

test('llm nodes pass the API repository keyId to the runtime', async () => {
  const wf = baseWorkflow({ nodes: [
    { id: 'greet', type: 'llm', data: { keyId: 'key-1', model: 'model-a', systemPrompt: 'Sys', prompt: 'Hi', outputVar: 'text' } },
  ], edges: [{ source: 'greet', target: 'end' }] })
  wf.nodes.find((node) => node.id === 'end').data.outputs = [
    { name: 'reply', value: '{{greet.text}}' },
  ]
  const calls = []
  const result = await executeWorkflow(wf, {}, {
    runLlm: async (request) => { calls.push(request); return 'repo reply' },
  })
  assert.equal(result.status, 'succeeded')
  assert.equal(result.outputs.reply, 'repo reply')
  assert.equal(calls[0].keyId, 'key-1')
  assert.equal(calls[0].model, 'model-a')
  assert.equal(calls[0].systemPrompt, 'Sys')
  assert.equal(calls[0].userPrompt, 'Hi')
})

test('llm node without runtime fails cleanly', async () => {
  const wf = {
    name: 'llm-no-runtime',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [] } },
      { id: 'greet', type: 'llm', data: { prompt: 'hi' } },
      { id: 'end', type: 'end', data: { outputs: [] } },
    ],
    edges: [{ source: 'start', target: 'greet' }, { source: 'greet', target: 'end' }],
  }
  const result = await executeWorkflow(wf, {})
  assert.equal(result.status, 'failed')
  assert.match(result.error, /LLM runtime is unavailable/)
})

test('code nodes are sandboxed and normalize output', async () => {
  const wf = {
    name: 'code',
    nodes: [
      { id: 'start', type: 'start', data: { variables: [] } },
      { id: 'n1', type: 'code', data: { code: 'return { hasProcess: typeof process !== "undefined", value: 2 + 2 }' } },
      { id: 'n2', type: 'code', data: { code: 'return 7' } },
      { id: 'n3', type: 'code', data: { code: 'return Promise.resolve({ async: true })' } },
      { id: 'end', type: 'end', data: { outputs: [
        { name: 'hasProcess', value: '{{n1.hasProcess}}' },
        { name: 'value', value: '{{n1.value}}' },
        { name: 'seven', value: '{{n2.result}}' },
        { name: 'async', value: '{{n3.async}}' },
      ] } },
    ],
    edges: [
      { source: 'start', target: 'n1' }, { source: 'n1', target: 'n2' },
      { source: 'n2', target: 'n3' }, { source: 'n3', target: 'end' },
    ],
  }
  const result = await executeWorkflow(wf, {})
  assert.equal(result.status, 'succeeded')
  assert.equal(result.outputs.hasProcess, 'false')
  assert.equal(result.outputs.value, '4')
  assert.equal(result.outputs.seven, '7')
  assert.equal(result.outputs.async, 'true')

  const throwing = cloneJson(wf)
  throwing.nodes.find((node) => node.id === 'n1').data.code = 'throw new Error("boom")'
  const failed = await executeWorkflow(throwing, {})
  assert.equal(failed.status, 'failed')
  assert.match(failed.error, /code node error: (Error: )?boom/)
})

test('http-request nodes resolve templates, params, JSON bodies and responses', async () => {
  const server = http.createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ method: req.method, url: req.url, auth: req.headers.authorization ?? null, body }))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const port = server.address().port
    const wf = {
      name: 'http',
      nodes: [
        { id: 'start', type: 'start', data: { variables: [{ name: 'name', type: 'text', default: 'DSH' }] } },
        { id: 'req', type: 'http-request', data: {
          method: 'POST',
          url: `http://127.0.0.1:${port}/echo?fixed=1`,
          headers: { Authorization: 'Bearer {{name}}' },
          params: { q: '{{name}}' },
          body: { hello: '{{name}}' },
        } },
        { id: 'end', type: 'end', data: { outputs: [
          { name: 'status', value: '{{req.status}}' },
          { name: 'method', value: '{{req.json.method}}' },
          { name: 'url', value: '{{req.json.url}}' },
          { name: 'auth', value: '{{req.json.auth}}' },
          { name: 'body', value: '{{req.json.body}}' },
        ] } },
      ],
      edges: [{ source: 'start', target: 'req' }, { source: 'req', target: 'end' }],
    }
    const result = await executeWorkflow(wf, {})
    assert.equal(result.status, 'succeeded')
    assert.equal(result.outputs.status, '200')
    assert.equal(result.outputs.method, 'POST')
    assert.match(result.outputs.url, /\/echo\?fixed=1&q=DSH/)
    assert.equal(result.outputs.auth, 'Bearer DSH')
    assert.match(result.outputs.body, /"hello":"DSH"/)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('execution stops when signal is aborted', async () => {
  const controller = new AbortController()
  controller.abort()
  const result = await executeWorkflow(greetingWorkflow(), { name: 'x' }, { signal: controller.signal })
  assert.equal(result.status, 'failed')
  assert.match(result.error, /cancelled/i)
})
