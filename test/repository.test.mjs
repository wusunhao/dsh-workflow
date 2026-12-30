import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-workflow-repo-'))
process.env.DSH_PROFILE_DIR = tempRoot

const {
  addRepoModel,
  chatWithRepoEntry,
  deleteRepoEntry,
  fetchRepoModels,
  getRepoEntry,
  listRepoEntries,
  publicRepoEntry,
  refreshRepoModels,
  repoFile,
  saveRepoEntry,
} = await import('../repository.js')

after(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true })
})

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({ server, url: `http://127.0.0.1:${address.port}/v1` })
    })
  })
}

function closeServer(server) {
  return new Promise((resolve) => server.close(() => resolve()))
}

test('API key repository stores keys and only exposes masked hints', () => {
  const saved = saveRepoEntry({
    name: 'Test key',
    protocol: 'openai',
    baseUrl: 'https://api.example.com/v1',
    apiKey: 'sk-secret-123456',
    models: [{ id: 'm1' }, 'm2'],
  })
  assert.equal(saved.models.length, 2)
  const pub = publicRepoEntry(saved)
  assert.equal(pub.keyHint, '••••3456')
  assert.equal(JSON.stringify(pub).includes('sk-secret-123456'), false)
  const onDisk = JSON.parse(fs.readFileSync(repoFile(), 'utf8'))
  assert.equal(onDisk.entries.find((entry) => entry.id === saved.id).apiKey, 'sk-secret-123456')

  const kept = saveRepoEntry({
    id: saved.id, name: 'Renamed', protocol: 'openai',
    baseUrl: 'https://api.example.com/v1', apiKey: '', models: [{ id: 'm2' }],
  })
  assert.equal(getRepoEntry(saved.id).apiKey, 'sk-secret-123456')
  assert.equal(kept.name, 'Renamed')
  assert.equal(listRepoEntries().length, 1)
  assert.equal(deleteRepoEntry(saved.id), true)
  assert.equal(deleteRepoEntry(saved.id), false)
  assert.equal(listRepoEntries().length, 0)
})

test('repository models are fetched and added through the provider API', async () => {
  const seen = []
  const { server, url } = await startServer((req, res) => {
    if (req.method === 'GET' && req.url === '/v1/models') {
      seen.push({ authorization: req.headers.authorization })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ data: [{ id: 'model-a' }, { id: 'model-b', name: 'Model B' }] }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  let saved
  try {
    saved = saveRepoEntry({ name: 'Mock', protocol: 'openai', baseUrl: url, apiKey: 'sk-test-key' })
    const available = await fetchRepoModels(saved.id)
    assert.deepEqual(available.map((model) => model.id), ['model-a', 'model-b'])
    assert.equal(seen[0].authorization, 'Bearer sk-test-key')

    const refreshed = await refreshRepoModels(saved.id)
    assert.equal(refreshed.models.length, 2)
    const added = await addRepoModel(saved.id, 'model-b')
    assert.equal(added.models.filter((model) => model.id === 'model-b').length, 1)
    await assert.rejects(() => addRepoModel(saved.id, 'model-missing'), /未提供模型/)
  } finally {
    if (saved) deleteRepoEntry(saved.id)
    await closeServer(server)
  }
})

test('LLM calls use the repository key and map OpenAI-compatible responses', async () => {
  let captured
  const { server, url } = await startServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/v1/chat/completions') {
      let body = ''
      for await (const chunk of req) body += chunk
      captured = { authorization: req.headers.authorization, body: JSON.parse(body) }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hello from mock' } }] }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  let saved
  try {
    saved = saveRepoEntry({ name: 'ChatMock', protocol: 'openai', baseUrl: url, apiKey: 'sk-chat', models: [{ id: 'model-a' }] })
    const text = await chatWithRepoEntry(getRepoEntry(saved.id), {
      model: 'model-a', systemPrompt: 'Be brief', userPrompt: 'Hi',
    })
    assert.equal(text, 'hello from mock')
    assert.equal(captured.authorization, 'Bearer sk-chat')
    assert.equal(captured.body.model, 'model-a')
    assert.deepEqual(captured.body.messages, [
      { role: 'system', content: 'Be brief' },
      { role: 'user', content: 'Hi' },
    ])
  } finally {
    if (saved) deleteRepoEntry(saved.id)
    await closeServer(server)
  }
})

test('Anthropic protocol uses /messages, x-api-key and content blocks', async () => {
  let captured
  const { server, url } = await startServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/v1/messages') {
      let body = ''
      for await (const chunk of req) body += chunk
      captured = {
        apiKey: req.headers['x-api-key'],
        version: req.headers['anthropic-version'],
        body: JSON.parse(body),
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ content: [{ type: 'text', text: 'anthropic reply' }] }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  let saved
  try {
    saved = saveRepoEntry({ name: 'AnthropicMock', protocol: 'anthropic', baseUrl: url, apiKey: 'sk-ant', models: [{ id: 'claude-like' }] })
    const text = await chatWithRepoEntry(getRepoEntry(saved.id), {
      model: 'claude-like', systemPrompt: 'System!', userPrompt: 'Question',
    })
    assert.equal(text, 'anthropic reply')
    assert.equal(captured.apiKey, 'sk-ant')
    assert.equal(captured.version, '2023-06-01')
    assert.equal(captured.body.model, 'claude-like')
    assert.equal(captured.body.system, 'System!')
    assert.deepEqual(captured.body.messages, [{ role: 'user', content: 'Question' }])
  } finally {
    if (saved) deleteRepoEntry(saved.id)
    await closeServer(server)
  }
})
