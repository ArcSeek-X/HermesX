/**
 * 简体中文（zh）文案：页面表格列头。
 *
 * 只收录从属于页面的列头文案；组件内部列头仍留在 component-zh.ts。
 * 按所属页面分组，分组顺序与 page-zh.ts 中页面出现顺序一致，便于与页面文案对照。
 * orgManagement.column.* 同时作为组织管理编辑表单的字段标签使用。
 *
 * 由 uiText-zh.ts 按类别拆分，经 uiText-zh/index.ts 聚合；key 与三语主字典保持一致。
 */

export const columnZh = {
  // decisionSignals.* AI 建议页：持仓列头
  'decisionSignals.portfolioColumn': 'AI 建议', // 【页面】AI建议-持仓 AI 建议列名

  // stockMetricView.* 股票度量视图页：列头
  'stockMetricView.column.rowNumber': '序号', // 【页面】度量视图-列头：序号
  'stockMetricView.column.market': '市场', // 【页面】度量视图-列头：市场
  'stockMetricView.column.code': '代码', // 【页面】度量视图-列头：代码
  'stockMetricView.column.name': '名称', // 【页面】度量视图-列头：名称
  'stockMetricView.column.price': '最新价', // 【页面】度量视图-列头：最新价
  'stockMetricView.column.changePct': '涨跌幅', // 【页面】度量视图-列头：涨跌幅
  'stockMetricView.column.volume': '成交量', // 【页面】度量视图-列头：成交量
  'stockMetricView.column.relativeVolume': '量比', // 【页面】度量视图-列头：量比
  'stockMetricView.column.totalMarketCap': '总市值', // 【页面】度量视图-列头：总市值
  'stockMetricView.column.peRatioTTM': '市盈率(TTM)', // 【页面】度量视图-列头：市盈率 TTM
  'stockMetricView.column.epsDiluted': '每股收益', // 【页面】度量视图-列头：每股收益（当期）
  'stockMetricView.column.epsGrowthTtmYoyPct': 'EPS增长(TTM同比)', // 【页面】度量视图-列头：EPS 增长 TTM 同比
  'stockMetricView.column.dividendYieldPct': '股息率', // 【页面】度量视图-列头：股息率
  'stockMetricView.column.industry': '所属板块', // 【页面】度量视图-列头：所属板块
  'stockMetricView.column.analystRating': '分析师评级', // 【页面】度量视图-列头：分析师评级
  'stockMetricView.column.source': '数据来源', // 【页面】度量视图-列头：数据来源

  // orgManagement.* 组织管理页：表格列头 / 表单字段标签
  "orgManagement.column.name": "组织名称",
  "orgManagement.column.shortName": "组织简称",
  "orgManagement.column.code": "组织编码",
  "orgManagement.column.nature": "组织性质",
  "orgManagement.column.type": "组织类型",
  "orgManagement.column.leader": "负责人",
  "orgManagement.column.phone": "联系电话",
  "orgManagement.column.email": "邮箱",
  "orgManagement.column.sort": "显示排序",
  "orgManagement.column.status": "启用状态",
  "orgManagement.column.remark": "备注",
  "orgManagement.column.parent": "上级组织",
  "orgManagement.column.enterprise": "所属企业ID",

  // userManagement.* 用户管理页：表格列头 / 表单字段标签
  "userManagement.column.keyword": "关键词",
  "userManagement.column.userAccount": "登录账号",
  "userManagement.column.userNameAndAccount": "姓名和账号",
  "userManagement.column.userName": "用户姓名",
  "userManagement.column.userNickname": "花名",
  "userManagement.column.userPassword": "初始密码",
  "userManagement.column.userPhone": "联系电话",
  "userManagement.column.userEmail": "用户邮箱",
  "userManagement.column.userAvatar": "头像地址",
  "userManagement.column.userSex": "性别",
  "userManagement.column.userAge": "年龄",
  "userManagement.column.userCertificateType": "证件类型",
  "userManagement.column.userCertificateNumber": "证件号码",
  "userManagement.column.organization": "所属组织",
  "userManagement.column.organizationName": "所属组织",
  "userManagement.column.userPosition": "岗位",
  "userManagement.column.userJob": "职位",
  "userManagement.column.userEmploymentState": "在职状态",
  "userManagement.column.userStatus": "账号状态",
  "userManagement.column.userOrder": "排序",
  "userManagement.column.userRemark": "备注",

  // dictManagement.* 数据字典页：表格列头 / 编辑弹窗字段标签
  "dictManagement.column.name": "名称",
  "dictManagement.column.code": "编码",
  "dictManagement.column.value": "键值",
  "dictManagement.column.status": "状态",
  "dictManagement.column.sort": "排序",
  "dictManagement.column.remark": "备注",
  "dictManagement.column.default": "默认值",
  "dictManagement.column.createdAt": "创建时间",
  "dictManagement.column.actions": "操作",

} as const;
