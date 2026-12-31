// Host half of dsh-dify-workflow: agent tool, /dify command, and RPC for the UI.
import { readFileSync } from 'node:fs'
import {
  VALID_OPERATORS,
  executeWorkflow,
  validateWorkflow,
  cloneJson,
} from './engine.js'
import {
  deleteWorkflow,
  getWorkflow,
  listWorkflows,
  saveWorkflow,
  storeFile,
} from './store.js'
import {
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
} from './repository.js'
import {
  listWorkspace,
  readWorkspaceFile,
  resolveWorkspaceRoot,
} from './workspace.js'

const RPC_PREFIX = 'dify-workflow/'
const RPC_ENDPOINTS = [
  'list', 'catalog', 'get', 'save', 'delete', 'validate', 'run',
  'repo/list', 'repo/save', 'repo/delete', 'repo/refresh', 'repo/available', 'repo/add-model',
  'workspace/list', 'workspace/read',
]
const RPC_CATALOG_TTL_MS = 60_000
const OPERATOR_LIST = VALID_OPERATORS.join(', ')
const PLUGIN_VERSION = (() => {
  try {
    const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
    if (typeof manifest.version === 'string' && manifest.version !== '') return manifest.version
  } catch { /* fall through */ }
  return '0.0.0'
})()

const WORKFLOW_FORMAT_DOC = `A workflow is a DAG JSON object:
{ "id"?: string, "name": string, "description"?: string,
  "nodes": [{ "id": string, "type": "start"|"llm"|"code"|"http-request"|"if-else"|"end",
              "title"?: string, "x"?: number, "y"?: number, "data": {...} }],
  "edges": [{ "id"?: string, "source": nodeId, "sourceHandle"?: string, "target": nodeId }] }
Node data:
- start: { "variables": [{ "name", "type"?: "text"|"paragraph"|"number"|"select"|"boolean", "required"?: boolean, "default"?: any, "options"?: string[] }] }
- llm: { "keyId"?: string, "provider"?: string, "model"?: string, "systemPrompt"?: string, "prompt": string, "outputVar"?: string }  ("keyId" selects an API key from the repository and calls that provider directly; "provider" selects a DSH provider; default output field is "text")
- code: { "code": string, "outputs"?: string[] }  (synchronous JS function body; receives "inputs" and "nodes"; must return an object)
- http-request: { "method"?: string, "url": string, "headers"?: object|JSON string, "params"?: object|JSON string, "body"?: string|object, "timeoutMs"?: number }
- if-else: { "cases": [{ "id": string, "logicalOperator"?: "and"|"or", "conditions": [{ "variable": string, "operator": string, "value"?: any }] }] }
  Outgoing edges use the case id as sourceHandle; the fallback branch uses sourceHandle "else".
- end: { "outputs": [{ "name": string, "value": string }] }
Templates in prompts/urls/bodies/end outputs: {{inputName}}, {{nodeId.field}}, or {{#nodeId.field#}}.
Condition operators: ${OPERATOR_LIST}.
Workflows are stored in the DSH profile (${storeFile()}). API keys are stored in the key repository (${repoFile()}); use the repository RPC/UI to add keys and model lists.`

function workflowHelp() {
  return `dify: run and manage Dify-style workflows.\n\nUsage:\n  /dify list\n  /dify show <workflowId>\n  /dify validate <workflowId>\n  /dify run <workflowId> [inputsJson]\n\nExample:\n  /dify run sample-greeting {"topic":"DSH"}\n`
}

function formatRunResult(workflow, result) {
  const lines = []
  lines.push(`Workflow: ${workflow.name ?? '(unnamed)'}${workflow.id ? ` [${workflow.id}]` : ''}`)
  lines.push(`Status: ${result.status}`)
  if (result.error) lines.push(`Error: ${result.error}`)
  lines.push('Outputs:')
  lines.push(JSON.stringify(result.outputs ?? {}, null, 2))
  lines.push('Trace:')
  const trace = Array.isArray(result.trace) ? result.trace : []
  if (trace.length === 0) lines.push('(no nodes executed)')
  for (const entry of trace) {
    lines.push(`- ${entry.title} [${entry.type}] ${entry.status} (${entry.ms}ms)${entry.error ? ` — ${entry.error}` : ''}`)
  }
  if (typeof result.ms === 'number') lines.push(`Total: ${result.ms}ms`)
  return lines.join('\n')
}

