// Client half of dsh-dify-workflow: a Dify-style workflow studio opened from
// the session header and rendered in the shell overlay slot.
window.__ModuleLoader__.load({
  id: 'dsh-dify-workflow',
  factory: function factory(require) {
    var module = { exports: {} }
    var exports = module.exports
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement

    const NS = 'dify-workflow'
    const CHANNEL = '/api'
    const RPC_PREFIX = 'dify-workflow/'
    const NODE_W = 200
    const OPERATORS = [
      'is', 'is_not', 'contains', 'not_contains', 'start_with', 'end_with',
      'is_empty', 'is_not_empty', 'gt', 'lt', 'gte', 'lte', 'exists', 'not_exists',
    ]
    const UNARY = new Set(['is_empty', 'is_not_empty', 'exists', 'not_exists'])
    const VAR_TYPES = ['text', 'paragraph', 'number', 'select', 'boolean']
    const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
    const NODE_TYPES = ['start', 'llm', 'code', 'http-request', 'if-else', 'end']

    const zh = {
      title: 'Dify 工作流', open: '工作流', close: '关闭', fullscreen: '全屏', exitFullscreen: '退出全屏',
      fullscreenFailed: '无法进入全屏：{message}', fullscreenUnsupported: '当前环境不支持全屏',
      dragHint: '拖动标题栏移动窗口，双击还原居中；点击“全屏”可覆盖整窗（含系统窗口按钮）',
      workflows: '工作流列表', new: '新建', import: '导入', export: '导出', delete: '删除',
      save: '保存', saved: '已保存', unsaved: '未保存', validate: '校验', valid: '校验通过',
      run: '运行', running: '运行中…', addNode: '添加节点', loading: '加载中…',
      loadFailed: '加载失败', saveFailed: '保存失败', runFailed: '运行失败',
      rpcUnavailable: '工作流服务不可用（RPC 未连接）',
      noSession: '请从会话顶部的工作流按钮打开面板后再运行',
      name: '工作流名称', inspector: '节点设置', noNodeSelected: '点击画布上的节点进行编辑',
      nodeId: '节点 ID', nodeTitle: '标题', deleteNode: '删除节点',
      deleteNodeConfirm: '确定删除节点 "{id}"？', discardConfirm: '当前修改尚未保存，确定放弃？',
      deleteConfirm: '确定删除工作流 "{name}"？', importOk: '已导入，记得保存', importInvalid: '导入的文件不是有效的工作流 JSON',
      inputs: '输入 (JSON)', inputsHint: '输入为 JSON 对象；模板写法 {{输入名}} 或 {{nodeId.字段}}',
      fillDefaults: '填入默认值', result: '运行结果', outputs: '输出', trace: '执行轨迹', clear: '清空结果',
      noWorkflowHint: '还没有工作流，点击“新建”创建一个',
      addVariable: '添加变量', varName: '变量名', varType: '类型', varRequired: '必填', varDefault: '默认值', varOptions: '选项（逗号分隔）',
      addOutput: '添加输出', outputName: '输出名', outputValue: '值 / 模板',
      addCase: '添加分支', caseId: '分支 ID', logic: '组合方式', and: '全部满足', or: '任一满足',
      conditions: '条件', addCondition: '添加条件', condVariable: '变量', condOperator: '运算符', condValue: '值',
      prompt: '提示词', systemPrompt: '系统提示词', provider: '模型提供方', model: '模型', inherit: '继承当前会话模型',
      repoOpen: 'API 仓库', repoBack: '返回工作流', repoTitle: 'API Key 仓库',
      repoHint: '统一管理提供方 API Key 与模型；LLM 节点会按仓库里的 Key 列出可选模型。',
      repoStoredAt: 'Key 只保存在本机 DSH 配置目录，界面只显示掩码，不会回传完整 Key。',
      repoNewKey: '新增 Key', repoEditKey: '编辑', repoDeleteKey: '删除 Key',
      repoDeleteConfirm: '确定删除 API Key "{name}"？',
      repoName: '名称', repoProtocol: '协议', repoBaseUrl: 'Base URL', repoApiKey: 'API Key',
      repoApiKeyKeep: '已保存（{hint}），留空保持不变', repoApiKeyPlaceholder: 'sk-...',
      repoShowKey: '显示', repoHideKey: '隐藏',
      repoModels: '模型', repoModelsEmpty: '还没有模型，保存后点击“从 API 获取模型”',
      repoFetchModels: '从 API 获取模型', repoRefreshModels: '刷新模型',
      repoNoEntries: '仓库中还没有 API Key，点击“新增 Key”添加一个',
      repoSave: '保存', repoSaveAndFetch: '保存并获取模型', repoCancel: '取消',
      repoModelId: '模型 ID', repoAdd: '添加', repoRemove: '移除', repoSaved: '已保存',
      repoFetched: '已从 API 获取 {count} 个模型',
      repoKeyRequired: '请填写 API Key', repoNameRequired: '请填写名称', repoBaseUrlRequired: '请填写 Base URL',
      repoKeyHint: 'Key: {hint}', repoProtocolOpenai: 'OpenAI 兼容', repoProtocolAnthropic: 'Anthropic',
      repoEditTitle: '编辑 Key', repoNewTitle: '新增 Key',
      repoFetchFailed: '获取模型失败', repoDeleteFailed: '删除失败',
      repoMissingKey: '所选 API Key 已不在仓库中',
      providerRepoGroup: '仓库', providerDshGroup: 'DSH',
      addModelViaApi: '＋ 以 API 形式加入新模型…', addModelTitle: '以 API 形式加入新模型',
      addModelHint: '输入模型 ID，通过该 Key 的 API 检索确认后加入仓库。',
      addModelFetch: '从 API 检索模型', addModelConfirm: '确认加入', addModelAvailable: 'API 返回的模型',
      addModelAdded: '已加入模型 "{model}"', addModelFailed: '加入模型失败', addModelIdPlaceholder: '如 gpt-4o-mini',
      addModelSearching: '检索中…',
      outputVar: '输出字段名', templateHint: '模板: {{输入名}} 或 {{nodeId.字段}}',
      code: '代码（return 一个对象）', codeHint: '可用变量: inputs, nodes, JSON, Math, Date；同步函数体，需 return 一个对象。',
      workspaceImport: '导入代码文件', workspacePickTitle: '从允许工作区导入代码',
      workspaceRoot: '当前工作区', workspaceUp: '上一级', workspaceRefresh: '刷新',
      workspaceEmpty: '此目录下没有文件', workspaceTruncated: '目录内容过多，仅显示前 {count} 项',
      workspaceSelectFile: '点击文件即可导入', workspaceCancel: '取消', workspaceImporting: '读取中…',
      workspaceImported: '已导入 {name}', workspaceFromFile: '从工作区导入', workspaceSource: '来源',
      workspaceHint: '仅可导入当前会话允许工作区内的文本代码文件（≤ 512 KB）。',
      workspaceImportFailed: '导入失败', workspaceAsNode: '导入为代码节点',
      url: 'URL', method: '方法', headers: '请求头 (JSON)', params: '查询参数 (JSON)', body: '请求体', timeout: '超时 (ms)',
      inputPort: '输入端口', outputPort: '输出端口', remove: '移除',
      'type.start': '开始', 'type.llm': 'LLM', 'type.code': '代码',
      'type.http-request': 'HTTP 请求', 'type.if-else': '条件分支', 'type.end': '结束',
      connectHint: '点击右侧输出端口，再点击目标节点左侧输入端口来连线；点击连线可删除',
      connecting: '连线中… 点击目标节点左侧输入端口（Esc 取消）',
      badInputs: '输入不是有效的 JSON 对象', inputsObject: '输入必须是 JSON 对象',
      noResult: '点击“运行”查看结果',
      unsavedNew: '新工作流（未保存）', defaultName: '未命名工作流',
      ok: '成功', failed: '失败', runtime: '耗时',
    }

    const en = {
      title: 'Dify workflows', open: 'Workflows', close: 'Close', fullscreen: 'Fullscreen', exitFullscreen: 'Exit fullscreen',
      fullscreenFailed: 'Cannot enter fullscreen: {message}', fullscreenUnsupported: 'Fullscreen is not available here',
      dragHint: 'Drag the title bar to move the window; double-click to re-center; use Fullscreen to cover the whole window',
      workflows: 'Workflows', new: 'New', import: 'Import', export: 'Export', delete: 'Delete',
      save: 'Save', saved: 'Saved', unsaved: 'Unsaved', validate: 'Validate', valid: 'Valid',
      run: 'Run', running: 'Running…', addNode: 'Add node', loading: 'Loading…',
      loadFailed: 'Failed to load', saveFailed: 'Save failed', runFailed: 'Run failed',
      rpcUnavailable: 'Workflow service unavailable (RPC not connected)',
      noSession: 'Open the panel from the workflow button in a session header to run',
      name: 'Workflow name', inspector: 'Node settings', noNodeSelected: 'Select a node on the canvas to edit it',
      nodeId: 'Node ID', nodeTitle: 'Title', deleteNode: 'Delete node',
      deleteNodeConfirm: 'Delete node "{id}"?', discardConfirm: 'You have unsaved changes. Discard them?',
      deleteConfirm: 'Delete workflow "{name}"?', importOk: 'Imported — remember to save', importInvalid: 'The imported file is not valid workflow JSON',
      inputs: 'Inputs (JSON)', inputsHint: 'Inputs are a JSON object; templates: {{input}} or {{nodeId.field}}',
      fillDefaults: 'Fill defaults', result: 'Result', outputs: 'Outputs', trace: 'Trace', clear: 'Clear result',
      noWorkflowHint: 'No workflows yet. Click "New" to create one.',
      addVariable: 'Add variable', varName: 'Name', varType: 'Type', varRequired: 'Required', varDefault: 'Default', varOptions: 'Options (comma separated)',
      addOutput: 'Add output', outputName: 'Name', outputValue: 'Value / template',
      addCase: 'Add case', caseId: 'Case ID', logic: 'Combine', and: 'All (and)', or: 'Any (or)',
      conditions: 'Conditions', addCondition: 'Add condition', condVariable: 'Variable', condOperator: 'Operator', condValue: 'Value',
      prompt: 'Prompt', systemPrompt: 'System prompt', provider: 'Provider', model: 'Model', inherit: 'Inherit session model',
      repoOpen: 'API repository', repoBack: 'Back to workflows', repoTitle: 'API key repository',
      repoHint: 'Manage provider API keys and models; the LLM node lists models from keys stored here.',
      repoStoredAt: 'Keys stay in the local DSH profile. The UI only shows a masked hint and never receives the full key.',
      repoNewKey: 'Add key', repoEditKey: 'Edit', repoDeleteKey: 'Delete key',
      repoDeleteConfirm: 'Delete API key "{name}"?',
      repoName: 'Name', repoProtocol: 'Protocol', repoBaseUrl: 'Base URL', repoApiKey: 'API key',
      repoApiKeyKeep: 'Saved ({hint}); leave blank to keep it', repoApiKeyPlaceholder: 'sk-...',
      repoShowKey: 'Show', repoHideKey: 'Hide',
      repoModels: 'Models', repoModelsEmpty: 'No models yet. Save, then click "Fetch models from API".',
      repoFetchModels: 'Fetch models from API', repoRefreshModels: 'Refresh models',
      repoNoEntries: 'No API keys yet. Click "Add key" to create one.',
      repoSave: 'Save', repoSaveAndFetch: 'Save and fetch models', repoCancel: 'Cancel',
      repoModelId: 'Model id', repoAdd: 'Add', repoRemove: 'Remove', repoSaved: 'Saved',
      repoFetched: 'Fetched {count} models from the API',
      repoKeyRequired: 'Enter an API key', repoNameRequired: 'Enter a name', repoBaseUrlRequired: 'Enter a base URL',
      repoKeyHint: 'Key: {hint}', repoProtocolOpenai: 'OpenAI compatible', repoProtocolAnthropic: 'Anthropic',
      repoEditTitle: 'Edit key', repoNewTitle: 'Add key',
      repoFetchFailed: 'Failed to fetch models', repoDeleteFailed: 'Delete failed',
      repoMissingKey: 'The selected API key is no longer in the repository',
      providerRepoGroup: 'Repository', providerDshGroup: 'DSH',
      addModelViaApi: '＋ Add a new model via API…', addModelTitle: 'Add a new model via API',
      addModelHint: 'Enter a model id; it is checked against the API of this key before being added.',
      addModelFetch: 'Fetch models from API', addModelConfirm: 'Add model', addModelAvailable: 'Models returned by the API',
      addModelAdded: 'Added model "{model}"', addModelFailed: 'Failed to add model', addModelIdPlaceholder: 'e.g. gpt-4o-mini',
      addModelSearching: 'Searching…',
      outputVar: 'Output field', templateHint: 'Templates: {{input}} or {{nodeId.field}}',
      code: 'Code (return an object)', codeHint: 'Available: inputs, nodes, JSON, Math, Date; synchronous function body; return an object.',
      workspaceImport: 'Import code file', workspacePickTitle: 'Import code from allowed workspace',
      workspaceRoot: 'Workspace', workspaceUp: 'Up', workspaceRefresh: 'Refresh',
      workspaceEmpty: 'No files in this folder', workspaceTruncated: 'Too many entries; showing the first {count}',
      workspaceSelectFile: 'Click a file to import', workspaceCancel: 'Cancel', workspaceImporting: 'Reading…',
      workspaceImported: 'Imported {name}', workspaceFromFile: 'Import from workspace', workspaceSource: 'Source',
      workspaceHint: 'Only text code files inside the allowed workspace of this session can be imported (max 512 KB).',
      workspaceImportFailed: 'Import failed', workspaceAsNode: 'Import as code node',
      url: 'URL', method: 'Method', headers: 'Headers (JSON)', params: 'Query params (JSON)', body: 'Body', timeout: 'Timeout (ms)',
      inputPort: 'Input port', outputPort: 'Output port', remove: 'Remove',
      'type.start': 'Start', 'type.llm': 'LLM', 'type.code': 'Code',
      'type.http-request': 'HTTP request', 'type.if-else': 'If/else', 'type.end': 'End',
      connectHint: 'Click a right output port, then a target node\'s left input port to connect; click an edge to delete it',
      connecting: 'Connecting… click a target node\'s left input port (Esc cancels)',
      badInputs: 'Inputs are not a valid JSON object', inputsObject: 'Inputs must be a JSON object',
      noResult: 'Click "Run" to see the result',
      unsavedNew: 'New workflow (unsaved)', defaultName: 'Untitled workflow',
      ok: 'Succeeded', failed: 'Failed', runtime: 'Duration',
    }

    // ---- shared UI store (header button <-> overlay) -----------------------
    let ui = { open: false, sessionId: '' }
    const uiListeners = new Set()
    function setUi(patch) {
      ui = Object.assign({}, ui, patch)
      for (const listener of uiListeners) listener()
    }
    const uiStore = {
      get: () => ui,
      subscribe: (listener) => {
        uiListeners.add(listener)
        return () => { uiListeners.delete(listener) }
      },
    }
    function useStore(store) {
      if (typeof React.useSyncExternalStore === 'function') {
        return React.useSyncExternalStore(store.subscribe, store.get)
      }
      const [value, setValue] = React.useState(store.get)
      React.useEffect(() => {
        const unsub = store.subscribe(() => setValue(store.get()))
        setValue(store.get())
        return unsub
      }, [store])
      return value
    }

    // ---- runtime bridge (set in apply) -------------------------------------
    let runtime = { ctx: null, t: (k) => k }
    function fmt(t, key, params) {
      let text = t(key)
      if (params) {
        for (const name of Object.keys(params)) {
          text = text.split('{' + name + '}').join(String(params[name]))
        }
      }
      return text
    }
    async function callRpc(endpoint, payload, signal) {
      const ctx = runtime.ctx
      const connection = ctx && typeof ctx.get === 'function' ? ctx.get('connection') : undefined
      const rpc = connection && connection.rpc
      if (!rpc || typeof rpc.call !== 'function') {
        throw new Error(fmt(runtime.t, 'rpcUnavailable'))
      }
      const result = await rpc.call(CHANNEL, RPC_PREFIX + endpoint, payload || {}, signal)
      if (!result || result.ok !== true) {
        const error = new Error(result && result.error && result.error.message ? result.error.message : 'RPC failed')
        if (result && result.error) {
          error.code = result.error.code
          error.details = result.error.details
        }
        throw error
      }
      return result.value
    }

    // ---- small helpers ------------------------------------------------------
    function clone(value) {
      return JSON.parse(JSON.stringify(value))
    }
    function msg(error) {
      return error && error.message ? error.message : String(error)
    }
    function typeLabel(t, type) {
      const label = t('type.' + type)
      return label && label !== ('type.' + type) ? label : String(type)
    }
    function defaultNodeData(type) {
      if (type === 'start') return { variables: [] }
      if (type === 'llm') return { keyId: '', provider: '', model: '', systemPrompt: '', prompt: '', outputVar: 'text' }
      if (type === 'code') return { code: 'return {\n  result: ""\n}', outputs: [] }
      if (type === 'http-request') return { method: 'GET', url: 'https://', headers: '', params: '', body: '', timeoutMs: 30000 }
      if (type === 'if-else') {
        return { cases: [{ id: 'case1', logicalOperator: 'and', conditions: [{ variable: '', operator: 'is', value: '' }] }] }
      }
      if (type === 'end') return { outputs: [{ name: 'result', value: '' }] }
      return {}
    }
    function normalizeLoaded(raw) {
      const wf = clone(raw && typeof raw === 'object' ? raw : {})
      if (typeof wf.name !== 'string' || wf.name.trim() === '') wf.name = wf.id ? String(wf.id) : 'Untitled workflow'
      wf.nodes = Array.isArray(wf.nodes) ? wf.nodes.filter((n) => n && typeof n === 'object') : []
      wf.edges = Array.isArray(wf.edges) ? wf.edges.filter((e) => e && typeof e === 'object') : []
      wf.nodes.forEach((node, index) => {
        if (typeof node.id !== 'string' || node.id === '') node.id = 'node_' + (index + 1)
        if (typeof node.type !== 'string') node.type = 'code'
        if (!node.data || typeof node.data !== 'object' || Array.isArray(node.data)) node.data = defaultNodeData(node.type)
        if (typeof node.x !== 'number' || !Number.isFinite(node.x)) node.x = 60 + (index % 4) * 230
        if (typeof node.y !== 'number' || !Number.isFinite(node.y)) node.y = 60 + Math.floor(index / 4) * 120
        if (typeof node.title !== 'string') node.title = ''
      })
      return wf
    }
    function newWorkflow(t) {
      return {
        name: t('defaultName'),
        nodes: [
          { id: 'start', type: 'start', title: typeLabel(t, 'start'), x: 60, y: 160, data: defaultNodeData('start') },
          { id: 'end', type: 'end', title: typeLabel(t, 'end'), x: 620, y: 160, data: { outputs: [{ name: 'result', value: '' }] } },
        ],
        edges: [{ id: 'e_start_end', source: 'start', sourceHandle: 'source', target: 'end' }],
      }
    }
    function uniqueNodeId(base, workflow) {
      const used = new Set((workflow && workflow.nodes ? workflow.nodes : []).map((n) => n.id))
      if (!used.has(base)) return base
      let index = 2
      while (used.has(base + '_' + index)) index += 1
      return base + '_' + index
    }
    function outputsOf(node) {
      if (node && node.type === 'if-else') {
        const cases = Array.isArray(node.data && node.data.cases) ? node.data.cases : []
        const outputs = cases.map((item) => ({ handle: String(item && item.id ? item.id : ''), label: String(item && item.id ? item.id : '') }))
          .filter((item) => item.handle !== '')
        outputs.push({ handle: 'else', label: 'else' })
        return outputs
      }
      return [{ handle: 'source', label: 'source' }]
    }
    function nodeHeight(node) {
      if (node && node.type === 'if-else') return 52 + outputsOf(node).length * 18
      return 64
    }
    function outPortTop(node, index) {
      if (node && node.type === 'if-else') return 40 + index * 18
      return 28
    }
    function outPortCenterY(node, handle) {
      if (node && node.type === 'if-else') {
        let index = outputsOf(node).findIndex((item) => item.handle === String(handle))
        if (index < 0) index = 0
        return (node.y || 0) + 46 + index * 18
      }
      return (node.y || 0) + 34
    }
    function edgeKey(edge) {
      const handle = edge && edge.sourceHandle !== undefined && edge.sourceHandle !== null ? String(edge.sourceHandle) : ''
      return String(edge && edge.source) + '|' + handle + '|' + String(edge && edge.target)
    }
    function summaryOf(node, t) {
      const data = node.data || {}
      if (node.type === 'start') {
        const vars = Array.isArray(data.variables) ? data.variables : []
        return vars.length > 0 ? vars.map((v) => String(v.name || '')).join(', ') : '-'
      }
      if (node.type === 'llm') return String(data.prompt || '')
      if (node.type === 'code') return String(data.code || '').split('\n')[0]
      if (node.type === 'http-request') return String(data.method || 'GET') + ' ' + String(data.url || '')
      if (node.type === 'if-else') {
        const cases = Array.isArray(data.cases) ? data.cases : []
        return cases.map((c) => String(c.id || '')).join(' | ') + ' | else'
      }
      if (node.type === 'end') {
        const outputs = Array.isArray(data.outputs) ? data.outputs : []
        return outputs.map((o) => String(o.name || '')).join(', ')
      }
      return ''
    }
    function defaultInputsText(workflow) {
      const start = (workflow && workflow.nodes ? workflow.nodes : []).find((n) => n.type === 'start')
      const vars = start && Array.isArray(start.data && start.data.variables) ? start.data.variables : []
      const inputs = {}
      for (const variable of vars) {
        if (!variable || typeof variable.name !== 'string') continue
        let value = variable.default
        if (value === undefined || value === null) value = variable.type === 'boolean' ? false : ''
        inputs[variable.name] = value
      }
      return JSON.stringify(inputs, null, 2)
    }
    function asJsonText(value) {
      if (typeof value === 'string') return value
      if (value === undefined || value === null) return ''
      try { return JSON.stringify(value, null, 2) } catch { return '' }
    }

    // ---- styling ------------------------------------------------------------
    function ensureStyles() {
      if (typeof document === 'undefined' || !document.head) return
      if (document.getElementById('dsh-dify-workflow-style')) return
      const style = document.createElement('style')
      style.id = 'dsh-dify-workflow-style'
      style.textContent = [
        '.dwf-btn{padding:4px 10px;font-size:12px;line-height:18px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));background:transparent;color:inherit;cursor:pointer;font-family:inherit;white-space:nowrap}',
        '.dwf-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}',
        '.dwf-btn:disabled{opacity:.5;cursor:not-allowed}',
        '.dwf-btn-primary{background:var(--dsw-alias-state-business-primary,#3b6fe0);border-color:transparent;color:#fff}',
        '.dwf-btn-primary:hover{background:var(--dsw-alias-state-business-primary,#3b6fe0);filter:brightness(1.08)}',
        '.dwf-btn-danger{color:var(--dsw-alias-state-error-primary,#d64545)}',
        '.dwf-btn-ghost{border-color:transparent}',
        '.dwf-input,.dwf-select,.dwf-textarea{width:100%;box-sizing:border-box;padding:4px 7px;font-size:12px;line-height:18px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));background:var(--dsw-alias-fill-l1,rgba(127,127,127,.08));color:inherit;font-family:inherit}',
        '.dwf-input:focus,.dwf-select:focus,.dwf-textarea:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#3b6fe0)}',
        '.dwf-textarea{resize:vertical}',
        '.dwf-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
        '.dwf-port{position:absolute;width:12px;height:12px;border-radius:50%;border:2px solid var(--dsw-alias-bg-base,#fff);background:var(--dsw-alias-border-l3,#999);cursor:crosshair;z-index:3}',
        '.dwf-port:hover{background:var(--dsw-alias-state-business-primary,#3b6fe0)}',
        '.dwf-port-active{background:var(--dsw-alias-state-business-primary,#3b6fe0);box-shadow:0 0 0 3px rgba(59,111,224,.25)}',
        '.dwf-node{position:absolute;border-radius:10px;background:var(--dsw-alias-bg-base,#fff);border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));box-shadow:0 2px 8px rgba(0,0,0,.08);cursor:grab;user-select:none}',
        '.dwf-node-selected{border-color:var(--dsw-alias-state-business-primary,#3b6fe0);box-shadow:0 0 0 2px rgba(59,111,224,.25),0 2px 8px rgba(0,0,0,.08)}',
        '.dwf-edge-hit{stroke:transparent;stroke-width:12;fill:none;cursor:pointer;pointer-events:stroke}',
        '.dwf-edge{fill:none;stroke:var(--dsw-alias-label-tertiary,#8a8f98);stroke-width:2;pointer-events:none}',
        '.dwf-badge{display:inline-block;font-size:11px;line-height:16px;padding:1px 6px;border-radius:4px;background:var(--dsw-alias-fill-l2,rgba(127,127,127,.14));color:var(--dsw-alias-label-secondary,inherit)}',
        '.dwf-badge-ok{color:var(--dsw-alias-state-success-primary,#1a8f5a)}',
        '.dwf-badge-warn{color:var(--dsw-alias-state-warning-primary,#b7791f)}',
        '.dwf-badge-err{color:var(--dsw-alias-state-error-primary,#d64545)}',
        '.dwf-scroll{scrollbar-width:thin}',
      ].join('\n')
      document.head.appendChild(style)
    }

    // ---- header action button ----------------------------------------------
    function FlowIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.4, 'aria-hidden': true,
      },
        h('rect', { x: 1, y: 2, width: 5, height: 4, rx: 1 }),
        h('rect', { x: 10, y: 2, width: 5, height: 4, rx: 1 }),
        h('rect', { x: 10, y: 10, width: 5, height: 4, rx: 1 }),
        h('rect', { x: 1, y: 10, width: 5, height: 4, rx: 1 }),
        h('path', { d: 'M6 4h4M12.5 6v4M6 12h4' })
      )
    }
    function HeaderButton(props) {
      const t = props.t || runtime.t || ((k) => k)
      return h('button', {
        type: 'button',
        className: 'dwf-btn dwf-btn-ghost',
        title: t('open'),
        onClick: () => setUi({ open: true, sessionId: typeof props.sessionId === 'string' ? props.sessionId : '' }),
      }, h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, FlowIcon(), t('open')))
    }

    // ---- API key repository page -------------------------------------------
    function RepoPage(props) {
      const t = props.t
      const entries = Array.isArray(props.entries) ? props.entries : []
      const setEntries = props.setEntries
      const [editing, setEditing] = React.useState(null)
      const [showKey, setShowKey] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [status, setStatus] = React.useState(null)
      const [newModel, setNewModel] = React.useState('')

      const formFromEntry = (entry) => ({
        id: entry.id,
        name: entry.name || '',
        protocol: entry.protocol === 'anthropic' ? 'anthropic' : 'openai',
        baseUrl: entry.baseUrl || '',
        apiKey: '',
        keyHint: entry.keyHint || '',
        models: Array.isArray(entry.models) ? clone(entry.models) : [],
      })
      const mergeEntry = (entry) => {
        setEntries((list) => {
          const next = (list || []).filter((item) => item.id !== entry.id)
          next.push(entry)
          return next
        })
      }
      const openNew = () => {
        setShowKey(false)
        setNewModel('')
        setStatus(null)
        setEditing({ name: '', protocol: 'openai', baseUrl: '', apiKey: '', models: [] })
      }
      const openEdit = (entry) => {
        setShowKey(false)
        setNewModel('')
        setStatus(null)
        setEditing(formFromEntry(entry))
      }
      const updateEditing = (patch) => setEditing((prev) => (prev ? Object.assign({}, prev, patch) : prev))
      const save = async (fetchModels) => {
        if (!editing || busy) return
        if (String(editing.name || '').trim() === '') { setStatus({ kind: 'error', text: t('repoNameRequired') }); return }
        if (String(editing.baseUrl || '').trim() === '') { setStatus({ kind: 'error', text: t('repoBaseUrlRequired') }); return }
        if (!editing.id && String(editing.apiKey || '').trim() === '') { setStatus({ kind: 'error', text: t('repoKeyRequired') }); return }
        setBusy(true)
        setStatus(null)
        try {
          const payload = {
            id: editing.id || undefined,
            name: editing.name,
            protocol: editing.protocol,
            baseUrl: editing.baseUrl,
            apiKey: editing.apiKey,
            models: editing.models,
          }
          const saved = await callRpc('repo/save', { entry: payload })
          let entry = saved.entry
          mergeEntry(entry)
          setEditing(formFromEntry(entry))
          if (fetchModels) {
            try {
              const refreshed = await callRpc('repo/refresh', { id: entry.id })
              entry = refreshed.entry
              mergeEntry(entry)
              setEditing(formFromEntry(entry))
              setStatus({ kind: 'success', text: fmt(t, 'repoFetched', { count: Array.isArray(entry.models) ? entry.models.length : 0 }) })
            } catch (error) {
              setStatus({ kind: 'error', text: t('repoSaved') + ' — ' + t('repoFetchFailed') + ': ' + msg(error) })
            }
          } else {
            setStatus({ kind: 'success', text: t('repoSaved') })
          }
        } catch (error) {
          setStatus({ kind: 'error', text: msg(error) })
        } finally {
          setBusy(false)
        }
      }
      const refreshEntry = async (entry) => {
        if (busy) return
        setBusy(true)
        setStatus(null)
        try {
          const res = await callRpc('repo/refresh', { id: entry.id })
          mergeEntry(res.entry)
          setEditing((prev) => (prev && prev.id === entry.id ? formFromEntry(res.entry) : prev))
          setStatus({ kind: 'success', text: fmt(t, 'repoFetched', { count: Array.isArray(res.entry.models) ? res.entry.models.length : 0 }) })
        } catch (error) {
          setStatus({ kind: 'error', text: t('repoFetchFailed') + ': ' + msg(error) })
        } finally {
          setBusy(false)
        }
      }
      const removeEntry = async (entry) => {
        if (busy) return
        if (!window.confirm(fmt(t, 'repoDeleteConfirm', { name: entry.name || entry.id }))) return
        setBusy(true)
        setStatus(null)
        try {
          await callRpc('repo/delete', { id: entry.id })
          setEntries((list) => (list || []).filter((item) => item.id !== entry.id))
          setEditing((prev) => (prev && prev.id === entry.id ? null : prev))
        } catch (error) {
          setStatus({ kind: 'error', text: t('repoDeleteFailed') + ': ' + msg(error) })
        } finally {
          setBusy(false)
        }
      }
      const addManualModel = () => {
        const id = String(newModel || '').trim()
        if (!id || !editing) return
        const models = Array.isArray(editing.models) ? editing.models : []
        if (!models.some((model) => model.id === id)) updateEditing({ models: models.concat([{ id, name: id }]) })
        setNewModel('')
      }

      return h('div', { style: { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', flexWrap: 'wrap', borderBottom: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))' } },
          h('div', { style: { fontSize: 13, fontWeight: 600 } }, t('repoTitle')),
          h('div', { style: { flex: 1, minWidth: 160 } }),
          h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', maxWidth: 620 } }, t('repoHint')),
          h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', disabled: busy, onClick: openNew }, t('repoNewKey'))
        ),
        status ? h('div', {
          style: {
            padding: '4px 14px', fontSize: 12, whiteSpace: 'pre-wrap',
            color: status.kind === 'error' ? 'var(--dsw-alias-state-error-primary,#d64545)' : 'var(--dsw-alias-state-success-primary,#1a8f5a)',
          },
        }, status.text) : null,
        h('div', { style: { flex: 1, minHeight: 0, display: 'flex' } },
          h('div', { className: 'dwf-scroll', style: { width: 320, flexShrink: 0, overflowY: 'auto', padding: 10, borderRight: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))' } },
            entries.length === 0
              ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('repoNoEntries'))
              : entries.map((entry) => h('div', {
                  key: entry.id,
                  style: { border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25))', borderRadius: 8, padding: 8, marginBottom: 8 },
                },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
                    h('span', { style: { fontWeight: 600, fontSize: 12, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, entry.name || entry.id),
                    h('span', { className: 'dwf-badge' }, entry.protocol === 'anthropic' ? t('repoProtocolAnthropic') : t('repoProtocolOpenai'))
                  ),
                  h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', wordBreak: 'break-all' } }, entry.baseUrl || ''),
                  h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary,inherit)' } },
                    fmt(t, 'repoKeyHint', { hint: entry.keyHint || '-' }) + ' · ' + (Array.isArray(entry.models) ? entry.models.length : 0) + ' ' + t('repoModels')
                  ),
                  h('div', { style: { display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' } },
                    h('button', { type: 'button', className: 'dwf-btn', disabled: busy, onClick: () => openEdit(entry) }, t('repoEditKey')),
                    h('button', { type: 'button', className: 'dwf-btn', disabled: busy, onClick: () => { void refreshEntry(entry) } }, t('repoRefreshModels')),
                    h('button', { type: 'button', className: 'dwf-btn dwf-btn-danger', disabled: busy, onClick: () => { void removeEntry(entry) } }, t('repoDeleteKey'))
                  )
                ))
          ),
          h('div', { className: 'dwf-scroll', style: { flex: 1, minWidth: 0, overflowY: 'auto', padding: 14 } },
            editing
              ? h('div', { style: { maxWidth: 680 } },
                  h('div', { style: { fontSize: 13, fontWeight: 600, marginBottom: 10 } }, editing.id ? t('repoEditTitle') : t('repoNewTitle')),
                  h(Field, { label: t('repoName') },
                    h(TextInput, { value: editing.name || '', onChange: (value) => updateEditing({ name: value }) })
                  ),
                  h(Field, { label: t('repoProtocol') },
                    h(Select, {
                      value: editing.protocol === 'anthropic' ? 'anthropic' : 'openai',
                      options: [
                        { value: 'openai', label: t('repoProtocolOpenai') },
                        { value: 'anthropic', label: t('repoProtocolAnthropic') },
                      ],
                      onChange: (value) => updateEditing({ protocol: value }),
                    })
                  ),
                  h(Field, { label: t('repoBaseUrl') },
                    h(TextInput, {
                      value: editing.baseUrl || '',
                      placeholder: editing.protocol === 'anthropic' ? 'https://api.anthropic.com/v1' : 'https://api.openai.com/v1',
                      onChange: (value) => updateEditing({ baseUrl: value }),
                    })
                  ),
                  h(Field, { label: t('repoApiKey') },
                    h('div', { style: { display: 'flex', gap: 6 } },
                      h('input', {
                        className: 'dwf-input',
                        type: showKey ? 'text' : 'password',
                        autoComplete: 'off',
                        spellCheck: false,
                        value: editing.apiKey || '',
                        placeholder: editing.id
                          ? fmt(t, 'repoApiKeyKeep', { hint: editing.keyHint || '-' })
                          : t('repoApiKeyPlaceholder'),
                        onChange: (e) => updateEditing({ apiKey: e.target.value }),
                      }),
                      h('button', { type: 'button', className: 'dwf-btn', onClick: () => setShowKey((value) => !value) },
                        showKey ? t('repoHideKey') : t('repoShowKey')
                      )
                    )
                  ),
                  h(Field, { label: t('repoModels') },
                    h('div', null,
                      (editing.models || []).length === 0
                        ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 6 } }, t('repoModelsEmpty'))
                        : (editing.models || []).map((model, index) => h('div', {
                            key: model.id + '#' + index,
                            style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontSize: 12 },
                          },
                            h('span', { style: { flex: 1, wordBreak: 'break-all' } }, model.name && model.name !== model.id ? model.name + ' (' + model.id + ')' : model.id),
                            h('button', {
                              type: 'button', className: 'dwf-btn dwf-btn-ghost', title: t('repoRemove'),
                              onClick: () => updateEditing({ models: (editing.models || []).filter((_, i) => i !== index) }),
                            }, '×')
                          )),
                      h('div', { style: { display: 'flex', gap: 6, marginTop: 6 } },
                        h(TextInput, { value: newModel, placeholder: t('repoModelId'), onChange: setNewModel }),
                        h('button', { type: 'button', className: 'dwf-btn', onClick: addManualModel }, t('repoAdd'))
                      )
                    )
                  ),
                  h('div', { style: { display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' } },
                    h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', disabled: busy, onClick: () => { void save(true) } }, t('repoSaveAndFetch')),
                    h('button', { type: 'button', className: 'dwf-btn', disabled: busy, onClick: () => { void save(false) } }, t('repoSave')),
                    h('button', { type: 'button', className: 'dwf-btn', onClick: () => { setEditing(null); setStatus(null) } }, t('repoCancel'))
                  ),
                  editing.id ? h('div', { style: { marginTop: 10, fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('repoStoredAt')) : null
                )
              : h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)', lineHeight: '20px' } },
                  h('div', { style: { marginBottom: 8 } }, t('repoHint')),
                  h('div', null, t('repoStoredAt'))
                )
          )
        )
      )
    }

    // ---- canvas geometry ----------------------------------------------------
    function planeSize(nodes) {
      let maxX = 800
      let maxY = 520
      for (const node of nodes || []) {
        maxX = Math.max(maxX, (node.x || 0) + NODE_W + 320)
        maxY = Math.max(maxY, (node.y || 0) + 300)
      }
      return { width: maxX, height: maxY }
    }

    // ---- field helpers ------------------------------------------------------
    function Field(props) {
      return h('div', { style: { marginBottom: 8 } },
        props.label ? h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', marginBottom: 3 } }, props.label) : null,
        props.children
      )
    }
    function TextInput(props) {
      return h('input', {
        className: 'dwf-input',
        type: 'text',
        value: props.value === undefined || props.value === null ? '' : String(props.value),
        placeholder: props.placeholder || '',
        onChange: (e) => props.onChange(e.target.value),
      })
    }
    function TextArea(props) {
      return h('textarea', {
        className: 'dwf-textarea' + (props.mono ? ' dwf-mono' : ''),
        rows: props.rows || 4,
        value: props.value === undefined || props.value === null ? '' : String(props.value),
        placeholder: props.placeholder || '',
        spellCheck: false,
        onChange: (e) => props.onChange(e.target.value),
      })
    }
    function Select(props) {
      return h('select', {
        className: 'dwf-select',
        value: props.value === undefined || props.value === null ? '' : String(props.value),
        onChange: (e) => props.onChange(e.target.value),
      }, (props.options || []).map((option) => h('option', { key: option.value, value: option.value }, option.label)))
    }

    // ---- workspace file picker ----------------------------------------------
    function WorkspacePicker(props) {
      const { picker, t, onClose, onNavigate, onRefresh, onPick } = props
      const entries = picker.entries || []
      const importing = !!picker.importing
      const parentPath = picker.path ? picker.path.split('/').slice(0, -1).join('/') : ''
      return h('div', {
        style: {
          position: 'absolute', inset: 0, zIndex: 20, background: 'rgba(0,0,0,.35)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        },
        onMouseDown: (e) => { if (e.target === e.currentTarget && !importing) onClose() },
      },
        h('div', {
          style: {
            width: 'min(640px, 96%)', maxHeight: '88%', display: 'flex', flexDirection: 'column',
            background: 'var(--dsw-alias-bg-base,#fff)', color: 'var(--dsw-alias-label-primary,#111)',
            borderRadius: 10, border: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))',
            boxShadow: '0 18px 60px rgba(0,0,0,.45)', overflow: 'hidden',
          },
        },
          h('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
              borderBottom: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))',
            },
          },
            h('div', { style: { fontSize: 13, fontWeight: 600 } }, t('workspacePickTitle')),
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'dwf-btn dwf-btn-ghost', disabled: importing, onClick: onClose }, t('workspaceCancel'))
          ),
          h('div', { style: { padding: '8px 14px 4px', fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('workspaceHint')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', wordBreak: 'break-all' } }, t('workspaceRoot') + ': ' + (picker.root || '-')),
            h('span', { style: { flex: 1 } }),
            h('button', {
              type: 'button', className: 'dwf-btn', disabled: importing || picker.loading || !picker.path,
              onClick: () => onNavigate(parentPath),
            }, t('workspaceUp')),
            h('button', {
              type: 'button', className: 'dwf-btn', disabled: importing || picker.loading,
              onClick: onRefresh,
            }, t('workspaceRefresh'))
          ),
          h('div', {
            style: {
              padding: '2px 14px 6px', fontSize: 12, wordBreak: 'break-all',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              color: 'var(--dsw-alias-label-secondary,inherit)',
            },
          }, picker.path ? '/' + picker.path : '/'),
          picker.error ? h('div', {
            style: { padding: '6px 14px', fontSize: 12, whiteSpace: 'pre-wrap', color: 'var(--dsw-alias-state-error-primary,#d64545)' },
          }, picker.error) : null,
          h('div', {
            className: 'dwf-scroll',
            style: {
              flex: 1, minHeight: 100, maxHeight: 380, overflow: 'auto',
              borderTop: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2))',
              borderBottom: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2))',
            },
          },
            picker.loading
              ? h('div', { style: { padding: 16, fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('loading'))
              : entries.length === 0
                ? h('div', { style: { padding: 16, fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('workspaceEmpty'))
                : entries.map((entry) => h('button', {
                  key: entry.path,
                  type: 'button',
                  disabled: importing,
                  title: entry.path,
                  onClick: () => { if (entry.type === 'directory') onNavigate(entry.path); else void onPick(entry) },
                  style: {
                    width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 14px',
                    border: 'none', borderBottom: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.12))',
                    background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer', fontSize: 12,
                  },
                },
                  h('span', { style: { width: 16, textAlign: 'center', color: 'var(--dsw-alias-label-tertiary,inherit)' } }, entry.type === 'directory' ? '▸' : '¶'),
                  h('span', {
                    style: {
                      flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      fontFamily: entry.type === 'file' ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : undefined,
                    },
                  }, entry.name + (entry.type === 'directory' ? '/' : '')),
                  entry.type === 'file' && typeof entry.size === 'number'
                    ? h('span', { style: { fontSize: 10, color: 'var(--dsw-alias-label-tertiary,inherit)' } }, String(entry.size) + ' B') : null,
                  picker.importing === entry.path
                    ? h('span', { style: { fontSize: 10, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('workspaceImporting')) : null
                ))
          ),
          h('div', {
            style: {
              padding: '8px 14px', fontSize: 11, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              color: 'var(--dsw-alias-label-secondary,inherit)',
            },
          },
            picker.truncated ? h('span', { style: { color: 'var(--dsw-alias-state-error-primary,#d64545)' } }, fmt(t, 'workspaceTruncated', { count: entries.length })) : null,
            h('span', { style: { flex: 1 } }),
            h('span', null, t('workspaceSelectFile'))
          )
        )
      )
    }

    // ---- main studio --------------------------------------------------------
    function Studio(props) {
      const open = !!props.open
      const t = props.t || runtime.t || ((k) => k)
      const sessionId = props.sessionId || ''
      const [workflows, setWorkflows] = React.useState([])
      const [catalog, setCatalog] = React.useState({ providers: [] })
      const [current, setCurrent] = React.useState(null)
      const [dirty, setDirty] = React.useState(false)
      const [selectedId, setSelectedId] = React.useState(null)
      const [pending, setPending] = React.useState(null)
      const [status, setStatus] = React.useState(null)
      const [loading, setLoading] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [runOpen, setRunOpen] = React.useState(false)
      const [runInputs, setRunInputs] = React.useState('{}')
      const [runResult, setRunResult] = React.useState(null)
      const [validErrors, setValidErrors] = React.useState(null)
      const [panelPos, setPanelPos] = React.useState(null)
      const [fullscreen, setFullscreen] = React.useState(false)
      const [view, setView] = React.useState('workflow')
      const [repoEntries, setRepoEntries] = React.useState([])
      const [addModel, setAddModel] = React.useState(null)
      const [serverVersion, setServerVersion] = React.useState('')
      const [workspacePicker, setWorkspacePicker] = React.useState(null)

      const loadedCatalogRef = React.useRef(false)
      const panelRef = React.useRef(null)
      const dragRef = React.useRef(null)
      const fullscreenRef = React.useRef(false)
      fullscreenRef.current = fullscreen
      const addModelRef = React.useRef(null)
      addModelRef.current = addModel
      const canvasRef = React.useRef(null)
      const fileRef = React.useRef(null)
      const pendingRef = React.useRef(null)
      const currentRef = React.useRef(null)
      const workspacePickerRef = React.useRef(null)
      const workspaceSeqRef = React.useRef(0)
      pendingRef.current = pending
      currentRef.current = current
      workspacePickerRef.current = workspacePicker

      // load workflows + catalog whenever the panel opens
      React.useEffect(() => {
        if (!open) return undefined
        let dead = false
        setLoading(true)
        const listPromise = callRpc('list', {}).then((res) => {
          const list = res && Array.isArray(res.workflows) ? res.workflows : []
          if (!dead) {
            if (res && typeof res.version === 'string' && res.version !== '') setServerVersion(res.version)
            setWorkflows(list)
          }
          return list
        })
        const catalogPromise = loadedCatalogRef.current
          ? Promise.resolve(null)
          : callRpc('catalog', {}).then((cat) => {
              if (!dead) {
                if (cat && typeof cat.version === 'string' && cat.version !== '') setServerVersion(cat.version)
                setCatalog(cat && Array.isArray(cat.providers) ? { providers: cat.providers } : { providers: [] })
                loadedCatalogRef.current = true
              }
              return null
            }).catch(() => null)
        Promise.all([listPromise, catalogPromise]).then((results) => {
          if (dead) return
          const list = results[0] || []
          setCurrent((previous) => {
            if (previous) return previous
            return list.length > 0 ? normalizeLoaded(list[0]) : null
          })
        }).catch((error) => {
          if (!dead) setStatus({ kind: 'error', text: fmt(t, 'loadFailed') + ': ' + msg(error) })
        }).finally(() => {
          if (!dead) setLoading(false)
        })
        return () => { dead = true }
      }, [open])

      // load the API key repository whenever the panel opens
      React.useEffect(() => {
        if (!open) return undefined
        let dead = false
        callRpc('repo/list', {}).then((res) => {
          if (!dead) setRepoEntries(res && Array.isArray(res.entries) ? res.entries : [])
        }).catch(() => null)
        return () => { dead = true }
      }, [open])

      // Esc: cancel pending edge first, otherwise close the panel
      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          // In fullscreen, Esc should first leave fullscreen (handled by the browser),
          // not close the studio.
          if (typeof document !== 'undefined' && panelRef.current && document.fullscreenElement === panelRef.current) return
          if (workspacePickerRef.current) {
            workspaceSeqRef.current += 1
            setWorkspacePicker(null)
            return
          }
          if (pendingRef.current) {
            setPending(null)
            return
          }
          setUi({ open: false })
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open])

      // Track HTML fullscreen so the panel can render edge to edge. Fullscreen
      // also hides the OS-drawn window caption buttons, which no web layer can cover.
      React.useEffect(() => {
        const onChange = () => {
          const active = typeof document !== 'undefined' && !!panelRef.current && document.fullscreenElement === panelRef.current
          fullscreenRef.current = active
          setFullscreen(active)
        }
        document.addEventListener('fullscreenchange', onChange)
        return () => document.removeEventListener('fullscreenchange', onChange)
      }, [])

      // Leaving the studio (close button / header toggle) must also leave fullscreen.
      React.useEffect(() => {
        if (open) return
        workspaceSeqRef.current += 1
        setWorkspacePicker(null)
        if (typeof document !== 'undefined' && panelRef.current && document.fullscreenElement === panelRef.current && typeof document.exitFullscreen === 'function') {
          document.exitFullscreen().catch(() => {})
        }
      }, [open])

      const update = (mutator) => {
        setCurrent((previous) => {
          if (!previous) return previous
          const next = clone(previous)
          mutator(next)
          return next
        })
        setDirty(true)
      }
      const patchData = (nodeId, patch) => {
        update((wf) => {
          const node = wf.nodes.find((n) => n.id === nodeId)
          if (!node) return
          node.data = Object.assign({}, node.data || {}, patch)
        })
      }

      // ---- workflow actions -------------------------------------------------
      const confirmDiscard = () => {
        if (!dirty || !current) return true
        return window.confirm(t('discardConfirm'))
      }
      const selectWorkflow = async (id) => {
        if (current && current.id === id) return
        if (!confirmDiscard()) return
        try {
          const res = await callRpc('get', { id })
          const wf = normalizeLoaded(res.workflow)
          setCurrent(wf)
          setSelectedId(null)
          setPending(null)
          setDirty(false)
          setValidErrors(null)
          setRunResult(null)
          setRunInputs(defaultInputsText(wf))
          setStatus(null)
        } catch (error) {
          setStatus({ kind: 'error', text: msg(error) })
        }
      }
      const newClick = () => {
        if (!confirmDiscard()) return
        const wf = newWorkflow(t)
        setCurrent(wf)
        setSelectedId(null)
        setPending(null)
        setDirty(false)
        setValidErrors(null)
        setRunResult(null)
        setRunInputs(defaultInputsText(wf))
        setStatus(null)
      }
      const refreshList = async () => {
        try {
          const res = await callRpc('list', {})
          const list = res && Array.isArray(res.workflows) ? res.workflows : []
          setWorkflows(list)
          return list
        } catch (error) {
          setStatus({ kind: 'error', text: msg(error) })
          return null
        }
      }
      const save = async () => {
        if (!current || busy) return
        setBusy(true)
        setStatus(null)
        try {
          const res = await callRpc('save', { workflow: current })
          const saved = normalizeLoaded(res.workflow)
          setCurrent(saved)
          setDirty(false)
          setValidErrors(null)
          setStatus({ kind: 'ok', text: t('saved') })
          await refreshList()
        } catch (error) {
          const details = error && error.details && Array.isArray(error.details.errors) ? error.details.errors : null
          if (details) setValidErrors(details)
          setStatus({ kind: 'error', text: fmt(t, 'saveFailed') + ': ' + msg(error) })
        } finally {
          setBusy(false)
        }
      }
      const validate = async () => {
        if (!current || busy) return
        setBusy(true)
        setStatus(null)
        try {
          const res = await callRpc('validate', { workflow: current })
          const errors = res && Array.isArray(res.errors) ? res.errors : []
          setValidErrors(errors)
          if (errors.length === 0) setStatus({ kind: 'ok', text: t('valid') })
        } catch (error) {
          setStatus({ kind: 'error', text: msg(error) })
        } finally {
          setBusy(false)
        }
      }
      const removeWorkflow = async (wf) => {
        if (!wf || !wf.id) return
        if (!window.confirm(fmt(t, 'deleteConfirm', { name: wf.name || wf.id }))) return
        try {
          await callRpc('delete', { id: wf.id })
          const list = await refreshList()
          if (current && current.id === wf.id) {
            setCurrent(null)
            setSelectedId(null)
            setDirty(false)
            setValidErrors(null)
            setRunResult(null)
            if (list && list.length > 0) {
              const first = normalizeLoaded(list[0])
              setCurrent(first)
              setRunInputs(defaultInputsText(first))
            }
          }
        } catch (error) {
          setStatus({ kind: 'error', text: msg(error) })
        }
      }
      const exportWorkflow = () => {
        if (!current) return
        const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = (current.id || 'workflow') + '.json'
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      const onImportFile = (event) => {
        const file = event.target.files && event.target.files[0]
        event.target.value = ''
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''))
            if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.nodes)) throw new Error('nodes missing')
            const wf = normalizeLoaded(parsed)
            delete wf.id
            setCurrent(wf)
            setSelectedId(null)
            setPending(null)
            setDirty(true)
            setValidErrors(null)
            setRunResult(null)
            setRunInputs(defaultInputsText(wf))
            setStatus({ kind: 'ok', text: t('importOk') })
          } catch {
            setStatus({ kind: 'error', text: t('importInvalid') })
          }
        }
        reader.readAsText(file, 'utf8')
      }

      // ---- node / edge edits ------------------------------------------------
      const patchNode = (nodeId, mutator) => {
        update((wf) => {
          const node = wf.nodes.find((n) => n.id === nodeId)
          if (node) mutator(node)
        })
      }
      const addNode = (type, initial) => {
        if (!current) return
        const base = type === 'http-request' ? 'http' : type === 'if-else' ? 'if' : type
        const id = uniqueNodeId(base, current)
        const count = current.nodes.length
        const canvas = canvasRef.current
        const scrollLeft = canvas ? canvas.scrollLeft : 0
        const scrollTop = canvas ? canvas.scrollTop : 0
        const node = {
          id,
          type,
          title: initial && typeof initial.title === 'string' && initial.title !== '' ? initial.title : typeLabel(t, type),
          x: Math.round(scrollLeft + 80 + (count % 4) * 240),
          y: Math.round(scrollTop + 60 + Math.floor(count / 4) * 110),
          data: Object.assign(defaultNodeData(type), initial && initial.data ? initial.data : {}),
        }
        update((wf) => { wf.nodes.push(node) })
        setSelectedId(id)
      }

      // ---- import code files from the session's allowed workspace ----------
      const closeWorkspacePicker = () => {
        workspaceSeqRef.current += 1
        setWorkspacePicker(null)
      }
      const loadWorkspace = async (target, nextPath) => {
        const seq = ++workspaceSeqRef.current
        setWorkspacePicker((prev) => prev ? Object.assign({}, prev, {
          target, path: nextPath, entries: [], loading: true, error: '', importing: '',
        }) : prev)
        try {
          const res = await callRpc('workspace/list', { sessionId, path: nextPath })
          if (workspaceSeqRef.current !== seq) return
          setWorkspacePicker((prev) => prev ? Object.assign({}, prev, {
            root: res && typeof res.root === 'string' ? res.root : '',
            path: res && typeof res.path === 'string' ? res.path : nextPath,
            entries: res && Array.isArray(res.entries) ? res.entries : [],
            truncated: !!(res && res.truncated),
            loading: false, error: '',
          }) : prev)
        } catch (error) {
          if (workspaceSeqRef.current !== seq) return
          setWorkspacePicker((prev) => prev ? Object.assign({}, prev, {
            loading: false, entries: [], error: msg(error),
          }) : prev)
        }
      }
      const openWorkspacePicker = (target) => {
        if (!target) return
        setWorkspacePicker({
          target, path: '', root: '', entries: [], loading: true, error: '', importing: '', truncated: false,
        })
        void loadWorkspace(target, '')
      }
      const importWorkspaceFile = async (entry) => {
        const picker = workspacePickerRef.current
        if (!picker || !entry || entry.type !== 'file') return
        const target = picker.target
        setWorkspacePicker((prev) => prev ? Object.assign({}, prev, { importing: entry.path, error: '' }) : prev)
        try {
          const res = await callRpc('workspace/read', { sessionId, path: entry.path })
          const content = res && typeof res.content === 'string' ? res.content : ''
          const name = res && typeof res.name === 'string' && res.name !== '' ? res.name : entry.name
          const filePath = res && typeof res.path === 'string' ? res.path : entry.path
          if (target && target.kind === 'node') {
            const workflow = currentRef.current
            if (!workflow || !Array.isArray(workflow.nodes) || !workflow.nodes.some((node) => node.id === target.nodeId)) {
              throw new Error('The target node no longer exists')
            }
            patchData(target.nodeId, { code: content, sourceFile: filePath })
            setSelectedId(target.nodeId)
          } else {
            if (!currentRef.current) throw new Error('Open or create a workflow first')
            addNode('code', { title: name, data: { code: content, sourceFile: filePath } })
          }
          setStatus({ kind: 'ok', text: fmt(t, 'workspaceImported', { name }) })
          closeWorkspacePicker()
        } catch (error) {
          setWorkspacePicker((prev) => prev ? Object.assign({}, prev, { importing: '', error: msg(error) }) : prev)
          setStatus({ kind: 'error', text: fmt(t, 'workspaceImportFailed') + ': ' + msg(error) })
        }
      }
      const deleteNode = (nodeId) => {
        update((wf) => {
          wf.nodes = wf.nodes.filter((n) => n.id !== nodeId)
          wf.edges = (wf.edges || []).filter((e) => e.source !== nodeId && e.target !== nodeId)
        })
        if (selectedId === nodeId) setSelectedId(null)
        setPending(null)
      }
      const deleteEdge = (edge) => {
        const key = edgeKey(edge)
        update((wf) => { wf.edges = (wf.edges || []).filter((item) => edgeKey(item) !== key) })
      }
      const finishConnect = (targetNode) => {
        const pendingEdge = pendingRef.current
        if (!pendingEdge || !current) return
        const sourceNode = current.nodes.find((n) => n.id === pendingEdge.source)
        if (!sourceNode || sourceNode.id === targetNode.id) {
          setPending(null)
          return
        }
        const handle = sourceNode.type === 'if-else' ? pendingEdge.handle : 'source'
        const key = sourceNode.id + '|' + handle + '|' + targetNode.id
        const exists = (current.edges || []).some((e) => edgeKey(e) === key)
        if (!exists) {
          update((wf) => {
            wf.edges = (wf.edges || []).concat([{ id: 'e_' + Math.random().toString(36).slice(2, 8), source: sourceNode.id, sourceHandle: handle, target: targetNode.id }])
          })
        }
        setPending(null)
      }
      const startConnection = (node, handle) => {
        if (pending && pending.source === node.id && pending.handle === handle) setPending(null)
        else setPending({ source: node.id, handle })
      }
      const startDrag = (event, node) => {
        if (event.button !== 0) return
        event.preventDefault()
        if (pendingRef.current) return
        setSelectedId(node.id)
        const start = { id: node.id, startX: event.clientX, startY: event.clientY, nodeX: node.x || 0, nodeY: node.y || 0, moved: false }
        dragRef.current = start
        const onMove = (ev) => {
          const drag = dragRef.current
          if (!drag) return
          const dx = ev.clientX - drag.startX
          const dy = ev.clientY - drag.startY
          if (!drag.moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return
          drag.moved = true
          setDirty(true)
          setCurrent((previous) => {
            if (!previous) return previous
            const next = clone(previous)
            const target = next.nodes.find((n) => n.id === drag.id)
            if (target) {
              target.x = Math.max(0, Math.round(drag.nodeX + dx))
              target.y = Math.max(0, Math.round(drag.nodeY + dy))
            }
            return next
          })
        }
        const onUp = () => {
          dragRef.current = null
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }

      const toggleFullscreen = () => {
        if (typeof document === 'undefined' || !panelRef.current) return
        const el = panelRef.current
        if (document.fullscreenElement === el) {
          if (typeof document.exitFullscreen === 'function') document.exitFullscreen().catch(() => {})
          return
        }
        if (typeof el.requestFullscreen !== 'function') {
          setStatus({ kind: 'error', text: t('fullscreenUnsupported') })
          return
        }
        el.requestFullscreen().catch((error) => {
          setStatus({ kind: 'error', text: fmt(t, 'fullscreenFailed', { message: msg(error) }) })
        })
      }

      const startWindowDrag = (event) => {
        if (event.button !== 0 || fullscreenRef.current) return
        const target = event.target
        if (target && typeof target.closest === 'function' && target.closest('button, input, textarea, select, a, label')) return
        if (!panelRef.current) return
        event.preventDefault()
        const rect = panelRef.current.getBoundingClientRect()
        const start = { startX: event.clientX, startY: event.clientY, x: rect.left, y: rect.top, width: rect.width }
        const onMove = (ev) => {
          const viewportW = window.innerWidth || 1280
          const viewportH = window.innerHeight || 800
          const minVisible = 120
          const minX = Math.min(0, minVisible - start.width)
          const maxX = Math.max(0, viewportW - minVisible)
          const maxY = Math.max(0, viewportH - 56)
          const nx = Math.min(maxX, Math.max(minX, start.x + (ev.clientX - start.startX)))
          const ny = Math.min(maxY, Math.max(0, start.y + (ev.clientY - start.startY)))
          setPanelPos({ x: Math.round(nx), y: Math.round(ny) })
        }
        const onUp = () => {
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }

      // if-else case editing keeps branch edges consistent
      const setCaseId = (nodeId, caseIndex, newId) => {
        update((wf) => {
          const node = wf.nodes.find((n) => n.id === nodeId)
          if (!node) return
          const cases = node.data && Array.isArray(node.data.cases) ? node.data.cases : []
          const oldId = cases[caseIndex] && cases[caseIndex].id
          if (cases[caseIndex]) cases[caseIndex].id = newId
          if (oldId && oldId !== newId) {
            for (const edge of wf.edges || []) {
              if (edge.source === nodeId && edge.sourceHandle === oldId) edge.sourceHandle = newId
            }
          }
        })
      }
      const addCase = (nodeId) => {
        update((wf) => {
          const node = wf.nodes.find((n) => n.id === nodeId)
          if (!node) return
          if (!node.data) node.data = {}
          if (!Array.isArray(node.data.cases)) node.data.cases = []
          const used = new Set(node.data.cases.map((c) => c && c.id))
          let index = node.data.cases.length + 1
          while (used.has('case' + index)) index += 1
          node.data.cases.push({ id: 'case' + index, logicalOperator: 'and', conditions: [{ variable: '', operator: 'is', value: '' }] })
        })
      }

      // ---- run --------------------------------------------------------------
      const fillDefaults = () => {
        if (current) setRunInputs(defaultInputsText(current))
      }
      const run = async () => {
        if (!current || busy) return
        let inputs
        try {
          inputs = runInputs.trim() === '' ? {} : JSON.parse(runInputs)
        } catch {
          setStatus({ kind: 'error', text: t('badInputs') })
          return
        }
        if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
          setStatus({ kind: 'error', text: t('inputsObject') })
          return
        }
        if (!ui.sessionId) {
          setStatus({ kind: 'error', text: t('noSession') })
          return
        }
        setBusy(true)
        setStatus(null)
        setRunResult(null)
        try {
          const res = await callRpc('run', { workflow: current, inputs, sessionId: ui.sessionId })
          setRunResult(res && res.result ? res.result : { status: 'failed', outputs: {}, trace: [], error: 'empty result' })
        } catch (error) {
          setRunResult({ status: 'failed', outputs: {}, trace: [], error: msg(error) })
        } finally {
          setBusy(false)
        }
      }

      // ---- API key model management -----------------------------------------
      const mergeRepoEntry = (entry) => {
        setRepoEntries((list) => {
          const next = (list || []).filter((item) => item.id !== entry.id)
          next.push(entry)
          return next
        })
      }
      const openAddModel = (nodeId, keyId) => {
        setAddModel({ nodeId, keyId, modelId: '', available: null, loading: false, busy: false, error: '' })
      }
      const updateAddModel = (patch) => setAddModel((prev) => (prev ? Object.assign({}, prev, patch) : prev))
      const loadAvailableModels = async () => {
        const current = addModelRef.current
        if (!current) return
        updateAddModel({ loading: true, error: '' })
        try {
          const res = await callRpc('repo/available', { id: current.keyId })
          const list = res && Array.isArray(res.models) ? res.models : []
          const has = list.some((model) => model.id === current.modelId)
          const nextId = has ? current.modelId : (current.modelId || (list[0] && list[0].id) || '')
          updateAddModel({ loading: false, available: list, modelId: nextId })
        } catch (error) {
          updateAddModel({ loading: false, error: msg(error) })
        }
      }
      const confirmAddModel = async () => {
        const current = addModelRef.current
        if (!current || current.busy) return
        const modelId = String(current.modelId || '').trim()
        if (modelId === '') { updateAddModel({ error: t('addModelIdPlaceholder') }); return }
        updateAddModel({ busy: true, error: '' })
        try {
          const res = await callRpc('repo/add-model', { id: current.keyId, modelId })
          mergeRepoEntry(res.entry)
          patchData(current.nodeId, { model: modelId })
          setAddModel(null)
          setStatus({ kind: 'success', text: fmt(t, 'addModelAdded', { model: modelId }) })
        } catch (error) {
          updateAddModel({ busy: false, error: msg(error) })
        }
      }
      const renderAddModelForm = () => {
        const a = addModel
        if (!a) return null
        const available = Array.isArray(a.available) ? a.available : []
        return h('div', {
          style: {
            marginTop: 8, padding: 8, borderRadius: 8,
            border: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))',
            background: 'var(--dsw-alias-fill-l1,rgba(127,127,127,.06))',
          },
        },
          h('div', { style: { fontSize: 12, fontWeight: 600, marginBottom: 4 } }, t('addModelTitle')),
          h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 6 } }, t('addModelHint')),
          h(TextInput, {
            value: a.modelId || '',
            placeholder: t('addModelIdPlaceholder'),
            onChange: (value) => updateAddModel({ modelId: value }),
          }),
          available.length > 0 ? h('div', { style: { marginTop: 6 } },
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 3 } }, t('addModelAvailable')),
            h(Select, {
              value: a.modelId || '',
              options: [{ value: '', label: '—' }].concat(available.map((model) => ({
                value: model.id,
                label: model.name && model.name !== model.id ? model.name + ' (' + model.id + ')' : model.id,
              }))),
              onChange: (value) => updateAddModel({ modelId: value }),
            })
          ) : null,
          a.error ? h('div', { style: { marginTop: 6, fontSize: 11, color: 'var(--dsw-alias-state-error-primary,#d64545)', whiteSpace: 'pre-wrap' } }, a.error) : null,
          h('div', { style: { display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' } },
            h('button', { type: 'button', className: 'dwf-btn', disabled: a.loading || a.busy, onClick: () => { void loadAvailableModels() } },
              a.loading ? t('addModelSearching') : t('addModelFetch')),
            h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', disabled: a.busy || a.loading, onClick: () => { void confirmAddModel() } }, t('addModelConfirm')),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => setAddModel(null) }, t('repoCancel'))
          )
        )
      }

      // ---- rendering helpers ------------------------------------------------
      const renderOutputs = (node, nodeId) => {
        const data = node.data || {}
        if (node.type === 'start') {
          const variables = Array.isArray(data.variables) ? data.variables : []
          return h('div', null,
            variables.map((variable, index) => h('div', { key: index, style: { border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25))', borderRadius: 8, padding: 8, marginBottom: 8 } },
              h('div', { style: { display: 'flex', gap: 6, marginBottom: 6 } },
                h(TextInput, { value: variable.name, placeholder: t('varName'), onChange: (value) => patchData(nodeId, { variables: variables.map((v, i) => (i === index ? Object.assign({}, v, { name: value }) : v)) }) }),
                h(Select, {
                  value: variable.type || 'text',
                  options: VAR_TYPES.map((type) => ({ value: type, label: type })),
                  onChange: (value) => patchData(nodeId, { variables: variables.map((v, i) => (i === index ? Object.assign({}, v, { type: value }) : v)) }),
                }),
                h('button', { type: 'button', className: 'dwf-btn dwf-btn-ghost', title: t('remove'), onClick: () => patchData(nodeId, { variables: variables.filter((_, i) => i !== index) }) }, '×')
              ),
              h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, whiteSpace: 'nowrap' } },
                  h('input', {
                    type: 'checkbox',
                    checked: !!variable.required,
                    onChange: (e) => patchData(nodeId, { variables: variables.map((v, i) => (i === index ? Object.assign({}, v, { required: e.target.checked }) : v)) }),
                  }),
                  t('varRequired')
                ),
                h(TextInput, { value: variable.default === undefined ? '' : variable.default, placeholder: t('varDefault'), onChange: (value) => patchData(nodeId, { variables: variables.map((v, i) => (i === index ? Object.assign({}, v, { default: value }) : v)) }) })
              ),
              (variable.type === 'select') ? h('div', { style: { marginTop: 6 } },
                h(TextInput, {
                  value: Array.isArray(variable.options) ? variable.options.join(',') : '',
                  placeholder: t('varOptions'),
                  onChange: (value) => patchData(nodeId, { variables: variables.map((v, i) => (i === index ? Object.assign({}, v, { options: value.split(',').map((s) => s.trim()).filter(Boolean) }) : v)) }),
                })
              ) : null
            )),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => patchData(nodeId, { variables: variables.concat([{ name: 'var' + (variables.length + 1), type: 'text', required: false, default: '' }]) }) }, t('addVariable'))
          )
        }
        if (node.type === 'llm') {
          const providers = catalog.providers || []
          const repoList = Array.isArray(repoEntries) ? repoEntries : []
          const repoEntry = data.keyId ? repoList.find((entry) => entry.id === data.keyId) : null
          const providerInfo = providers.find((p) => p.id === data.provider)
          const dshModels = providerInfo && Array.isArray(providerInfo.models) ? providerInfo.models : []
          const sourceValue = data.keyId ? 'repo:' + data.keyId : (data.provider ? 'dsh:' + data.provider : '')
          const sourceOptions = [{ value: '', label: t('inherit') }]
            .concat(repoList.map((entry) => ({
              value: 'repo:' + entry.id,
              label: t('providerRepoGroup') + ': ' + (entry.name || entry.id) + ' (' + (Array.isArray(entry.models) ? entry.models.length : 0) + ')',
            })))
            .concat(data.keyId && !repoEntry ? [{ value: 'repo:' + data.keyId, label: t('repoMissingKey') }] : [])
            .concat(providers.map((p) => ({ value: 'dsh:' + p.id, label: t('providerDshGroup') + ': ' + (p.name || p.id) })))
          const renderModelField = () => {
            if (data.keyId) {
              if (!repoEntry) {
                return h('div', { style: { marginBottom: 8, fontSize: 12, color: 'var(--dsw-alias-state-error-primary,#d64545)' } }, t('repoMissingKey'))
              }
              const repoModels = Array.isArray(repoEntry.models) ? repoEntry.models : []
              const addValue = '__add_model_via_api__'
              const options = [{ value: '', label: repoModels.length > 0 ? '—' : t('repoModelsEmpty') }]
                .concat(repoModels.map((model) => ({
                  value: model.id,
                  label: model.name && model.name !== model.id ? model.name + ' (' + model.id + ')' : model.id,
                })))
                .concat([{ value: addValue, label: t('addModelViaApi') }])
              return h(Field, { label: t('model') },
                h(Select, {
                  value: data.model || '',
                  options,
                  onChange: (value) => {
                    if (value === addValue) {
                      openAddModel(nodeId, data.keyId)
                      return
                    }
                    patchData(nodeId, { model: value })
                  },
                }),
                (addModel && addModel.nodeId === nodeId) ? renderAddModelForm() : null
              )
            }
            if (data.provider) {
              return h(Field, { label: t('model') },
                dshModels.length > 0
                  ? h(Select, {
                      value: data.model || '',
                      options: [{ value: '', label: '—' }].concat(dshModels.map((m) => ({ value: m.id, label: m.name || m.id }))),
                      onChange: (value) => patchData(nodeId, { model: value }),
                    })
                  : h(TextInput, { value: data.model || '', placeholder: t('model'), onChange: (value) => patchData(nodeId, { model: value }) })
              )
            }
            return null
          }
          return h('div', null,
            h(Field, { label: t('provider') },
              h(Select, {
                value: sourceValue,
                options: sourceOptions,
                onChange: (value) => {
                  setAddModel(null)
                  if (value.indexOf('repo:') === 0) patchData(nodeId, { keyId: value.slice(5), provider: '', model: '' })
                  else if (value.indexOf('dsh:') === 0) patchData(nodeId, { keyId: '', provider: value.slice(4), model: '' })
                  else patchData(nodeId, { keyId: '', provider: '', model: '' })
                },
              })
            ),
            renderModelField(),
            (data.keyId && repoEntry) ? h('div', { style: { marginBottom: 8, fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)' } },
              fmt(t, 'repoKeyHint', { hint: repoEntry.keyHint || '-' }) + ' · '
                + (repoEntry.protocol === 'anthropic' ? t('repoProtocolAnthropic') : t('repoProtocolOpenai')) + ' · '
                + (repoEntry.baseUrl || '')
            ) : null,
            h(Field, { label: t('systemPrompt') }, h(TextArea, { rows: 4, value: data.systemPrompt || '', onChange: (value) => patchData(nodeId, { systemPrompt: value }) })),
            h(Field, { label: t('prompt') }, h(TextArea, { rows: 6, value: data.prompt || '', onChange: (value) => patchData(nodeId, { prompt: value }) })),
            h(Field, { label: t('outputVar') }, h(TextInput, { value: data.outputVar || 'text', onChange: (value) => patchData(nodeId, { outputVar: value }) })),
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))' } }, t('templateHint'))
          )
        }
        if (node.type === 'code') {
          return h('div', null,
            h(Field, { label: t('code') }, h(TextArea, { rows: 14, mono: true, value: data.code || '', onChange: (value) => patchData(nodeId, { code: value }) })),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 } },
              h('button', {
                type: 'button', className: 'dwf-btn',
                onClick: () => openWorkspacePicker({ kind: 'node', nodeId }),
              }, t('workspaceFromFile')),
              data.sourceFile ? h('span', {
                style: {
                  fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', wordBreak: 'break-all',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                },
              }, t('workspaceSource') + ': ' + String(data.sourceFile)) : null
            ),
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', lineHeight: '16px' } }, t('codeHint'))
          )
        }
        if (node.type === 'http-request') {
          return h('div', null,
            h(Field, { label: t('method') },
              h(Select, { value: String(data.method || 'GET').toUpperCase(), options: HTTP_METHODS.map((m) => ({ value: m, label: m })), onChange: (value) => patchData(nodeId, { method: value }) })
            ),
            h(Field, { label: t('url') }, h(TextInput, { value: data.url || '', placeholder: 'https://', onChange: (value) => patchData(nodeId, { url: value }) })),
            h(Field, { label: t('headers') }, h(TextArea, { rows: 3, mono: true, value: asJsonText(data.headers), onChange: (value) => patchData(nodeId, { headers: value }) })),
            h(Field, { label: t('params') }, h(TextArea, { rows: 3, mono: true, value: asJsonText(data.params), onChange: (value) => patchData(nodeId, { params: value }) })),
            h(Field, { label: t('body') }, h(TextArea, { rows: 4, mono: true, value: asJsonText(data.body), onChange: (value) => patchData(nodeId, { body: value }) })),
            h(Field, { label: t('timeout') },
              h(TextInput, {
                value: data.timeoutMs === undefined ? 30000 : data.timeoutMs,
                onChange: (value) => {
                  const numeric = Number(value)
                  patchData(nodeId, { timeoutMs: Number.isFinite(numeric) ? numeric : 30000 })
                },
              })
            )
          )
        }
        if (node.type === 'if-else') {
          const cases = Array.isArray(data.cases) ? data.cases : []
          const updateCase = (caseIndex, mutator) => patchData(nodeId, {
            cases: cases.map((item, index) => {
              if (index !== caseIndex) return item
              const next = Object.assign({}, item)
              mutator(next)
              return next
            }),
          })
          return h('div', null,
            cases.map((item, caseIndex) => {
              const conditions = Array.isArray(item.conditions) ? item.conditions : []
              return h('div', { key: caseIndex, style: { border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25))', borderRadius: 8, padding: 8, marginBottom: 8 } },
                h('div', { style: { display: 'flex', gap: 6, marginBottom: 6 } },
                  h(TextInput, { value: item.id || '', placeholder: t('caseId'), onChange: (value) => setCaseId(nodeId, caseIndex, value) }),
                  h(Select, {
                    value: item.logicalOperator === 'or' ? 'or' : 'and',
                    options: [{ value: 'and', label: t('and') }, { value: 'or', label: t('or') }],
                    onChange: (value) => updateCase(caseIndex, (c) => { c.logicalOperator = value }),
                  }),
                  h('button', {
                    type: 'button', className: 'dwf-btn dwf-btn-ghost', title: t('remove'),
                    onClick: () => patchData(nodeId, { cases: cases.filter((_, index) => index !== caseIndex) }),
                  }, '×')
                ),
                h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', marginBottom: 4 } }, t('conditions')),
                conditions.map((condition, condIndex) => h('div', { key: condIndex, style: { display: 'flex', gap: 4, marginBottom: 4, alignItems: 'center' } },
                  h(TextInput, {
                    value: condition.variable || '',
                    placeholder: t('condVariable'),
                    onChange: (value) => updateCase(caseIndex, (c) => {
                      c.conditions = conditions.map((x, i) => (i === condIndex ? Object.assign({}, x, { variable: value }) : x))
                    }),
                  }),
                  h(Select, {
                    value: condition.operator || 'is',
                    options: OPERATORS.map((op) => ({ value: op, label: op })),
                    onChange: (value) => updateCase(caseIndex, (c) => {
                      c.conditions = conditions.map((x, i) => (i === condIndex ? Object.assign({}, x, { operator: value }) : x))
                    }),
                  }),
                  h(TextInput, {
                    value: condition.value === undefined ? '' : condition.value,
                    placeholder: t('condValue'),
                    onChange: (value) => updateCase(caseIndex, (c) => {
                      c.conditions = conditions.map((x, i) => (i === condIndex ? Object.assign({}, x, { value }) : x))
                    }),
                  }),
                  h('button', {
                    type: 'button', className: 'dwf-btn dwf-btn-ghost', title: t('remove'),
                    onClick: () => updateCase(caseIndex, (c) => { c.conditions = conditions.filter((_, i) => i !== condIndex) }),
                  }, '×')
                )),
                h('button', {
                  type: 'button', className: 'dwf-btn', style: { marginTop: 4 },
                  onClick: () => updateCase(caseIndex, (c) => { c.conditions = conditions.concat([{ variable: '', operator: 'is', value: '' }]) }),
                }, t('addCondition'))
              )
            }),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => addCase(nodeId) }, t('addCase'))
          )
        }
        if (node.type === 'end') {
          const outputs = Array.isArray(data.outputs) ? data.outputs : []
          return h('div', null,
            outputs.map((output, index) => h('div', { key: index, style: { display: 'flex', gap: 6, marginBottom: 6 } },
              h(TextInput, {
                value: output.name || '',
                placeholder: t('outputName'),
                onChange: (value) => patchData(nodeId, { outputs: outputs.map((o, i) => (i === index ? Object.assign({}, o, { name: value }) : o)) }),
              }),
              h(TextInput, {
                value: output.value === undefined ? '' : output.value,
                placeholder: '{{node.field}}',
                onChange: (value) => patchData(nodeId, { outputs: outputs.map((o, i) => (i === index ? Object.assign({}, o, { value }) : o)) }),
              }),
              h('button', {
                type: 'button', className: 'dwf-btn dwf-btn-ghost', title: t('remove'),
                onClick: () => patchData(nodeId, { outputs: outputs.filter((_, i) => i !== index) }),
              }, '×')
            )),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => patchData(nodeId, { outputs: outputs.concat([{ name: 'output', value: '' }]) }) }, t('addOutput'))
          )
        }
        return null
      }

      const selectedNode = current ? (current.nodes || []).find((n) => n.id === selectedId) : null

      const renderInspector = () => {
        if (!current) return h('div', { style: { padding: 12, fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('noWorkflowHint'))
        if (!selectedNode) return h('div', { style: { padding: 12, fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('noNodeSelected'))
        const node = selectedNode
        return h('div', { style: { padding: 12 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 } },
            h('span', { className: 'dwf-badge' }, typeLabel(t, node.type)),
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', overflow: 'hidden', textOverflow: 'ellipsis' } }, node.id),
            h('span', { style: { flex: 1 } }),
            h('button', {
              type: 'button', className: 'dwf-btn dwf-btn-danger', title: t('deleteNode'),
              onClick: () => {
                if (window.confirm(fmt(t, 'deleteNodeConfirm', { id: node.id }))) deleteNode(node.id)
              },
            }, t('deleteNode'))
          ),
          h(Field, { label: t('nodeTitle') },
            h(TextInput, { value: node.title || '', onChange: (value) => patchNode(node.id, (n) => { n.title = value }) })
          ),
          renderOutputs(node, node.id)
        )
      }

      const renderCanvas = () => {
        if (!current) {
          return h('div', { style: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexDirection: 'column', color: 'var(--dsw-alias-label-secondary,inherit)' } },
            h('div', { style: { fontSize: 13 } }, t('noWorkflowHint')),
            h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', onClick: newClick }, t('new'))
          )
        }
        const nodes = current.nodes || []
        const edges = current.edges || []
        const size = planeSize(nodes)
        return h('div', {
          ref: canvasRef,
          className: 'dwf-scroll',
          style: { flex: 1, minHeight: 0, overflow: 'auto', position: 'relative', background: 'var(--dsw-alias-fill-l1,rgba(127,127,127,.05))' },
          onMouseDown: (e) => { if (e.target === e.currentTarget) setSelectedId(null) },
        },
          h('div', {
            style: {
              position: 'relative',
              width: size.width,
              height: size.height,
              backgroundImage: 'radial-gradient(circle, rgba(127,127,127,.28) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            },
          },
            h('svg', { style: { position: 'absolute', left: 0, top: 0, width: size.width, height: size.height, overflow: 'visible', pointerEvents: 'none' } },
              edges.map((edge) => {
                const sourceNode = nodes.find((n) => n.id === edge.source)
                const targetNode = nodes.find((n) => n.id === edge.target)
                if (!sourceNode || !targetNode) return null
                const sx = (sourceNode.x || 0) + NODE_W
                const sy = outPortCenterY(sourceNode, edge.sourceHandle === undefined ? 'source' : edge.sourceHandle)
                const tx = (targetNode.x || 0)
                const ty = (targetNode.y || 0) + 34
                const dx = Math.max(50, Math.abs(tx - sx) * 0.5)
                const d = 'M ' + sx + ' ' + sy + ' C ' + (sx + dx) + ' ' + sy + ', ' + (tx - dx) + ' ' + ty + ', ' + tx + ' ' + ty
                return h('g', { key: edge.id || edgeKey(edge) },
                  h('path', { className: 'dwf-edge', d }),
                  h('path', {
                    className: 'dwf-edge-hit', d,
                    style: { pointerEvents: 'stroke' },
                    onClick: (e) => { e.stopPropagation(); deleteEdge(edge) },
                  })
                )
              })
            ),
            nodes.map((node) => {
              const selected = node.id === selectedId
              const outputs = outputsOf(node)
              return h('div', {
                key: node.id,
                className: 'dwf-node' + (selected ? ' dwf-node-selected' : ''),
                style: { left: node.x || 0, top: node.y || 0, width: NODE_W, minHeight: nodeHeight(node) },
                onMouseDown: (e) => startDrag(e, node),
              },
                h('div', {
                  style: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2))', fontSize: 12, fontWeight: 600, minHeight: 28, boxSizing: 'border-box' },
                },
                  h('span', { className: 'dwf-badge' }, typeLabel(t, node.type)),
                  h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, node.title || node.id)
                ),
                h('div', {
                  style: { padding: '6px 10px', fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', lineHeight: '16px', maxHeight: 48, overflow: 'hidden', wordBreak: 'break-word' },
                }, summaryOf(node, t)),
                h('div', {
                  className: 'dwf-port',
                  style: { left: -7, top: 28 },
                  title: t('inputPort'),
                  onMouseDown: (e) => { e.stopPropagation() },
                  onClick: (e) => { e.stopPropagation(); finishConnect(node) },
                }),
                outputs.map((output, index) => h('div', {
                  key: output.handle + '#' + index,
                  className: 'dwf-port' + (pending && pending.source === node.id && pending.handle === output.handle ? ' dwf-port-active' : ''),
                  style: { left: NODE_W - 5, top: outPortTop(node, index) },
                  title: output.label ? t('outputPort') + ': ' + output.label : t('outputPort'),
                  onMouseDown: (e) => { e.stopPropagation() },
                  onClick: (e) => { e.stopPropagation(); startConnection(node, output.handle) },
                }))
              )
            })
          )
        )
      }

      const renderRunPanel = () => {
        if (!runOpen || !current) return null
        const result = runResult
        return h('div', {
          style: { borderTop: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))', padding: 10, maxHeight: '46%', overflow: 'auto', flexShrink: 0 },
        },
          h('div', { style: { display: 'flex', gap: 8, marginBottom: 6 } },
            h('div', { style: { flex: 1 } },
              h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 3 } }, t('inputs')),
              h(TextArea, { rows: 3, mono: true, value: runInputs, onChange: setRunInputs })
            ),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'flex-end' } },
              h('button', { type: 'button', className: 'dwf-btn', onClick: fillDefaults }, t('fillDefaults')),
              h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', disabled: busy, onClick: run }, busy ? t('running') : t('run')),
              result ? h('button', { type: 'button', className: 'dwf-btn', onClick: () => setRunResult(null) }, t('clear')) : null
            )
          ),
          h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))', marginBottom: 6 } }, t('inputsHint')),
          result
            ? h('div', null,
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, fontSize: 12, fontWeight: 600 } },
                  h('span', { className: 'dwf-badge ' + (result.status === 'succeeded' ? 'dwf-badge-ok' : 'dwf-badge-err') }, result.status === 'succeeded' ? t('ok') : t('failed')),
                  typeof result.ms === 'number' ? h('span', { style: { fontSize: 11, fontWeight: 400, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('runtime') + ': ' + result.ms + 'ms') : null
                ),
                result.error ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-state-error-primary,#d64545)', marginBottom: 4, whiteSpace: 'pre-wrap' } }, result.error) : null,
                h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 2 } }, t('outputs')),
                h('pre', { style: { margin: '0 0 6px', padding: 8, borderRadius: 8, background: 'var(--dsw-alias-fill-l1,rgba(127,127,127,.08))', fontSize: 11, overflow: 'auto', maxHeight: 140 } }, JSON.stringify(result.outputs || {}, null, 2)),
                (Array.isArray(result.trace) && result.trace.length > 0)
                  ? h('div', null,
                      h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)', marginBottom: 2 } }, t('trace')),
                      result.trace.map((entry, index) => h('div', {
                        key: index,
                        style: { fontSize: 11, lineHeight: '18px', color: entry.status === 'succeeded' ? 'inherit' : 'var(--dsw-alias-state-error-primary,#d64545)' },
                      }, (entry.status === 'succeeded' ? '\u2713 ' : '\u2717 ') + (entry.title || entry.nodeId) + ' [' + entry.type + '] ' + entry.ms + 'ms' + (entry.error ? ' — ' + entry.error : '')))
                    )
                  : null
              )
            : h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('noResult'))
        )
      }

      const renderSidebar = () => {
        const unsavedCurrent = current && !current.id
        return h('div', { style: { width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))' } },
          h('div', { style: { display: 'flex', gap: 6, padding: 10, flexWrap: 'wrap', borderBottom: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2))' } },
            h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', onClick: newClick }, t('new')),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => { if (fileRef.current) fileRef.current.click() } }, t('import')),
            h('input', { ref: fileRef, type: 'file', accept: 'application/json,.json', style: { display: 'none' }, onChange: onImportFile })
          ),
          h('div', { className: 'dwf-scroll', style: { flex: 1, overflowY: 'auto', padding: 8 } },
            loading ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)', padding: 4 } }, t('loading')) : null,
            unsavedCurrent ? h('div', {
              style: {
                display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6, marginBottom: 4,
                border: '1px solid var(--dsw-alias-state-business-primary,#3b6fe0)',
                background: 'var(--dsw-alias-fill-l1,rgba(127,127,127,.08))',
              },
            },
              h('span', { style: { flex: 1, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, current.name || t('unsavedNew')),
              h('span', { className: 'dwf-badge dwf-badge-warn' }, t('unsaved'))
            ) : null,
            (workflows.length === 0 && !unsavedCurrent && !loading)
              ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary,inherit)', padding: 4 } }, t('noWorkflowHint'))
              : workflows.map((wf) => h('div', {
                  key: wf.id,
                  style: {
                    display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6, marginBottom: 4, cursor: 'pointer',
                    border: (current && current.id === wf.id) ? '1px solid var(--dsw-alias-state-business-primary,#3b6fe0)' : '1px solid transparent',
                    background: (current && current.id === wf.id) ? 'var(--dsw-alias-fill-l1,rgba(127,127,127,.08))' : 'transparent',
                  },
                  onClick: () => { void selectWorkflow(wf.id) },
                },
                  h('div', { style: { flex: 1, minWidth: 0 } },
                    h('div', { style: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, wf.name || wf.id),
                    h('div', { style: { fontSize: 10, color: 'var(--dsw-alias-label-tertiary,inherit)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, wf.id)
                  ),
                  h('button', {
                    type: 'button', className: 'dwf-btn dwf-btn-ghost dwf-btn-danger', title: t('delete'),
                    onMouseDown: (e) => e.stopPropagation(),
                    onClick: (e) => { e.stopPropagation(); void removeWorkflow(wf) },
                  }, '\u00d7')
                ))
          )
        )
      }

      const renderMain = () => {
        if (!current) {
          return h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' } },
            renderCanvas()
          )
        }
        return h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', flexWrap: 'wrap', borderBottom: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))' } },
            h('div', { style: { width: 220, flexShrink: 0 } },
              h(TextInput, { value: current.name || '', placeholder: t('name'), onChange: (value) => update((wf) => { wf.name = value }) })
            ),
            h('span', { className: 'dwf-badge ' + (dirty ? 'dwf-badge-warn' : 'dwf-badge-ok') }, dirty ? t('unsaved') : t('saved')),
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'dwf-btn', disabled: busy, onClick: () => { void validate() } }, t('validate')),
            h('button', { type: 'button', className: 'dwf-btn dwf-btn-primary', disabled: busy, onClick: () => { void save() } }, t('save')),
            h('button', { type: 'button', className: 'dwf-btn', onClick: () => setRunOpen((v) => !v) }, t('run')),
            h('button', { type: 'button', className: 'dwf-btn', onClick: exportWorkflow }, t('export'))
          ),
          status ? h('div', {
            style: {
              padding: '4px 10px', fontSize: 12, whiteSpace: 'pre-wrap',
              color: status.kind === 'error' ? 'var(--dsw-alias-state-error-primary,#d64545)' : 'var(--dsw-alias-state-success-primary,#1a8f5a)',
            },
          }, status.text) : null,
          (validErrors && validErrors.length > 0) ? h('div', {
            style: {
              margin: '6px 10px 0', padding: 8, borderRadius: 8, fontSize: 12, whiteSpace: 'pre-wrap',
              border: '1px solid var(--dsw-alias-state-error-primary,#d64545)',
              color: 'var(--dsw-alias-state-error-primary,#d64545)',
              background: 'var(--dsw-alias-fill-l1,rgba(127,127,127,.06))',
            },
          }, validErrors.map((error, index) => h('div', { key: index }, '• ' + error))) : null,
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary,inherit)' } }, t('addNode') + ':'),
            NODE_TYPES.map((type) => h('button', {
              key: type, type: 'button', className: 'dwf-btn', onClick: () => addNode(type),
            }, typeLabel(t, type))),
            h('span', { style: { borderLeft: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))', height: 18, margin: '0 2px' } }),
            h('button', {
              type: 'button', className: 'dwf-btn', disabled: busy,
              onClick: () => openWorkspacePicker({ kind: 'new' }),
            }, t('workspaceImport'))
          ),
          h('div', { style: { padding: '0 10px 6px', fontSize: 11, color: pending ? 'var(--dsw-alias-state-business-primary,#3b6fe0)' : 'var(--dsw-alias-label-secondary,rgba(127,127,127,.95))' } },
            pending ? t('connecting') : t('connectHint')
          ),
          renderCanvas(),
          renderRunPanel()
        )
      }

      const panelStyle = Object.assign({
        display: open ? 'flex' : 'none',
        position: 'fixed', zIndex: 2147483000,
        flexDirection: 'column', overflow: 'hidden',
        width: 'min(1360px, 96vw)', height: 'min(920px, 94vh)',
        borderRadius: 12, border: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))',
        background: 'var(--dsw-alias-bg-base,#fff)', color: 'var(--dsw-alias-label-primary,#111)',
        boxShadow: '0 24px 80px rgba(0,0,0,.5)',
        pointerEvents: 'auto',
      }, fullscreen
        ? { left: 0, top: 0, width: '100vw', height: '100vh', transform: 'none', borderRadius: 0, border: 'none', boxShadow: 'none' }
        : panelPos
          ? { left: panelPos.x, top: panelPos.y }
          : { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' })

      const panel = h('div', {
        ref: panelRef,
        className: 'dwf-panel',
        style: panelStyle,
      },
        h('div', {
          title: t('dragHint'),
          onMouseDown: startWindowDrag,
          onDoubleClick: () => { if (!fullscreenRef.current) setPanelPos(null) },
          style: {
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
            borderBottom: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))', flexShrink: 0,
            cursor: fullscreen ? 'default' : 'move', userSelect: 'none',
          },
        },
          h('span', { style: { color: 'var(--dsw-alias-label-tertiary,#8a8f98)', fontSize: 14, letterSpacing: 1, lineHeight: 1 } }, '⋮⋮'),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600 } }, FlowIcon(), t('title'), serverVersion ? h('span', { style: { fontSize: 12, fontWeight: 500, color: 'var(--dsw-alias-label-tertiary,#8a8f98)' } }, 'v' + serverVersion) : null),
          h('span', { style: { flex: 1 } }),
          h('button', {
            type: 'button', className: 'dwf-btn dwf-btn-ghost',
            onClick: () => setView((value) => (value === 'repo' ? 'workflow' : 'repo')),
          }, view === 'repo' ? t('repoBack') : t('repoOpen')),
          h('button', {
            type: 'button', className: 'dwf-btn dwf-btn-ghost', title: fullscreen ? t('exitFullscreen') : t('fullscreen'),
            onClick: toggleFullscreen,
          }, fullscreen ? t('exitFullscreen') : t('fullscreen')),
          h('button', { type: 'button', className: 'dwf-btn dwf-btn-ghost', onClick: () => setUi({ open: false }) }, t('close'))
        ),
        (view === 'repo')
          ? h(RepoPage, { t, entries: repoEntries, setEntries: setRepoEntries })
          : h('div', { style: { flex: 1, minHeight: 0, display: 'flex' } },
              renderSidebar(),
              renderMain(),
              h('div', {
                className: 'dwf-scroll',
                style: {
                  width: 300, flexShrink: 0, overflowY: 'auto',
                  borderLeft: '1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))',
                  display: 'flex', flexDirection: 'column',
                },
              },
                h('div', {
                  style: { padding: '8px 12px', fontSize: 12, fontWeight: 600, borderBottom: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2))' },
                }, t('inspector')),
                renderInspector()
              )
            ),
        workspacePicker ? h(WorkspacePicker, {
          picker: workspacePicker,
          t,
          onClose: closeWorkspacePicker,
          onNavigate: (nextPath) => { void loadWorkspace(workspacePicker.target, nextPath) },
          onRefresh: () => { void loadWorkspace(workspacePicker.target, workspacePicker.path) },
          onPick: (entry) => { void importWorkspaceFile(entry) },
        }) : null
      )
      // Portal to <body> so the window sits above every DSH layer, including
      // the Windows caption menu (fixed, z-index 1100) and the frame overlay layer.
      const canPortal = typeof document !== 'undefined' && document.body
      return canPortal ? ReactDOM.createPortal(panel, document.body) : panel
    }

    function ShellOverlay(props) {
      const state = useStore(uiStore)
      return h(Studio, { open: state.open, sessionId: state.sessionId, t: props.t })
    }

    function apply(ctx) {
      ensureStyles()
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dify-workflow: dictionaries')
      const t = ctx.locale.bind(NS)
      runtime = { ctx, t }
      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'dify-workflow',
        order: 50,
        label: () => t('open'),
        locale: NS,
      }, HeaderButton))
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'dify-workflow',
        order: 100,
        label: () => t('title'),
        locale: NS,
      }, ShellOverlay))
    }

    exports.inject = ['slots', 'locale']
    exports.apply = apply
    return module.exports
  },
})
