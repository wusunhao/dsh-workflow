// API key "repository" and provider calls for LLM nodes that reference stored keys.
//   <profileDir>/dify-workflows/repository.json
// Raw API keys never leave the host process: RPC responses only carry a masked hint.
import fs from 'node:fs'
import path from 'node:path'
import { dataDir } from './store.js'

const DEFAULT_TIMEOUT_MS = 20_000
const CHAT_TIMEOUT_MS = 120_000

export function repoFile() {
  return path.join(dataDir(), 'repository.json')
}

export function normalizeProtocol(protocol) {
  return protocol === 'anthropic' ? 'anthropic' : 'openai'
}

export function maskApiKey(key) {
  const value = String(key ?? '')
  if (value === '') return ''
  if (value.length <= 8) return '••••' + value.slice(-2)
  return '••••' + value.slice(-4)
}

function newEntryId() {
  return `key-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function emptyRepo() {
  return { version: 1, entries: [] }
}

function sanitizeModels(models) {
  const out = []
  const seen = new Set()
  for (const raw of Array.isArray(models) ? models : []) {
    let id = ''
    let name = ''
    if (typeof raw === 'string') {
      id = raw.trim()
      name = id
    } else if (raw && typeof raw === 'object') {
      id = String(raw.id ?? raw.model ?? '').trim()
      name = String((raw.name ?? raw.displayName ?? raw.display_name ?? raw.label ?? id) || '').trim()
    }
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    out.push({ id, name: name || id })
  }
  return out
}

function writeRepo(store) {
  const dir = dataDir()
  fs.mkdirSync(dir, { recursive: true })
  const file = repoFile()
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`
  const text = JSON.stringify(store, null, 2)
  const options = { encoding: 'utf8', mode: 0o600 }
  fs.writeFileSync(temp, text, options)
  try {
    fs.renameSync(temp, file)
  } catch {
    fs.writeFileSync(file, text, options)
    try { fs.unlinkSync(temp) } catch { /* ignore */ }
  }
}

function readRepo() {
  const file = repoFile()
  if (!fs.existsSync(file)) return emptyRepo()
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.entries)) {
      throw new Error('invalid repository store shape')
    }
    return { version: 1, entries: parsed.entries.filter((item) => item && typeof item === 'object') }
  } catch {
    try {
      fs.renameSync(file, `${file}.corrupt-${Date.now()}`)
    } catch { /* ignore */ }
    const fresh = emptyRepo()
    writeRepo(fresh)
    return fresh
  }
}

export function listRepoEntries() {
  return readRepo().entries
}

export function getRepoEntry(id) {
  return readRepo().entries.find((entry) => entry.id === id)
}

