// Pure Dify-style workflow engine for the dsh-dify-workflow plugin.
// Host-only module: uses node:vm for code nodes and global fetch for HTTP nodes.
// The engine is self-contained so it can be unit-tested outside DSH.
import vm from 'node:vm'

export const VALID_NODE_TYPES = ['start', 'llm', 'code', 'http-request', 'if-else', 'end']

export const VALID_OPERATORS = [
  'is', 'is_not', 'contains', 'not_contains', 'start_with', 'end_with',
  'is_empty', 'is_not_empty', 'gt', 'lt', 'gte', 'lte', 'exists', 'not_exists',
]

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function cloneJson(value) {
  return JSON.parse(JSON.stringify(value))
}

function hasOwn(obj, key) {
  return obj !== null && obj !== undefined && Object.prototype.hasOwnProperty.call(obj, key)
}

export function stringifyValue(value) {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function resolveExpr(expr, state) {
  const raw = String(expr ?? '').trim().replace(/^#+|#+$/g, '')
  const parts = raw.split('.').map((part) => part.trim()).filter(Boolean)
  if (parts.length === 0) return undefined
  const [head, ...rest] = parts
  const inputs = state.inputs ?? {}
  const nodeOutputs = state.nodes ?? {}

  if (head === 'start' || head === 'inputs') {
    let cur = inputs
    for (const key of rest) {
      if (cur === null || cur === undefined) return undefined
      cur = cur[String(key)]
    }
    return cur
  }

  if (hasOwn(nodeOutputs, head)) {
    let cur = nodeOutputs[head]
    for (const key of rest) {
      if (cur === null || cur === undefined) return undefined
      cur = cur[String(key)]
    }
    return cur
  }

  if (hasOwn(inputs, head)) {
    let cur = inputs
    for (const key of [head, ...rest]) {
      if (cur === null || cur === undefined) return undefined
      cur = cur[String(key)]
    }
    return cur
  }

  return undefined
}

/**
 * Template syntax: `{{name}}` (start input), `{{nodeId.field}}`, or the Dify
 * style `{{#nodeId.field#}}`. Unknown variables resolve to an empty string.
 */
export function resolveTemplate(text, state) {
  if (typeof text !== 'string') return text === undefined || text === null ? '' : stringifyValue(text)
  return text.replace(/\{\{\s*#?\s*([^{}]+?)\s*#?\s*\}\}/g, (_match, expr) => {
    const value = resolveExpr(expr, state)
    return stringifyValue(value)
  })
}

function resolveDeep(value, state) {
  if (typeof value === 'string') return resolveTemplate(value, state)
  if (Array.isArray(value)) return value.map((item) => resolveDeep(item, state))
  if (isPlainObject(value)) {
    const out = {}
    for (const [key, item] of Object.entries(value)) out[key] = resolveDeep(item, state)
    return out
  }
  return value
}

function resolveVariableValue(variable, state) {
  const source = String(variable ?? '').trim()
  if (source.includes('{{')) return resolveTemplate(source, state)
  return resolveExpr(source, state)
}

function numericCompare(left, right, op) {
  const a = typeof left === 'number' ? left : Number(stringifyValue(left))
  const b = typeof right === 'number' ? right : Number(stringifyValue(right))
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  if (op === 'gt') return a > b
  if (op === 'lt') return a < b
  if (op === 'gte') return a >= b
  if (op === 'lte') return a <= b
  return false
}

export function evaluateCondition(condition, state) {
  const op = String(condition?.operator ?? 'contains')
  const left = resolveVariableValue(condition?.variable, state)
  const right = condition?.value
  const l = stringifyValue(left)
  const r = stringifyValue(right)
  switch (op) {
    case 'is':
    case 'equals': {
      if (l === r) return true
      if (typeof left === 'number' && Number.isFinite(Number(r))) return left === Number(r)
      return false
    }
    case 'is_not':
    case 'not_equals': {
      if (l !== r) return true
      return false
    }
    case 'contains':
      if (Array.isArray(left)) return left.some((item) => stringifyValue(item) === r)
      return l.includes(r)
    case 'not_contains':
      if (Array.isArray(left)) return !left.some((item) => stringifyValue(item) === r)
      return !l.includes(r)
    case 'start_with':
      return l.startsWith(r)
    case 'end_with':
      return l.endsWith(r)
    case 'is_empty':
      return l.trim() === ''
    case 'is_not_empty':
      return l.trim() !== ''
    case 'gt':
    case 'lt':
    case 'gte':
    case 'lte':
      return numericCompare(left, right, op)
    case 'exists':
      return left !== undefined && left !== null
    case 'not_exists':
      return left === undefined || left === null
    default:
      return false
  }
}

const NODE_ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*$/
const VAR_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*$/

function parseJsonText(value, state) {
  if (value === undefined || value === null || value === '') return undefined
  if (isPlainObject(value)) return resolveDeep(value, state)
  const text = resolveTemplate(String(value), state)
  if (text.trim() === '') return undefined
  return JSON.parse(text)
}

/** Validate a workflow definition and return a list of human-readable errors. */
export function validateWorkflow(workflow) {
  const errors = []
  if (!isPlainObject(workflow)) return ['workflow must be a JSON object']
  if (typeof workflow.name !== 'string' || workflow.name.trim() === '') errors.push('workflow.name is required')

  if (!Array.isArray(workflow.nodes)) {
    errors.push('workflow.nodes must be an array')
    return errors
  }
  const nodes = workflow.nodes
  const edges = Array.isArray(workflow.edges) ? workflow.edges : []
  if (workflow.edges !== undefined && !Array.isArray(workflow.edges)) errors.push('workflow.edges must be an array')
  if (nodes.length === 0) errors.push('workflow.nodes must not be empty')

  const ids = new Map()
  let startCount = 0
  let endCount = 0
  for (const node of nodes) {
    if (!isPlainObject(node)) {
      errors.push('a node must be a JSON object')
      continue
    }
    const id = node.id
    if (typeof id !== 'string' || !NODE_ID_PATTERN.test(id)) {
      errors.push(`node id "${String(id)}" is invalid (use letters, digits, _ or -)`)
    } else if (ids.has(id)) {
      errors.push(`duplicate node id "${id}"`)
    } else {
      ids.set(id, node)
    }
    if (!VALID_NODE_TYPES.includes(node.type)) errors.push(`node "${String(id)}" has unknown type "${String(node.type)}"`)

    const data = node.data ?? {}
    if (node.type === 'start') {
      startCount += 1
      if (data.variables !== undefined) {
        if (!Array.isArray(data.variables)) {
          errors.push(`start node "${id}": variables must be an array`)
        } else {
          const seen = new Set()
          for (const variable of data.variables) {
            if (!isPlainObject(variable) || typeof variable.name !== 'string' || !VAR_NAME_PATTERN.test(variable.name)) {
              errors.push(`start node "${id}": variable name "${String(variable?.name)}" is invalid`)
              continue
            }
            if (seen.has(variable.name)) errors.push(`start node "${id}": duplicate variable "${variable.name}"`)
            seen.add(variable.name)
            if (variable.type !== undefined && !['text', 'paragraph', 'number', 'select', 'boolean'].includes(variable.type)) {
              errors.push(`start node "${id}": variable "${variable.name}" has unknown type "${String(variable.type)}"`)
            }
          }
        }
      }
    } else if (node.type === 'end') {
      endCount += 1
      if (data.outputs !== undefined) {
        if (!Array.isArray(data.outputs)) {
          errors.push(`end node "${id}": outputs must be an array`)
        } else {
          for (const output of data.outputs) {
            if (!isPlainObject(output) || typeof output.name !== 'string' || output.name.trim() === '') {
              errors.push(`end node "${id}": every output needs a name`)
            }
          }
        }
      }
    } else if (node.type === 'llm') {
      if (typeof data.prompt !== 'string' || data.prompt.trim() === '') errors.push(`llm node "${id}": prompt is required`)
    } else if (node.type === 'code') {
      if (typeof data.code !== 'string' || data.code.trim() === '') errors.push(`code node "${id}": code is required`)
      if (data.outputs !== undefined && !Array.isArray(data.outputs)) errors.push(`code node "${id}": outputs must be an array`)
    } else if (node.type === 'http-request') {
      if (typeof data.url !== 'string' || data.url.trim() === '') errors.push(`http-request node "${id}": url is required`)
      if (data.method !== undefined && !['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(String(data.method).toUpperCase())) {
        errors.push(`http-request node "${id}": unknown method "${String(data.method)}"`)
      }
    } else if (node.type === 'if-else') {
      if (!Array.isArray(data.cases) || data.cases.length === 0) {
        errors.push(`if-else node "${id}": at least one case is required`)
      } else {
        const caseIds = new Set()
        for (const [index, item] of data.cases.entries()) {
          if (!isPlainObject(item)) {
            errors.push(`if-else node "${id}": case ${index + 1} must be an object`)
            continue
          }
          const caseId = String(item.id ?? '')
          if (!caseId || caseId === 'else' || !NODE_ID_PATTERN.test(caseId)) {
            errors.push(`if-else node "${id}": case id "${caseId}" is invalid (cannot be "else")`)
          } else if (caseIds.has(caseId)) {
            errors.push(`if-else node "${id}": duplicate case id "${caseId}"`)
          }
          caseIds.add(caseId)
          if (!Array.isArray(item.conditions) || item.conditions.length === 0) {
            errors.push(`if-else node "${id}": case ${caseId || index + 1} needs at least one condition`)
            continue
          }
          for (const condition of item.conditions) {
            if (!isPlainObject(condition) || typeof condition.variable !== 'string' || condition.variable.trim() === '') {
              errors.push(`if-else node "${id}": every condition needs a variable`)
              continue
            }
            if (!VALID_OPERATORS.includes(condition.operator)) {
              errors.push(`if-else node "${id}": unknown operator "${String(condition.operator)}"`)
            }
          }
        }
      }
    }
  }

  if (startCount === 0) errors.push('workflow needs exactly one start node')
  if (startCount > 1) errors.push('workflow can only have one start node')
  if (endCount === 0) errors.push('workflow needs at least one end node')

  const seenEdges = new Set()
  for (const edge of edges) {
    if (!isPlainObject(edge)) {
      errors.push('an edge must be a JSON object')
      continue
    }
    if (typeof edge.source !== 'string' || !ids.has(edge.source)) errors.push(`edge source "${String(edge.source)}" does not exist`)
    if (typeof edge.target !== 'string' || !ids.has(edge.target)) errors.push(`edge target "${String(edge.target)}" does not exist`)
    if (edge.source === edge.target) errors.push(`edge cannot connect node "${String(edge.source)}" to itself`)
    const sourceNode = ids.get(edge.source)
    if (sourceNode && sourceNode.type === 'if-else') {
      const handle = edge.sourceHandle ?? 'else'
      const validHandles = new Set(['else', ...(Array.isArray(sourceNode.data?.cases) ? sourceNode.data.cases.map((item) => String(item?.id ?? '')) : [])])
      if (!validHandles.has(String(handle))) errors.push(`edge from if-else "${edge.source}" has unknown branch "${String(handle)}"`)
    }
    const key = `${edge.source}|${edge.sourceHandle ?? ''}|${edge.target}`
    if (seenEdges.has(key)) errors.push(`duplicate edge ${edge.source} -> ${edge.target}`)
    seenEdges.add(key)
  }

  // Cycle detection with Kahn's algorithm.
  if (errors.length === 0) {
    const indegree = new Map([...ids.keys()].map((id) => [id, 0]))
    const outgoing = new Map([...ids.keys()].map((id) => [id, []]))
    for (const edge of edges) {
      if (!ids.has(edge.source) || !ids.has(edge.target) || edge.source === edge.target) continue
      outgoing.get(edge.source).push(edge.target)
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1)
    }
    const queue = [...indegree.entries()].filter(([, degree]) => degree === 0).map(([id]) => id)
    let processed = 0
    while (queue.length > 0) {
      const id = queue.shift()
      processed += 1
      for (const next of outgoing.get(id) ?? []) {
        const nextDegree = (indegree.get(next) ?? 0) - 1
        indegree.set(next, nextDegree)
        if (nextDegree === 0) queue.push(next)
      }
    }
    if (processed < ids.size) errors.push('workflow contains a cycle; connections must form a DAG')
  }

  return errors
}

function normalizeOutput(value) {
  if (!isPlainObject(value)) return { result: value }
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    throw new Error('code node output must be JSON-serializable')
  }
}

function withTimeout(promise, ms, message) {
  let timer
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
    if (typeof timer.unref === 'function') timer.unref()
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

function parseHeaders(headerData, state) {
  const headers = {}
  let parsed
  if (isPlainObject(headerData)) {
    parsed = headerData
  } else if (typeof headerData === 'string' && headerData.trim() !== '') {
    const templates = resolveTemplate(headerData, state)
    try {
      parsed = JSON.parse(templates)
    } catch {
      parsed = {}
      for (const line of templates.split(/\r?\n/)) {
        const index = line.indexOf(':')
        if (index > 0) parsed[line.slice(0, index).trim()] = line.slice(index + 1).trim()
      }
    }
  } else {
    parsed = {}
  }
  if (isPlainObject(parsed)) {
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') headers[key] = value.includes('{{') ? resolveTemplate(value, state) : value
      else if (value !== undefined && value !== null) headers[key] = stringifyValue(value)
    }
  }
  return headers
}

/**
 * Execute a workflow.
 * @param {object} workflow
 * @param {object} rawInputs start-variable values
 * @param {{ runLlm?: (req: object) => Promise<string> | string, signal?: AbortSignal, log?: (...args: any[]) => void }} runtime
 * @returns {Promise<{ status: 'succeeded' | 'failed', outputs: object, trace: object[], error?: string, ms: number }>}
 */
export async function executeWorkflow(workflow, rawInputs = {}, runtime = {}) {
  const startedAt = Date.now()
  const trace = []
  const errors = validateWorkflow(workflow)
  if (errors.length > 0) {
    return { status: 'failed', outputs: {}, trace, error: `Workflow validation failed: ${errors.join('; ')}`, ms: Date.now() - startedAt }
  }

  const nodes = workflow.nodes
  const edges = Array.isArray(workflow.edges) ? workflow.edges : []
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const startNode = nodes.find((node) => node.type === 'start')
  const variables = Array.isArray(startNode?.data?.variables) ? startNode.data.variables : []

  let inputs = {}
  try {
    const supplied = isPlainObject(rawInputs) ? rawInputs : {}
    for (const variable of variables) {
      const name = variable.name
      let value = hasOwn(supplied, name) ? supplied[name] : (variable.default ?? '')
      if (value === undefined || value === null) value = ''
      if (variable.type === 'number') {
        if (value === '' && !variable.required) {
          value = 0
        } else {
          const numeric = Number(value)
          if (!Number.isFinite(numeric) || (typeof value === 'string' && value.trim() === '')) throw new Error(`input "${name}" must be a number`)
          value = numeric
        }
      } else if (variable.type === 'boolean') {
        value = typeof value === 'boolean' ? value : (String(value).toLowerCase() === 'true' || value === 1 || value === '1' || value === 'on')
      } else if (variable.type === 'select') {
        value = stringifyValue(value)
        if (Array.isArray(variable.options) && variable.options.length > 0 && value !== '' && !variable.options.map((item) => String(item)).includes(value)) {
          throw new Error(`input "${name}" must be one of: ${variable.options.join(', ')}`)
        }
      } else {
        value = stringifyValue(value)
      }
      if (variable.required && (typeof value === 'string' ? value.trim() === '' : value === undefined || value === null)) {
        throw new Error(`input "${name}" is required`)
      }
      inputs[name] = value
    }
  } catch (error) {
    return { status: 'failed', outputs: {}, trace, error: error instanceof Error ? error.message : String(error), ms: Date.now() - startedAt }
  }

  const nodeOutputs = {}
  const state = { inputs, nodes: nodeOutputs }
  const outgoing = new Map(nodes.map((node) => [node.id, []]))
  for (const edge of edges) {
    if (outgoing.has(edge.source) && byId.has(edge.target)) outgoing.get(edge.source).push(edge)
  }

  const indegree = new Map(nodes.map((node) => [node.id, 0]))
  for (const edge of edges) {
    if (indegree.has(edge.target)) indegree.set(edge.target, indegree.get(edge.target) + 1)
  }
  const order = []
  const queue = [...indegree.entries()].filter(([, degree]) => degree === 0).map(([id]) => id)
  while (queue.length > 0) {
    const id = queue.shift()
    order.push(id)
    for (const edge of outgoing.get(id) ?? []) {
      const nextDegree = (indegree.get(edge.target) ?? 0) - 1
      indegree.set(edge.target, nextDegree)
      if (nextDegree === 0) queue.push(edge.target)
    }
  }
  if (order.length !== nodes.length) {
    return { status: 'failed', outputs: {}, trace, error: 'Workflow contains a cycle', ms: Date.now() - startedAt }
  }

  const active = new Set([startNode.id])
  const finalOutputs = {}
  let endReached = false

  const fail = (message) => ({ status: 'failed', outputs: finalOutputs, trace, error: message, ms: Date.now() - startedAt })

  for (const id of order) {
    if (!active.has(id)) continue
    const node = byId.get(id)
    const data = isPlainObject(node.data) ? node.data : {}
    const entry = { nodeId: id, type: node.type, title: node.title || data.title || id, status: 'succeeded', ms: 0 }
    const nodeStarted = Date.now()
    try {
      if (runtime.signal?.aborted) throw new Error('Workflow cancelled')
      switch (node.type) {
        case 'start':
        case 'end':
        case 'llm':
        case 'code':
        case 'http-request':
        case 'if-else':
          break
        default:
          throw new Error(`unknown node type "${node.type}"`)
      }

      if (node.type === 'start') {
        nodeOutputs[id] = { ...inputs }
        entry.output = { ...inputs }
      } else if (node.type === 'llm') {
        if (typeof runtime.runLlm !== 'function') throw new Error('LLM runtime is unavailable')
        const systemPrompt = resolveTemplate(String(data.systemPrompt ?? ''), state)
        const prompt = resolveTemplate(String(data.prompt ?? ''), state)
        if (prompt.trim() === '' && systemPrompt.trim() === '') throw new Error('prompt is empty after resolving variables')
        const fullPrompt = systemPrompt ? `System instructions:\n${systemPrompt}\n\nUser request:\n${prompt}` : prompt
        const response = await runtime.runLlm({
          nodeId: id, systemPrompt, prompt: fullPrompt, userPrompt: prompt,
          provider: data.provider ? String(data.provider) : undefined,
          model: data.model ? String(data.model) : undefined,
          keyId: data.keyId ? String(data.keyId) : undefined,
          signal: runtime.signal,
        })
        if (runtime.signal?.aborted) throw new Error('Workflow cancelled')
        const text = typeof response === 'string' ? response : response === undefined || response === null ? '' : stringifyValue(response)
        const key = typeof data.outputVar === 'string' && data.outputVar.trim() !== '' ? data.outputVar.trim() : 'text'
        nodeOutputs[id] = { [key]: text }
        entry.output = nodeOutputs[id]
      } else if (node.type === 'code') {
        const code = String(data.code ?? '')
        if (code.trim() === '') throw new Error('code is empty')
        const sandbox = {
          inputs, nodes: nodeOutputs, JSON, Math, Date,
          console: {
            log: (...args) => runtime.log?.(...args),
            warn: (...args) => runtime.log?.(...args),
            error: (...args) => runtime.log?.(...args),
          },
        }
        let value
        try {
          value = vm.runInNewContext(`(function () {\n${code}\n})()`, sandbox, { timeout: 5000 })
        } catch (error) {
          throw new Error(`code node error: ${error instanceof Error ? error.message : String(error)}`)
        }
        if (value && typeof value.then === 'function') {
          value = await withTimeout(value, 15000, 'code node timed out after 15000ms')
        }
        if (runtime.signal?.aborted) throw new Error('Workflow cancelled')
        nodeOutputs[id] = normalizeOutput(value)
        entry.output = nodeOutputs[id]
      } else if (node.type === 'http-request') {
        const rawUrl = resolveTemplate(String(data.url ?? ''), state).trim()
        if (!/^https?:\/\//i.test(rawUrl)) throw new Error('url must start with http:// or https://')
        const method = String(data.method ?? 'GET').toUpperCase()
        const headers = parseHeaders(data.headers, state)
        const params = parseJsonText(data.params, state)
        let url = rawUrl
        if (isPlainObject(params) && Object.keys(params).length > 0) {
          const parsedUrl = new URL(url)
          for (const [key, value] of Object.entries(params)) parsedUrl.searchParams.set(key, stringifyValue(value))
          url = parsedUrl.toString()
        }
        let body
        if (!['GET', 'HEAD'].includes(method)) {
          const rawBody = data.body === undefined || data.body === null ? ''
            : (typeof data.body === 'string' ? resolveTemplate(data.body, state) : stringifyValue(resolveDeep(data.body, state)))
          if (rawBody !== '') {
            body = rawBody
            const hasContentType = Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')
            if (!hasContentType && isPlainObject(data.body)) headers['Content-Type'] = 'application/json'
          }
        }
        const requestedTimeout = Number(data.timeoutMs ?? data.timeout ?? 30000)
        const timeoutMs = Number.isFinite(requestedTimeout) ? Math.min(300000, Math.max(1000, requestedTimeout)) : 30000
        const signals = [AbortSignal.timeout(timeoutMs)]
        if (runtime.signal) signals.push(runtime.signal)
        const response = await fetch(url, { method, headers, body, signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0] })
        const text = await response.text()
        let json
        if (text !== '') {
          try {
            json = JSON.parse(text)
          } catch {
            json = undefined
          }
        }
        const output = { status: response.status, body: text }
        if (json !== undefined) output.json = json
        nodeOutputs[id] = output
        entry.output = output
      } else if (node.type === 'if-else') {
        const cases = Array.isArray(data.cases) ? data.cases : []
        let selected = 'else'
        for (const item of cases) {
          const conditions = Array.isArray(item.conditions) ? item.conditions : []
          if (conditions.length === 0) continue
          const results = conditions.map((condition) => evaluateCondition(condition, state))
          const matched = item.logicalOperator === 'or' ? results.some(Boolean) : results.every(Boolean)
          if (matched) {
            selected = String(item.id)
            break
          }
        }
        nodeOutputs[id] = { selected }
        entry.output = nodeOutputs[id]
      } else if (node.type === 'end') {
        endReached = true
        const produced = {}
        const outputs = Array.isArray(data.outputs) ? data.outputs : []
        for (const output of outputs) {
          const name = String(output?.name ?? '').trim()
          if (name === '') continue
          produced[name] = resolveTemplate(output?.value === undefined || output?.value === null ? '' : String(output.value), state)
        }
        Object.assign(finalOutputs, produced)
        entry.output = produced
      }
      entry.ms = Date.now() - nodeStarted
    } catch (error) {
      entry.status = 'failed'
      entry.ms = Date.now() - nodeStarted
      entry.error = error instanceof Error ? error.message : String(error)
      trace.push(entry)
      return fail(entry.error)
    }
    trace.push(entry)

    for (const edge of outgoing.get(id) ?? []) {
      if (node.type === 'if-else') {
        const handle = edge.sourceHandle === undefined || edge.sourceHandle === null ? 'else' : String(edge.sourceHandle)
        if (handle !== nodeOutputs[id].selected) continue
      }
      active.add(edge.target)
    }
  }

  if (!endReached) return fail('No end node was reached')
  return { status: 'succeeded', outputs: finalOutputs, trace, ms: Date.now() - startedAt }
}
