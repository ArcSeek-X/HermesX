/**
 * 繁體中文（zh-Hant）文案：column 命名空间。
 * 由 uiText-zh-Hant.ts 按 uiText-zh/ 分片结构拆分，经 uiText-zh-Hant/index.ts 聚合；key 与中文分片逐一对齐。
 */

export const columnZhHant = {
  'decisionSignals.portfolioColumn': 'AI 建议', // 【页面】AI建议-持倉 AI 建议列名
  'stockMetricView.column.rowNumber': '序號', // 【页面】度量視圖-列頭：序號
  'stockMetricView.column.market': '市場', // 【页面】度量視圖-列頭：市場
  'stockMetricView.column.code': '代碼', // 【页面】度量視圖-列頭：代碼
  'stockMetricView.column.name': '名稱', // 【页面】度量視圖-列頭：名稱
  'stockMetricView.column.price': '最新價', // 【页面】度量視圖-列頭：最新價
  'stockMetricView.column.changePct': '漲跌幅', // 【页面】度量視圖-列頭：漲跌幅
  'stockMetricView.column.volume': '成交量', // 【页面】度量視圖-列頭：成交量
  'stockMetricView.column.relativeVolume': '量比', // 【页面】度量視圖-列頭：量比
  'stockMetricView.column.totalMarketCap': '總市值', // 【页面】度量視圖-列頭：總市值
  'stockMetricView.column.peRatioTTM': '市盈率(TTM)', // 【页面】度量視圖-列頭：市盈率 TTM
  'stockMetricView.column.epsDiluted': '每股收益', // 【页面】度量視圖-列頭：每股收益（當期）
  'stockMetricView.column.epsGrowthTtmYoyPct': 'EPS增長(TTM同比)', // 【页面】度量視圖-列頭：EPS 增長 TTM 同比
  'stockMetricView.column.dividendYieldPct': '股息率', // 【页面】度量視圖-列頭：股息率
  'stockMetricView.column.industry': '所屬板塊', // 【页面】度量視圖-列頭：所屬板塊
  'stockMetricView.column.analystRating': '分析師評級', // 【页面】度量視圖-列頭：分析師評級
  'stockMetricView.column.source': '數據來源', // 【页面】度量視圖-列頭：數據來源
  "orgManagement.column.name": "組織名稱",
  "orgManagement.column.shortName": "組織簡稱",
  "orgManagement.column.code": "組織編碼",
  "orgManagement.column.nature": "組織性質",
  "orgManagement.column.type": "組織類型",
  "orgManagement.column.leader": "負責人",
  "orgManagement.column.phone": "聯絡電話",
  "orgManagement.column.email": "電子郵件",
  "orgManagement.column.sort": "顯示排序",
  "orgManagement.column.status": "啟用狀態",
  "orgManagement.column.remark": "備註",
  "orgManagement.column.parent": "上級組織",
  "orgManagement.column.enterprise": "所屬企業ID",

  // userManagement.* 使用者管理頁：表格列頭 / 表單欄位標籤
  "userManagement.column.keyword": "關鍵字",
  "userManagement.column.userAccount": "登入帳號",
  "userManagement.column.userNameAndAccount": "姓名和帳號",
  "userManagement.column.userName": "使用者姓名",
  "userManagement.column.userNickname": "花名",
  "userManagement.column.userPassword": "初始密碼",
  "userManagement.column.userPhone": "聯絡電話",
  "userManagement.column.userEmail": "使用者信箱",
  "userManagement.column.userAvatar": "頭像網址",
  "userManagement.column.userSex": "性別",
  "userManagement.column.userAge": "年齡",
  "userManagement.column.userCertificateType": "證件類型",
  "userManagement.column.userCertificateNumber": "證件號碼",
  "userManagement.column.organization": "所屬組織",
  "userManagement.column.organizationName": "所屬組織",
  "userManagement.column.userPosition": "崗位",
  "userManagement.column.userJob": "職位",
  "userManagement.column.userEmploymentState": "在職狀態",
  "userManagement.column.userStatus": "帳號狀態",
  "userManagement.column.userOrder": "排序",
  "userManagement.column.userRemark": "備註",

  // dictManagement.* 資料字典頁：表格列頭 / 編輯彈窗欄位標籤
  "dictManagement.column.name": "名稱",
  "dictManagement.column.code": "編碼",
  "dictManagement.column.value": "鍵值",
  "dictManagement.column.status": "狀態",
  "dictManagement.column.sort": "排序",
  "dictManagement.column.remark": "備註",
  "dictManagement.column.default": "預設值",
  "dictManagement.column.createdAt": "建立時間",
  "dictManagement.column.actions": "操作",
} as const;