function makeRunLlm(ctx, parent, signal) {
  return async ({ nodeId, prompt, systemPrompt, userPrompt, provider, model, keyId }) => {
    if (keyId) {
      const entry = getRepoEntry(String(keyId))
      if (!entry) throw new Error(`API key "${String(keyId)}" was not found in the repository`)
      if (!model) throw new Error(`LLM node "${nodeId}" has no model selected for API key "${entry.name}"`)
      return await chatWithRepoEntry(entry, {
        model: String(model),
        systemPrompt: systemPrompt ?? '',
        userPrompt: userPrompt ?? prompt ?? '',
        signal,
      })
    }
    const engine = ctx.get('workflowEngine')
    if (!engine || typeof engine.start !== 'function') {
      throw new Error('workflowEngine service is unavailable; LLM nodes cannot run')
    }
    const options = { label: `dify-llm:${nodeId}` }
    const subagentProvider = ctx.get('subagents')?.providerFor?.() ?? undefined
    void subagentProvider
    if (provider && model) {
      options.provider = provider
      options.model = model
    }
    const run = engine.start({
      script: 'return await agent(args.prompt, args.options)',
      meta: { name: 'dify-llm', description: 'Dify-style workflow LLM node' },
      args: { prompt, options },
      parent,
      ...(signal ? { signal } : {}),
    })
    try {
      const result = await run.result
      if (result.stopReason !== 'completed') {
        throw new Error(result.error || `LLM node stopped with reason "${result.stopReason}"`)
      }
      const value = result.value
      if (typeof value === 'string') return value
      return value === undefined || value === null ? '' : JSON.stringify(value)
    } finally {
      try { await run.dispose() } catch { /* ignore */ }
    }
  }
}

async function runWorkflow(ctx, workflow, inputs, parent, signal) {
  if (!parent) throw new Error('No agent session is available to run the workflow')
  const runtime = {
    runLlm: makeRunLlm(ctx, parent, signal),
    signal,
    log: () => {},
  }
  const definition = cloneJson(workflow)
  return executeWorkflow(definition, inputs && typeof inputs === 'object' ? inputs : {}, runtime)
}

function makeCatalog(ctx) {
  let cache = { at: 0, value: null }
  return async () => {
    if (cache.value && Date.now() - cache.at < RPC_CATALOG_TTL_MS) return cache.value
    const llm = ctx.get('llm')
    const providers = []
    if (llm && typeof llm.listProviders === 'function') {
      let rawProviders = []
      try { rawProviders = llm.listProviders() ?? [] } catch { rawProviders = [] }
      for (const raw of rawProviders) {
        if (!raw || typeof raw !== 'object') continue
        const id = raw.id ?? raw.provider ?? raw.name
        if (typeof id !== 'string' || id === '') continue
        const name = raw.name ?? raw.displayName ?? raw.label ?? id
        let models = []
        try {
          if (typeof llm.listModels === 'function') {
            const rawModels = await llm.listModels(id)
            models = (Array.isArray(rawModels) ? rawModels : [])
              .map((m) => (m && typeof m === 'object' ? {
                id: String(m.id ?? m.model ?? m.name ?? ''),
                name: String(m.name ?? m.displayName ?? m.label ?? m.id ?? m.model ?? ''),
              } : null))
              .filter((m) => m && m.id !== '')
          }
        } catch { models = [] }
        providers.push({ id, name: String(name), models })
      }
    }
    cache = { at: Date.now(), value: { providers } }
    return cache.value
  }
}

const TOOL_PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'get', 'run', 'validate'],
      description: 'list stored workflows; get one definition; validate a definition; run a workflow',
    },
    workflowId: { type: 'string', description: 'Stored workflow id for get/validate/run' },
    workflow: { type: 'object', description: 'Inline workflow definition for validate/run (overrides workflowId)' },
    inputs: { type: 'object', description: 'Start-node input values when action is "run"' },
  },
  required: ['action'],
  additionalProperties: false,
}

