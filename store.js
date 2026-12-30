// JSON persistence for workflow definitions, stored in the active DSH profile:
//   <profileDir>/dify-workflows/workflows.json
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function profileDir() {
  if (process.env.DSH_PROFILE_DIR) return process.env.DSH_PROFILE_DIR
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'profiles', 'desktop')
}

export function dataDir() {
  return path.join(profileDir(), 'dify-workflows')
}

export function storeFile() {
  return path.join(dataDir(), 'workflows.json')
}

export function newWorkflowId() {
  return `wf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function sampleWorkflow() {
  return {
    id: 'sample-greeting',
    name: '示例：问候工作流',
    description: '接收一个主题，由 LLM 节点生成中文介绍，并在结束节点输出。',
    nodes: [
      {
        id: 'start', type: 'start', title: '开始', x: 60, y: 180,
        data: {
          variables: [
            { name: 'topic', type: 'text', required: true, default: 'Dify 工作流' },
          ],
        },
      },
      {
        id: 'llm1', type: 'llm', title: 'LLM 生成', x: 340, y: 170,
        data: {
          provider: '', model: '', outputVar: 'text',
          systemPrompt: '你是一名简洁、准确的技术写作助手。',
          prompt: '请用中文、不超过三句话，向用户介绍“{{topic}}”。',
        },
      },
      {
        id: 'end', type: 'end', title: '结束', x: 640, y: 180,
        data: {
          outputs: [{ name: 'result', value: '{{llm1.text}}' }],
        },
      },
    ],
    edges: [
      { id: 'e-start-llm1', source: 'start', sourceHandle: 'source', target: 'llm1' },
      { id: 'e-llm1-end', source: 'llm1', sourceHandle: 'source', target: 'end' },
    ],
  }
}

function emptyStore() {
  return { version: 1, workflows: [] }
}

function writeStore(store) {
  const dir = dataDir()
  fs.mkdirSync(dir, { recursive: true })
  const file = storeFile()
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), 'utf8')
  try {
    fs.renameSync(temp, file)
  } catch {
    fs.writeFileSync(file, JSON.stringify(store, null, 2), 'utf8')
    try { fs.unlinkSync(temp) } catch { /* ignore */ }
  }
}

function readStore() {
  const file = storeFile()
  if (!fs.existsSync(file)) {
    const seeded = { version: 1, workflows: [sampleWorkflow()] }
    writeStore(seeded)
    return seeded
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.workflows)) {
      throw new Error('invalid workflow store shape')
    }
    return { version: 1, workflows: parsed.workflows.filter((item) => item && typeof item === 'object') }
  } catch {
    // Preserve the unreadable file for inspection, then start from an empty store.
    try {
      fs.renameSync(file, `${file}.corrupt-${Date.now()}`)
    } catch { /* ignore */ }
    const fresh = emptyStore()
    writeStore(fresh)
    return fresh
  }
}

export function listWorkflows() {
  return readStore().workflows
}

export function getWorkflow(id) {
  return readStore().workflows.find((workflow) => workflow.id === id)
}

export function saveWorkflow(workflow) {
  const store = readStore()
  const now = new Date().toISOString()
  const saved = { ...workflow }
  if (typeof saved.id !== 'string' || saved.id.trim() === '') saved.id = newWorkflowId()
  const index = store.workflows.findIndex((item) => item.id === saved.id)
  if (index >= 0) {
    saved.createdAt = store.workflows[index].createdAt ?? now
    saved.updatedAt = now
    store.workflows[index] = saved
  } else {
    saved.createdAt = saved.createdAt ?? now
    saved.updatedAt = now
    store.workflows.push(saved)
  }
  writeStore(store)
  return saved
}

export function deleteWorkflow(id) {
  const store = readStore()
  const next = store.workflows.filter((item) => item.id !== id)
  const deleted = next.length !== store.workflows.length
  if (deleted) {
    store.workflows = next
    writeStore(store)
  }
  return deleted
}