export function publicRepoEntry(entry) {
  return {
    id: entry.id,
    name: entry.name || '',
    protocol: normalizeProtocol(entry.protocol),
    baseUrl: entry.baseUrl || '',
    keyHint: maskApiKey(entry.apiKey),
    models: sanitizeModels(entry.models),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

export function saveRepoEntry(input) {
  if (!input || typeof input !== 'object') throw new Error('API Key 配置无效')
  const store = readRepo()
  const now = new Date().toISOString()
  const existingIndex = typeof input.id === 'string' && input.id !== ''
    ? store.entries.findIndex((entry) => entry.id === input.id)
    : -1
  const existing = existingIndex >= 0 ? store.entries[existingIndex] : null

  const name = String(input.name ?? existing?.name ?? '').trim()
  if (name === '') throw new Error('请填写名称')
  const baseUrl = String(input.baseUrl ?? existing?.baseUrl ?? '').trim()
  if (baseUrl === '') throw new Error('请填写 Base URL')
  if (!/^https?:\/\//i.test(baseUrl)) throw new Error('Base URL 必须以 http:// 或 https:// 开头')
  const apiKey = typeof input.apiKey === 'string' && input.apiKey.trim() !== ''
    ? input.apiKey.trim()
    : (existing?.apiKey ?? '')
  if (apiKey === '') throw new Error('请填写 API Key')

  const entry = {
    id: existing?.id ?? newEntryId(),
    name,
    protocol: normalizeProtocol(input.protocol ?? existing?.protocol),
    baseUrl,
    apiKey,
    models: input.models !== undefined ? sanitizeModels(input.models) : sanitizeModels(existing?.models),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  if (existingIndex >= 0) store.entries[existingIndex] = entry
  else store.entries.push(entry)
  writeRepo(store)
  return entry
}

export function deleteRepoEntry(id) {
  const store = readRepo()
  const next = store.entries.filter((entry) => entry.id !== id)
  const deleted = next.length !== store.entries.length
  if (deleted) {
    store.entries = next
    writeRepo(store)
  }
  return deleted
}

function apiBaseUrl(entry) {
  let base = String(entry.baseUrl || '').trim().replace(/\/+$/, '')
  base = base.replace(/\/(chat\/completions|messages|models)$/i, '')
  return base
}

function timeoutSignal(signal, ms) {
  const timeout = AbortSignal.timeout(ms)
  if (!signal) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : timeout
}

function authHeaders(entry, extra) {
  if (normalizeProtocol(entry.protocol) === 'anthropic') {
    return Object.assign({ 'x-api-key': entry.apiKey, 'anthropic-version': '2023-06-01' }, extra)
  }
  return Object.assign({ Authorization: `Bearer ${entry.apiKey}` }, extra)
}

async function readError(response) {
  try {
    const text = await response.text()
    if (text === '') return `HTTP ${response.status}`
    try {
      const data = JSON.parse(text)
      const message = data?.error?.message || data?.message || (typeof data?.error === 'string' ? data.error : '')
      if (message) return `${message} (HTTP ${response.status})`
    } catch { /* not JSON */ }
    return `${text.slice(0, 300)} (HTTP ${response.status})`
  } catch {
    return `HTTP ${response.status}`
  }
}

export async function fetchModelsForEntry(entry, signal) {
  const url = `${apiBaseUrl(entry)}/models`
  let response
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: authHeaders(entry, { accept: 'application/json' }),
      signal: timeoutSignal(signal, DEFAULT_TIMEOUT_MS),
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw new Error('请求模型列表已取消或超时')
    throw new Error(`请求模型列表失败: ${error && error.message ? error.message : String(error)}`)
  }
  if (!response.ok) throw new Error(`获取模型列表失败: ${await readError(response)}`)
  let data
  try { data = await response.json() } catch { throw new Error('模型列表响应不是有效 JSON') }
  const rawList = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : (Array.isArray(data) ? data : null))
  if (!rawList) throw new Error('模型列表响应缺少 data 数组')
  return sanitizeModels(rawList)
}

export async function fetchRepoModels(id, signal) {
  const entry = getRepoEntry(id)
  if (!entry) throw new Error(`未找到 API Key "${id}"`)
  return fetchModelsForEntry(entry, signal)
}

export async function refreshRepoModels(id, signal) {
  const store = readRepo()
  const index = store.entries.findIndex((entry) => entry.id === id)
  if (index < 0) throw new Error(`未找到 API Key "${id}"`)
  const entry = store.entries[index]
  const models = await fetchModelsForEntry(entry, signal)
  const updated = { ...entry, models, updatedAt: new Date().toISOString() }
  store.entries[index] = updated
  writeRepo(store)
  return updated
}

export async function addRepoModel(id, modelId, signal) {
  const wanted = String(modelId ?? '').trim()
  if (wanted === '') throw new Error('请填写模型 ID')
  const store = readRepo()
  const index = store.entries.findIndex((entry) => entry.id === id)
  if (index < 0) throw new Error(`未找到 API Key "${id}"`)
  const entry = store.entries[index]
  const models = await fetchModelsForEntry(entry, signal)
  const found = models.find((model) => model.id === wanted)
  if (!found) throw new Error(`该 API 未提供模型 "${wanted}"`)
  const updated = {
    ...entry,
    models: sanitizeModels([...(entry.models || []), found]),
    updatedAt: new Date().toISOString(),
  }
  store.entries[index] = updated
  writeRepo(store)
  return updated
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (typeof part === 'string') return part
      return part && typeof part.text === 'string' ? part.text : ''
    }).join('')
  }
  return ''
}

export async function chatWithRepoEntry(entry, { model, systemPrompt, userPrompt, signal }) {
  const protocol = normalizeProtocol(entry.protocol)
  const base = apiBaseUrl(entry)
  const modelId = String(model ?? '').trim()
  if (modelId === '') throw new Error('LLM 节点尚未选择模型')
  const system = String(systemPrompt ?? '').trim()
  const user = String(userPrompt ?? '').trim()
  let url
  let headers
  let body
  if (protocol === 'anthropic') {
    url = `${base}/messages`
    headers = authHeaders(entry, { 'content-type': 'application/json', accept: 'application/json' })
    body = { model: modelId, max_tokens: 4096, messages: [{ role: 'user', content: user }] }
    if (system !== '') body.system = system
  } else {
    url = `${base}/chat/completions`
    headers = authHeaders(entry, { 'content-type': 'application/json', accept: 'application/json' })
    const messages = []
    if (system !== '') messages.push({ role: 'system', content: system })
    messages.push({ role: 'user', content: user })
    body = { model: modelId, messages, stream: false }
  }

  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeoutSignal(signal, CHAT_TIMEOUT_MS),
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw new Error('模型请求已取消或超时')
    throw new Error(`模型请求失败: ${error && error.message ? error.message : String(error)}`)
  }
  if (!response.ok) throw new Error(`模型请求失败: ${await readError(response)}`)
  let data
  try { data = await response.json() } catch { throw new Error('模型响应不是有效 JSON') }

  let text = ''
  if (protocol === 'anthropic') {
    text = contentText(data?.content)
  } else {
    const choice = data?.choices?.[0]
    text = contentText(choice?.message?.content)
    if (text === '' && typeof choice?.text === 'string') text = choice.text
  }
  return text
}