const TOOL_DESCRIPTION = `Run and manage Dify-style workflows (persisted in the DSH profile) as a DAG of start, llm, code, http-request, if-else and end nodes. Use action "list" to discover stored workflows, "get" to read one, "validate" to check a definition, and "run" to execute one with inputs. ${WORKFLOW_FORMAT_DOC}`

export const name = 'dify-workflow'
export const inject = ['tools', 'commands']

export function apply(ctx) {
  const catalog = makeCatalog(ctx)

  // ---- Agent tool ---------------------------------------------------------
  ctx.tools.register({
    name: 'dify_workflow',
    description: TOOL_DESCRIPTION,
    parameters: TOOL_PARAMETERS,
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: typeof value === 'string' ? value : String(value ?? '') }],
    },
    async execute(args, exec) {
      if (!args || typeof args !== 'object') throw new Error('dify_workflow requires an object argument')
      const action = String(args.action ?? '')
      if (action === 'list') {
        const items = listWorkflows().map((wf) => ({
          id: wf.id, name: wf.name ?? '', description: wf.description ?? '', nodeCount: wf.nodes?.length ?? 0,
        }))
        return JSON.stringify(items, null, 2)
      }
      if (action === 'get') {
        const id = String(args.workflowId ?? '')
        const workflow = getWorkflow(id)
        if (!workflow) throw new Error(`Workflow "${id}" was not found`)
        return JSON.stringify(workflow, null, 2)
      }
      if (action === 'validate') {
        const workflow = args.workflow ?? (args.workflowId ? getWorkflow(String(args.workflowId)) : undefined)
        if (!workflow) throw new Error('validate needs an inline "workflow" or a stored "workflowId"')
        const errors = validateWorkflow(workflow)
        return JSON.stringify({ ok: errors.length === 0, errors }, null, 2)
      }
      if (action === 'run') {
        const workflow = args.workflow ?? (args.workflowId ? getWorkflow(String(args.workflowId)) : undefined)
        if (!workflow) throw new Error('run needs an inline "workflow" or a stored "workflowId"')
        if (!exec.agent) throw new Error('run requires an owning agent session')
        const result = await runWorkflow(ctx, workflow, args.inputs, exec.agent, exec.signal)
        const text = formatRunResult(workflow, result)
        if (result.status !== 'succeeded') throw new Error(text)
        return text
      }
      throw new Error(`Unknown action "${action}". Expected list, get, validate or run.`)
    },
  })

  // ---- Session command ----------------------------------------------------
  ctx.commands.register({
    name: 'dify',
    description: 'Run and manage Dify-style workflows',
    input: { hint: '<run|list|show|validate> ...' },
    async handler(invocation) {
      try {
        const raw = String(invocation.rawInput ?? '').trim()
        if (raw === '') return { kind: 'success', text: workflowHelp() }
        const space = raw.indexOf(' ')
        const sub = (space === -1 ? raw : raw.slice(0, space)).toLowerCase()
        const rest = space === -1 ? '' : raw.slice(space + 1).trim()
        if (sub === 'list') {
          const items = listWorkflows()
          if (items.length === 0) return { kind: 'success', text: 'No workflows yet. Open the workflow panel to create one.' }
          const text = items.map((wf) => `- ${wf.id}: ${wf.name ?? ''}${wf.description ? ` — ${wf.description}` : ''}`).join('\n')
          return { kind: 'success', text }
        }
        if (sub === 'show' || sub === 'get') {
          const id = rest.split(/\s+/)[0]
          const workflow = id ? getWorkflow(id) : undefined
          if (!workflow) return { kind: 'error', text: `Workflow "${id ?? ''}" was not found` }
          return { kind: 'success', text: JSON.stringify(workflow, null, 2) }
        }
        if (sub === 'validate') {
          const id = rest.split(/\s+/)[0]
          const workflow = id ? getWorkflow(id) : undefined
          if (!workflow) return { kind: 'error', text: `Workflow "${id ?? ''}" was not found` }
          const errors = validateWorkflow(workflow)
          return { kind: errors.length === 0 ? 'success' : 'error', text: errors.length === 0 ? `Workflow "${workflow.name ?? id}" is valid` : errors.join('\n') }
        }
        if (sub === 'run') {
          const match = /^(\S+)(?:\s+([\s\S]*))?$/.exec(rest)
          if (!match) return { kind: 'error', text: 'Usage: /dify run <workflowId> [inputsJson]' }
          const id = match[1]
          const workflow = getWorkflow(id)
          if (!workflow) return { kind: 'error', text: `Workflow "${id}" was not found` }
          let inputs = {}
          const rawInputs = (match[2] ?? '').trim()
          if (rawInputs !== '') {
            try {
              const parsed = JSON.parse(rawInputs)
              if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('inputs must be a JSON object')
              inputs = parsed
            } catch (error) {
              return { kind: 'error', text: `Invalid inputs JSON: ${error instanceof Error ? error.message : String(error)}` }
            }
          }
          if (!invocation.agent) return { kind: 'error', text: 'No agent session is available to run the workflow' }
          const result = await runWorkflow(ctx, workflow, inputs, invocation.agent, invocation.signal)
          return { kind: result.status === 'succeeded' ? 'success' : 'error', text: formatRunResult(workflow, result) }
        }
        return { kind: 'error', text: `Unknown subcommand "${sub}".\n\n${workflowHelp()}` }
      } catch (error) {
        return { kind: 'error', text: error instanceof Error ? error.message : String(error) }
      }
    },
  })

  // ---- Client RPC routes (authenticated /api exact routes) -----------------
  const ok = (value) => ({ ok: true, value })
  const fail = (code, message, details = {}) => ({ ok: false, error: { code, message, details } })
  const WORKSPACE_ERROR_CODES = new Set([
    'no-workspace', 'invalid-path', 'forbidden', 'not-found',
    'not-directory', 'not-file', 'too-large', 'binary',
  ])
  const workspaceFailure = (error) => {
    const code = error && typeof error.code === 'string' && WORKSPACE_ERROR_CODES.has(error.code)
      ? error.code
      : 'workspace-error'
    return fail(code, error instanceof Error ? error.message : String(error))
  }
  const rpcHandler = async (endpoint, payload, signal) => {
    try {
      const data = payload && typeof payload === 'object' ? payload : {}
      switch (endpoint) {
        case 'list':
          return ok({ version: PLUGIN_VERSION, workflows: listWorkflows() })
        case 'catalog':
          return ok({ version: PLUGIN_VERSION, ...(await catalog()) })
        case 'get': {
          const workflow = getWorkflow(String(data.id ?? ''))
          if (!workflow) return fail('not-found', `Workflow "${String(data.id ?? '')}" was not found`)
          return ok({ workflow })
        }
        case 'save': {
          const workflow = data.workflow
          if (!workflow || typeof workflow !== 'object') return fail('invalid-payload', 'workflow is required')
          const errors = validateWorkflow(workflow)
          if (errors.length > 0) return fail('invalid-workflow', errors.join('; '), { errors })
          return ok({ workflow: saveWorkflow(workflow) })
        }
        case 'delete': {
          const deleted = deleteWorkflow(String(data.id ?? ''))
          return ok({ deleted })
        }
        case 'validate': {
          const errors = validateWorkflow(data.workflow)
          return ok({ errors })
        }
        case 'run': {
          const workflow = data.workflow && typeof data.workflow === 'object'
            ? data.workflow
            : (data.workflowId ? getWorkflow(String(data.workflowId)) : undefined)
          if (!workflow) return fail('not-found', 'run needs an inline "workflow" or a stored "workflowId"')
          const sessionId = typeof data.sessionId === 'string' ? data.sessionId : ''
          const agents = ctx.get('agents')
          const agent = sessionId && agents && typeof agents.get === 'function' ? agents.get(sessionId) : undefined
          if (!agent) return fail('no-session', 'No active agent session is available to run this workflow')
          const inputs = data.inputs && typeof data.inputs === 'object' ? data.inputs : {}
          const result = await runWorkflow(ctx, workflow, inputs, agent, signal)
          return ok({ result })
        }
        case 'repo/list':
          return ok({ entries: listRepoEntries().map(publicRepoEntry) })
        case 'repo/save': {
          const entry = data.entry && typeof data.entry === 'object' ? data.entry : data
          return ok({ entry: publicRepoEntry(saveRepoEntry(entry)) })
        }
        case 'repo/delete':
          return ok({ deleted: deleteRepoEntry(String(data.id ?? '')) })
        case 'repo/refresh':
          return ok({ entry: publicRepoEntry(await refreshRepoModels(String(data.id ?? ''), signal)) })
        case 'repo/available': {
          const models = await fetchRepoModels(String(data.id ?? ''), signal)
          return ok({ models })
        }
        case 'repo/add-model': {
          const modelId = String(data.modelId ?? '').trim()
          return ok({ entry: publicRepoEntry(await addRepoModel(String(data.id ?? ''), modelId, signal)) })
        }
        case 'workspace/list': {
          const root = resolveWorkspaceRoot(ctx, String(data.sessionId ?? ''))
          if (!root) return fail('no-workspace', 'No allowed workspace is available for this session')
          try {
            return ok(listWorkspace(root, typeof data.path === 'string' ? data.path : ''))
          } catch (error) {
            return workspaceFailure(error)
          }
        }
        case 'workspace/read': {
          const root = resolveWorkspaceRoot(ctx, String(data.sessionId ?? ''))
          if (!root) return fail('no-workspace', 'No allowed workspace is available for this session')
          try {
            return ok(readWorkspaceFile(root, typeof data.path === 'string' ? data.path : ''))
          } catch (error) {
            return workspaceFailure(error)
          }
        }
        default:
          return fail('unknown-endpoint', `Unknown endpoint "${endpoint}"`)
      }
    } catch (error) {
      return fail('internal-error', error instanceof Error ? error.message : String(error))
    }
  }
  // The browser's connection.rpc.call('/api', 'dify-workflow/<endpoint>', payload)
  // reaches exact fetch routes mounted under the shared, authenticated /api channel.
  function makeRpcRoute(endpoint) {
    const method = RPC_PREFIX + endpoint
    return {
      path: '/api/' + method,
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        const mediaType = (request.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase()
        if (mediaType !== 'application/json') return new Response('expected JSON', { status: 415 })
        let envelope
        try {
          envelope = await request.json()
        } catch {
          return new Response('expected JSON', { status: 400 })
        }
        if (!envelope || envelope.type !== 'client-request' || typeof envelope.rpcId !== 'string' || envelope.method !== method) {
          return new Response('invalid envelope', { status: 400 })
        }
        let result
        try {
          result = await rpcHandler(endpoint, envelope.payload, request.signal)
        } catch (error) {
          result = fail('internal-error', error instanceof Error ? error.message : String(error))
        }
        return Response.json({ type: 'server-response', rpcId: envelope.rpcId, result })
      },
    }
  }

  const registerRpcRoutes = (host) => {
    const connection = host && typeof host.get === 'function' ? host.get('connection') : host?.connection
    if (!connection || !connection.fetch || typeof connection.fetch.register !== 'function') {
      console.error('[dify-workflow] connection.fetch.register is unavailable; UI RPC routes were not installed')
      return
    }
    for (const endpoint of RPC_ENDPOINTS) {
      const route = makeRpcRoute(endpoint)
      const mount = () => connection.fetch.register(route)
      try {
        if (typeof host.effect === 'function') host.effect(mount, `dify-workflow: ${route.path}`)
        else mount()
      } catch (error) {
        console.error(`[dify-workflow] failed to register RPC route ${route.path}:`, error)
      }
    }
  }
  if (typeof ctx.inject === 'function') ctx.inject(['connection'], registerRpcRoutes)
  else registerRpcRoutes(ctx)
}
