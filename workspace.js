// Workspace helpers for importing local code files into workflows.
// Every path is resolved and confined to the allowed workspace of a session.
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'

export const WORKSPACE_READ_LIMIT_BYTES = 512 * 1024
export const WORKSPACE_LIST_LIMIT = 500
const SKIPPED_ENTRIES = new Set(['.git', 'node_modules'])

function workspaceError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

export function isInsideRoot(root, candidate) {
  const relative = path.relative(root, candidate)
  if (relative === '') return true
  if (path.isAbsolute(relative)) return false
  return relative !== '..' && !relative.startsWith('..' + path.sep)
}

function canonicalRoot(root) {
  if (typeof root !== 'string' || root === '') {
    throw workspaceError('no-workspace', 'No allowed workspace is available for this session')
  }
  let real
  try {
    real = realpathSync.native(root)
  } catch {
    throw workspaceError('no-workspace', 'The allowed workspace directory does not exist')
  }
  let info
  try {
    info = statSync(real)
  } catch {
    throw workspaceError('no-workspace', 'The allowed workspace directory is not readable')
  }
  if (!info.isDirectory()) {
    throw workspaceError('no-workspace', 'The allowed workspace is not a directory')
  }
  return real
}

export function resolveWorkspaceTarget(root, relativePath) {
  const rootReal = canonicalRoot(root)
  const raw = relativePath === undefined || relativePath === null ? '' : String(relativePath)
  if (raw.includes('\0')) throw workspaceError('invalid-path', 'Path contains an invalid character')
  const absolute = raw === '' || raw === '.' ? rootReal : path.resolve(rootReal, raw)
  if (!isInsideRoot(rootReal, absolute)) {
    throw workspaceError('forbidden', 'Path is outside the allowed workspace')
  }
  let real
  try {
    real = realpathSync.native(absolute)
  } catch {
    throw workspaceError('not-found', `Path "${raw || '.'}" does not exist in the allowed workspace`)
  }
  if (!isInsideRoot(rootReal, real)) {
    throw workspaceError('forbidden', 'Path resolves outside the allowed workspace')
  }
  const relative = path.relative(rootReal, real).split(path.sep).join('/')
  return { absolute: real, relative, root: rootReal }
}

export function listWorkspace(root, relativePath) {
  const { absolute, relative, root: rootReal } = resolveWorkspaceTarget(root, relativePath)
  let info
  try {
    info = statSync(absolute)
  } catch {
    throw workspaceError('not-found', `Path "${relative || '.'}" does not exist in the allowed workspace`)
  }
  if (!info.isDirectory()) {
    throw workspaceError('not-directory', `"${relative || '.'}" is not a directory`)
  }
  let dirents
  try {
    dirents = readdirSync(absolute, { withFileTypes: true })
  } catch {
    throw workspaceError('forbidden', `"${relative || '.'}" cannot be read`)
  }
  const entries = []
  let truncated = false
  for (const dirent of dirents) {
    if (SKIPPED_ENTRIES.has(dirent.name)) continue
    const child = path.join(absolute, dirent.name)
    let childReal
    try {
      childReal = realpathSync.native(child)
    } catch {
      continue
    }
    if (!isInsideRoot(rootReal, childReal)) continue
    let childInfo
    try {
      childInfo = statSync(childReal)
    } catch {
      continue
    }
    const type = childInfo.isDirectory() ? 'directory' : childInfo.isFile() ? 'file' : null
    if (!type) continue
    if (entries.length >= WORKSPACE_LIST_LIMIT) {
      truncated = true
      break
    }
    entries.push({
      name: dirent.name,
      path: path.relative(rootReal, childReal).split(path.sep).join('/'),
      type,
      ...(type === 'file' ? { size: childInfo.size } : {}),
    })
  }
  entries.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })
  return {
    root: path.basename(rootReal) || rootReal,
    path: relative,
    entries,
    truncated,
  }
}

export function readWorkspaceFile(root, relativePath) {
  const { absolute, relative } = resolveWorkspaceTarget(root, relativePath)
  if (relative === '') throw workspaceError('not-file', 'Select a file, not the workspace root')
  let info
  try {
    info = statSync(absolute)
  } catch {
    throw workspaceError('not-found', `Path "${relative}" does not exist in the allowed workspace`)
  }
  if (!info.isFile()) throw workspaceError('not-file', `"${relative}" is not a file`)
  if (info.size > WORKSPACE_READ_LIMIT_BYTES) {
    throw workspaceError('too-large', `"${relative}" exceeds the ${WORKSPACE_READ_LIMIT_BYTES} byte import limit`)
  }
  let buffer
  try {
    buffer = readFileSync(absolute)
  } catch {
    throw workspaceError('forbidden', `"${relative}" cannot be read`)
  }
  if (buffer.includes(0)) throw workspaceError('binary', `"${relative}" looks like a binary file`)
  let content = buffer.toString('utf8')
  if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1)
  return {
    path: relative,
    name: path.basename(absolute),
    content,
    bytes: buffer.length,
  }
}

// Resolve the allowed workspace root for a DSH session from its header cwd,
// configured workspace registry, or the sandbox policy.
export function resolveWorkspaceRoot(ctx, sessionId) {
  const sid = typeof sessionId === 'string' ? sessionId : ''
  if (sid === '') return undefined
  let root = ''
  const get = (name) => {
    try {
      return typeof ctx?.get === 'function' ? ctx.get(name) : undefined
    } catch {
      return undefined
    }
  }
  try {
    const agents = get('agents')
    const agent = agents && typeof agents.get === 'function' ? agents.get(sid) : undefined
    const header = agent && agent.session ? agent.session.header : undefined
    if (header && typeof header.cwd === 'string') root = header.cwd
  } catch {
    root = ''
  }
  if (!root) {
    try {
      const registry = get('workspaceRegistry')
      const workspaces = registry && typeof registry.list === 'function' ? registry.list() : []
      const match = Array.isArray(workspaces)
        ? workspaces.find((workspace) => workspace && Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sid))
        : undefined
      if (match && typeof match.path === 'string') root = match.path
    } catch {
      root = ''
    }
  }
  if (!root) {
    try {
      const policy = get('sandboxPolicy') || ctx?.sandboxPolicy
      if (policy && typeof policy.workspaceRoot === 'string') root = policy.workspaceRoot
    } catch {
      root = ''
    }
  }
  if (!root) return undefined
  try {
    return canonicalRoot(root)
  } catch {
    return undefined
  }
}
