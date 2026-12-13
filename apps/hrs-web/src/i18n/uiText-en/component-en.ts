/**
 * 英文（en）文案：component 命名空间。
 * 由 uiText-en.ts 按 uiText-zh/ 分片结构拆分，经 uiText-en/index.ts 聚合；key 与中文分片逐一对齐。
 */

export const componentEn = {
  'component.searchConditions.more': 'More',
  'component.searchConditions.less': 'Less',
  'component.searchConditions.query': 'Search',
  'component.searchConditions.reset': 'Reset',
  'component.LiveCalendar.allDay': 'All day', // calendar event all-day marker
  'component.LiveCalendar.calendarType.FD': 'Economic Data', // event type: economic indicator
  'component.LiveCalendar.calendarType.FE': 'Event', // event type: financial event
  'component.LiveCalendar.country': 'Country', // List view column header: country
  'component.LiveCalendar.drawer.actual': 'Actual', // detail drawer: actual value
  'component.LiveCalendar.drawer.forecast': 'Forecast', // detail drawer: forecast value
  'component.LiveCalendar.drawer.previous': 'Previous', // detail drawer: previous value
  'component.LiveCalendar.drawer.source': 'Source', // detail drawer: source
  'component.LiveCalendar.drawer.sourceName': 'Wallstreetcn', // detail drawer: data source name (link text)
  'component.LiveCalendar.drawer.noSummary': 'No details available', // detail drawer: placeholder when event has no summary/foresight
  'component.LiveCalendar.empty': 'No calendar events this month', // empty: no events this month
  'component.LiveCalendar.emptyImportance': 'No events matching the importance filter, try lowering it', // empty: importance filter has no results
  'component.LiveCalendar.filter.apply': 'Apply', // filter panel: apply button
  'component.LiveCalendar.filter.button': 'Filter', // filter toggle button
  'component.LiveCalendar.filter.country': 'Country/Region', // filter panel: country / region
  'component.LiveCalendar.filter.country.all': 'All countries/regions', // filter panel: "all" option of country select
  'component.LiveCalendar.filter.importance': 'Importance', // filter panel: multi-select importance
  'component.LiveCalendar.filter.importance.none': 'None', // filter panel: importance 0 (source provides no level)
  'component.LiveCalendar.filter.keyword': 'Keyword', // filter panel: title keyword
  'component.LiveCalendar.filter.keywordPlaceholder': 'Search news title', // filter panel: keyword input placeholder
  'component.LiveCalendar.filter.reset': 'Reset', // filter panel: reset button
  'component.LiveCalendar.filter.type': 'Type', // filter panel: event type tri-state
  'component.LiveCalendar.filter.type.all': 'All', // filter panel: event type "all"
  'component.LiveCalendar.importance': 'Importance', // List view column header: importance
  'component.LiveCalendar.includeEconomicData': 'Show economic data', // toggle: show FD economic data
  'component.LiveCalendar.list.columns.time': 'Time', // List view column header: time
  'component.LiveCalendar.list.columns.title': 'Title', // List view column header: news title
  'component.LiveCalendar.loading': 'Loading…', // loading copy during internal month navigation
  'component.LiveCalendar.more': 'More info', // calendar cell overflow "+N" label
  'component.LiveCalendar.nextMonth': 'Next month', // List view nav: next
  'component.LiveCalendar.prevMonth': 'Previous month', // List view nav: previous
  'component.LiveCalendar.today': 'Today', // month switch: back to today
  'component.runFlow.drawerTitle': 'Run Flow',
  'component.runFlow.durationMinutes': '{value} min',
  'component.runFlow.durationMs': '{value} ms',
  'component.runFlow.durationSeconds': '{value} sec',
  'component.runFlow.edge.control': 'Control',
  'component.runFlow.edge.data': 'Data',
  'component.runFlow.edge.fallback': 'Fallback',
  'component.runFlow.edge.retry': 'Retry',
  'component.runFlow.edgeLabel.details': 'Details',
  'component.runFlow.edgeLabel.invoke': 'Invoke',
  'component.runFlow.emptyDescription': 'Select an active task or historical report to inspect its run flow.',
  'component.runFlow.emptySnapshotDescription': 'This snapshot has no nodes or events; missing diagnostics show as a skeleton or empty state.',
  'component.runFlow.emptySnapshotTitle': 'No run-flow details yet',
  'component.runFlow.emptyTitle': 'No run flow',
  'component.runFlow.errorTitle': 'Run flow failed to load',
  'component.runFlow.events.count': '{count} events',
  'component.runFlow.events.empty': 'No events match this filter.',
  'component.runFlow.events.filter.all': 'All',
  'component.runFlow.events.filter.cancelled': 'Cancel',
  'component.runFlow.events.filter.fallback': 'Fallback/retry',
  'component.runFlow.events.filter.important': 'Key',
  'component.runFlow.events.filter.problems': 'Failures/warnings',
  'component.runFlow.events.filters': 'Event filters',
  'component.runFlow.events.openNode': 'View node linked to event {title}',
  'component.runFlow.events.title': 'Event stream',
  'component.runFlow.eyebrow': 'RUN FLOW',
  'component.runFlow.graph.collapse': 'Collapse',
  'component.runFlow.graph.collapseNode': 'Collapse {label} attempts',
  'component.runFlow.graph.description': 'Auto-layered lanes show entry, data sources, analysis engines, and artifact paths.',
  'component.runFlow.graph.expand': 'Expand',
  'component.runFlow.graph.expandNode': 'Expand {label} attempts',
  'component.runFlow.graph.nodeAria': '{label} node, status {status}',
  'component.runFlow.graph.startedAt': 'Start',
  'component.runFlow.graph.title': 'Run topology',
  'component.runFlow.historyDrawerTitle': '{stock} history run flow',
  'component.runFlow.loadingDescription': 'Reading the task snapshot, run diagnostics, and event path.',
  'component.runFlow.loadingTitle': 'Loading run flow',
  'component.runFlow.nodeDetails.attemptList': 'Run attempts',
  'component.runFlow.nodeDetails.attempts': 'Attempts',
  'component.runFlow.nodeDetails.blockScores': 'Block scores',
  'component.runFlow.nodeDetails.close': 'Close node details',
  'component.runFlow.nodeDetails.collapseAttempts': 'Collapse attempts',
  'component.runFlow.nodeDetails.column.duration': 'Duration',
  'component.runFlow.nodeDetails.column.name': 'Name',
  'component.runFlow.nodeDetails.column.records': 'Records',
  'component.runFlow.nodeDetails.column.status': 'Status',
  'component.runFlow.nodeDetails.column.time': 'Time',
  'component.runFlow.nodeDetails.contextBlocks': 'Context inputs',
  'component.runFlow.nodeDetails.contextQuality': 'Context quality',
  'component.runFlow.nodeDetails.count.available': 'Available',
  'component.runFlow.nodeDetails.count.degraded': 'Degraded',
  'component.runFlow.nodeDetails.count.fallback': 'Fallback',
  'component.runFlow.nodeDetails.count.missing': 'Missing',
  'component.runFlow.nodeDetails.count.partial': 'Partial',
  'component.runFlow.nodeDetails.count.skipped': 'Skipped',
  'component.runFlow.nodeDetails.duration': 'Duration',
  'component.runFlow.nodeDetails.empty': 'Select a node to inspect details.',
  'component.runFlow.nodeDetails.endedAt': 'Ended',
  'component.runFlow.nodeDetails.expandAttempts': 'Expand attempts',
  'component.runFlow.nodeDetails.kind': 'Kind',
  'component.runFlow.nodeDetails.metadata': 'Metadata',
  'component.runFlow.nodeDetails.overallScore': 'Overall score',
  'component.runFlow.nodeDetails.provider': 'Provider',
  'component.runFlow.nodeDetails.qualityLevel': 'Level',
  'component.runFlow.nodeDetails.recordCount': 'Records',
  'component.runFlow.nodeDetails.startedAt': 'Started',
  'component.runFlow.nodeDetails.title': 'Node details',
  'component.runFlow.nodeDetails.version': 'Version',
  'component.runFlow.nodeKind.analysis': 'Analysis',
  'component.runFlow.nodeKind.artifact': 'Artifact',
  'component.runFlow.nodeKind.dataSource': 'Data source',
  'component.runFlow.nodeKind.entry': 'Entry',
  'component.runFlow.nodeKind.model': 'Model',
  'component.runFlow.nodeKind.notification': 'Notification',
  'component.runFlow.nodeKind.queue': 'Queue',
  'component.runFlow.open': 'View run flow',
  'component.runFlow.openHistoryAria': 'View run flow for history record {recordId}',
  'component.runFlow.refresh': 'Refresh',
  'component.runFlow.refreshing': 'Refreshing',
  'component.runFlow.retry': 'Reload',
  'component.runFlow.severity.danger': 'Danger',
  'component.runFlow.severity.info': 'Info',
  'component.runFlow.severity.success': 'Success',
  'component.runFlow.severity.warning': 'Warning',
  'component.runFlow.status.cancelRequested': 'Cancel requested',
  'component.runFlow.status.cancelled': 'Cancelled',
  'component.runFlow.status.degraded': 'Degraded',
  'component.runFlow.status.failed': 'Failed',
  'component.runFlow.status.fallback': 'Fallback',
  'component.runFlow.status.pending': 'Pending',
  'component.runFlow.status.running': 'Running',
  'component.runFlow.status.skipped': 'Skipped',
  'component.runFlow.status.success': 'Success',
  'component.runFlow.status.timeout': 'Timeout',
  'component.runFlow.status.unknown': 'Unknown',
  'component.runFlow.summary.dataSources': 'Data sources',
  'component.runFlow.summary.elapsed': 'Elapsed',
  'component.runFlow.summary.failedAttempts': 'Failed attempts',
  'component.runFlow.summary.fallbackCount': 'Fallback/retry',
  'component.runFlow.summary.generatedAt': 'Generated',
  'component.runFlow.summary.model': 'Model',
  'component.runFlow.summary.task': 'Task',
  'component.runFlow.summary.trace': 'Trace',
  'component.runFlow.taskDrawerTitle': '{stock} run flow',
  'component.runFlow.title': 'Data and information flow',
  'component.runFlow.valueUnavailable': 'Not recorded',
  'component.stockSearch.placeholder': 'Enter a stock code or name',
  'component.taskPanel.cancelRequested': 'Cancel requested',
  'component.taskPanel.cancelRequestedAria': 'Task cancel requested',
  'component.taskPanel.cancelled': 'Cancelled',
  'component.taskPanel.diagnostics': 'Diagnostics',
  'component.taskPanel.openRunFlow': 'View run flow',
  'component.taskPanel.openRunFlowAria': 'View {stock} run flow',
  'component.taskPanel.pending': 'Pending',
  'component.taskPanel.pendingAria': 'Task pending',
  'component.taskPanel.pendingTasks': '{count} pending',
  'component.taskPanel.processing': 'Processing',
  'component.taskPanel.processingAria': 'Task processing',
  'component.taskPanel.processingTasks': '{count} processing',
  'component.taskPanel.statusAria': 'Task status: {status}',
  'component.taskPanel.title': 'Analysis tasks',

  // ---- Dictionary category tree selector (DictCategoryTreeSelect) ----
  'component.dictCategoryTreeSelect.placeholder': 'Select a group', // 未选择分组时的占位提示
  'component.dictCategoryTreeSelect.empty': 'No groups available', // 分组树没有可选节点
  'component.dictCategoryTreeSelect.loadError': 'Could not load dictionary groups. Try again.', // 自行加载分组树失败时的提示

  // ---- 数据字典分组树组件 DictCategoryTree component.*（组件部分） ----
  'component.dictCategoryTree.search': 'Search name, code or pinyin',
  'component.dictCategoryTree.clearSearch': 'Clear group search',
  'component.dictCategoryTree.noMatch': 'No matching groups',
  'component.dictCategoryTree.addRoot': 'Add top-level group',
  'component.dictCategoryTree.createFirst': 'Create first group',
  'component.dictCategoryTree.all': 'All', // 虚拟“全部”节点文案
  'component.dictCategoryTree.category': 'Group', // 分组名称/可访问名称
  'component.dictCategoryTree.add': 'Add', // 新增分组按钮
  'component.dictCategoryTree.dropMenu.addDescription': 'Add a subgroup under this node', // 下拉菜单：新增下级说明
  'component.dictCategoryTree.dropMenu.sectionTitle': 'Actions', // 下拉菜单：常规操作分组标题
  'component.dictCategoryTree.dropMenu.dangerTitle': 'Danger zone', // 下拉菜单：危险操作分组标题
  'component.dictCategoryTree.dropMenu.edit': 'Edit', // 下拉菜单：编辑
  'component.dictCategoryTree.dropMenu.delete': 'Delete', // 下拉菜单：删除
  'component.dictCategoryTree.dropMenu.deleteDescription': 'Make sure this node has no children', // 下拉菜单：删除说明
  'component.dictCategoryTree.actions': 'Actions', // 节点操作菜单可访问名称后缀
  'component.dictCategoryTree.cancel': 'Cancel', // 取消按钮
  'component.dictCategoryTree.removeConfirm': 'Delete this group node? Deletion is rejected when it has child nodes or linked types.', // 删除确认提示
  'component.dictCategoryTree.delete.error': 'Failed to delete the node. Check the feature configuration or service and try again.', // 删除树节点失败提示
  'component.dictCategoryTree.delete.error.categoryInUse': 'This group node still has linked types and cannot be deleted.', // 删除树节点：仍有关联分类
  'component.dictCategoryTree.delete.error.hasChildren': 'This group node has child nodes and cannot be deleted.', // 删除树节点：仍有下级节点
  'component.dictCategoryTree.editor.create': 'Add Group',
  'component.dictCategoryTree.editor.edit': 'Edit Group',
  'component.dictCategoryTree.retry': 'Retry',
  'component.dictCategoryTree.editor.parent': 'Parent group',
  'component.dictCategoryTree.editor.root': 'No parent',
  'component.dictCategoryTree.editor.submit': 'Submit',
  'component.dictCategoryTree.editor.discard': 'Discard unsaved changes?',
  'component.dictCategoryTree.editor.discardMessage': 'Closing will discard the content you entered.',
  'component.dictCategoryTree.editor.discardConfirm': 'Discard',
  'component.dictCategoryTree.editor.field.name': 'Name',
  'component.dictCategoryTree.editor.field.code': 'Code',
  'component.dictCategoryTree.editor.field.sort': 'Order',
  'component.dictCategoryTree.editor.field.remark': 'Remark',
  'component.dictCategoryTree.feedback.error': 'Request failed. Check the service or configuration.',
  'component.dictCategoryTree.feedback.updated': 'Operation succeeded',
  'component.dictCategoryTree.feedback.refreshFailed': 'Saved, but refresh failed. Query again.',
  'component.dictCategoryTree.feedback.error.duplicate': 'Code or value already exists.',
  'component.dictCategoryTree.feedback.error.missing': 'Record not found or deleted.',
  'component.dictCategoryTree.feedback.error.immutable': 'Codes and values cannot change after creation',
  'component.dictCategoryTree.feedback.error.validation': 'Request failed. Check the service or configuration.',
  'component.dictCategoryTree.feedback.error.authentication': 'Request failed. Check the service or configuration.',
  'component.dictCategoryTree.feedback.error.requestCheck': 'Request failed. Check the service or configuration.',
  'component.dictCategoryTree.feedback.error.unavailable': 'Request failed. Check the service or configuration.',
  'component.dictCategoryTree.feedback.error.invalidResponse': 'Request failed. Check the service or configuration.',

  // ---- Dictionary selector (HrsDictSelect) ----
  'component.HrsDictSelect.status.disabled': 'This dictionary is disabled', // 分类停用提示
  'component.HrsDictSelect.status.empty': 'No options are available in this dictionary', // 启用但无选项提示
  'component.HrsDictSelect.status.loadError': 'Failed to load dictionary options', // 请求失败提示
  'component.HrsDictSelect.status.missing': 'This dictionary does not exist', // 分类缺失提示
  'component.HrsDictSelect.value.historical': 'Current value: {values}', // 当前未出现在选项中的编码

  // ---- User and employee picker (UserChoise) ----
  'component.userChoise.title': 'Select users/employees', // Picker title and default field placeholder
  'component.userChoise.selectedCount': 'Selected: {count}', // Number of selected users
  'component.userChoise.selection': 'Select', // Selection column heading
  'component.userChoise.remove': 'Remove', // Remove action on a selected user card
  'component.userChoise.queryError': 'Could not load users.', // User query failure message
  'component.userChoise.resolveError': 'Some selected users could not be loaded. Reselect them and confirm again.', // Selected user resolve failure
  'component.userChoise.discardTitle': 'Discard this selection?', // Discard confirmation title
  'component.userChoise.discardDescription': 'If you close the picker, your current selection will be lost.', // Discard confirmation message
  'component.userChoise.keepSelecting': 'Keep selecting', // Return to the picker
  'component.userChoise.discardConfirm': 'Discard and close', // Confirm discarding the selection

  // ---- Organization tree select (OrgTreeSelect) ----
  'component.orgTreeSelect.search': 'Search organizations', // 弹层搜索框占位符
  'component.orgTreeSelect.clearSearch': 'Clear organization search', // 搜索框清除按钮
  'component.orgTreeSelect.noMatch': 'No matching organizations', // 搜索无结果
  'component.orgTreeSelect.empty': 'No organizations', // 组织树为空
  'component.orgTreeSelect.loadError': 'Failed to load organizations. Please retry.', // 加载失败提示
  'component.orgTreeSelect.placeholder': 'Select organizations', // 未选组织占位
  'component.orgTreeSelect.triggerAria': 'Select organizations', // 触发器与树的可访问名称

} as const;
