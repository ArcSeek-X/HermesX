/**
 * 繁體中文（zh-Hant）文案：nav 命名空间。
 * 由 uiText-zh-Hant.ts 按 uiText-zh/ 分片结构拆分，经 uiText-zh-Hant/index.ts 聚合；key 与中文分片逐一对齐。
 */

export const navZhHant = {
  'layout.nav.development.docsSearchConditions.title': '公共篩選器',
  'layout.nav.development.docsSearchConditions.description': 'SearchConditions 全控件與JSON連動案例',
  'layout.nav.development.docsDateRangePicker.title': '日期範圍選擇器',
  'layout.nav.development.docsDateRangePicker.description': 'HrsDateRangePicker：範圍選擇、尺寸、清除、年份及時間範圍',
  'layout.nav.development.docsDatePicker.title': '日期選擇器',
  'layout.nav.development.docsDatePicker.description': 'HrsDatePicker 日期選擇器：尺寸、清除、禁用與範圍限制',
  'layout.nav.alerts.title': '告警', // 告警導航項
  'layout.nav.alerts.description': '規則、觸發記錄與通知嘗試', // 告警导航项描述
  'layout.nav.backtest.title': '回測', // 回測導航項
  'layout.nav.backtest.description': '回測任務與結果瀏覽', // 回测导航项描述
  'layout.nav.chat.title': '問股', // 問股導航項
  'layout.nav.chat.description': '多輪策略問答與歷史會話管理', // 问股导航项描述
  'layout.nav.codeTest.title': '測試', // 測試頁導航項
  'layout.nav.codeTest.description': '組件展示與聯調測試頁', // 测试导航项描述
  'layout.nav.index.title': '總覽', // 行情總覽導航項
  'layout.nav.index.description': 'A股、港股、美股、日韓市場行情與核心指標總覽', // 行情總覽導航項描述
  'layout.nav.market.title': '行情', // 行情一級分組導航項
  'layout.nav.market.description': '市場行情、指數總覽與板塊分析', // 行情一級分組導航項描述
  'layout.nav.emotion.title': '情緒', // 情緒一級分組導航項
  'layout.nav.emotion.description': '市場情緒與漲跌榜單', // 情緒一級分組導航項描述
  'layout.nav.boardlist.title': '漲跌榜', // 漲跌榜導航項
  'layout.nav.boardlist.description': '漲停與跌停榜單總覽', // 漲跌榜導航項描述
  'emotion.board.limitUp': '漲停榜單', // 漲跌榜頁 TAB：漲停榜單
  'emotion.board.limitDown': '跌停榜單', // 漲跌榜頁 TAB：跌停榜單
  'emotion.board.switch': '榜單切換', // 漲跌榜頁 TAB 切換無障礙標籤
  'emotion.board.col.code': '代碼', // 漲停榜單表頭：代碼
  'emotion.board.col.name': '名稱', // 漲停榜單表頭：名稱
  'emotion.board.col.price': '現價', // 漲停榜單表頭：現價
  'emotion.board.col.changePercent': '漲幅', // 漲停榜單表頭：漲幅
  'emotion.board.col.limitTime': '漲停時間', // 漲停榜單表頭：漲停時間
  'emotion.board.col.boards': '連板', // 漲停榜單表頭：連板
  'emotion.board.col.sealAmount': '封單額(億)', // 漲停榜單表頭：封單額
  'emotion.board.col.amount': '成交額(億)', // 漲停榜單表頭：成交額
  'emotion.board.col.turnoverRate': '換手率', // 漲跌停榜單表頭：換手率
  'emotion.board.col.industry': '所屬行業', // 漲跌停榜單表頭：所屬行業
  'emotion.board.col.limitDownTime': '跌停時間', // 跌停榜單表頭：跌停時間
  'emotion.board.kpi.limitUpCount': '漲停數量', // 漲停榜 KPI：漲停家數
  'emotion.board.kpi.maxBoards': '連板高度', // 漲停榜 KPI：最高連板數
  'emotion.board.kpi.sealAmount': '封單總額', // 漲停榜 KPI：封單資金合計
  'emotion.board.kpi.breakRate': '炸板率', // 漲停榜 KPI：炸板率（炸板股池資料待接入）
  'emotion.board.kpi.previousPremium': '昨日漲停溢價', // 漲停榜 KPI：昨日漲停股今日溢價（昨日漲停池資料待接入）
  'emotion.board.kpi.limitDownCount': '跌停數量', // 跌停榜 KPI：跌停家數
  'emotion.board.kpi.maxDownBoards': '跌停連板高度', // 跌停榜 KPI：最高連續跌停數
  'emotion.board.kpi.downSealAmount': '封停單總額', // 跌停榜 KPI：封停單資金合計
  'emotion.board.kpi.downTurnoverAmount': '跌停成交額', // 跌停榜 KPI：跌停股成交總額
  'emotion.board.kpi.avgTurnoverRate': '平均換手率', // 跌停榜 KPI：跌停股平均換手率
  'emotion.board.kpi.liquidityNote': '流動性參考', // 跌停榜 KPI：平均換手率輔助說明
  'emotion.board.kpi.boardsValue': '{count} 板', // 漲跌停榜單 KPI：連板高度取值
  'emotion.board.kpi.prevDayDelta': '較前日 {delta}', // 漲跌停榜單 KPI：較前一交易日變化
  'emotion.board.kpi.topBoardStock': '最高標 {name}', // 漲跌停榜單 KPI：最高連板標的名稱
  'emotion.board.kpi.sealRatio': '占成交 {ratio}', // 漲跌停榜單 KPI：封單總額占成交額比例
  'emotion.board.openKline': '查看 K 線', // 漲跌停榜單：代碼/名稱列點擊跳轉 K 線頁提示
  'layout.nav.stock.title': '個股', // 個股一級分組導航項
  'layout.nav.stock.description': '個股行情、K 線與多週期分析', // 個股一級分組導航項描述
  'dashboard.tab.a': 'A股', // 总览页市场TAB：A股
  'dashboard.tab.hkUs': '港美', // 总览页市场TAB：港美
  'dashboard.tab.jpKr': '日韓', // 总览页市场TAB：日韓
  'dashboard.marketSwitch': '市場切換', // 总览页市场TAB切换无障碍标签
  'layout.nav.decisionSignals.title': 'AI 建议', // AI 建议導航項
  'layout.nav.decisionSignals.description': 'AI 建議、風險與觀察條件', // AI 建议导航项描述
  'layout.nav.home.title': '首頁', // 首頁導航項
  'layout.nav.home.description': '股票分析與歷史報告工作臺', // 首页导航项描述
  'layout.nav.kline.title': 'K 线', // K 线導航項
  'layout.nav.kline.description': '個股 K 線走勢、技術指標與多週期分析', // K 线导航项描述
  'layout.nav.stockMetricView.title': '股票度量視圖', // 股票度量視圖導航項
  'layout.nav.stockMetricView.description': '瀏覽全市場股票度量數據，支援篩選、排序與匯出', // 股票度量視圖導航項描述
  'layout.nav.liveCalendar.title': '日曆', // 訊息日曆導航項
  'layout.nav.liveCalendar.description': '宏觀、財報、新股、活動等重要事件日曆', // 日曆導航項描述
  'layout.nav.liveNews.title': '快訊', // 即時快訊導航項
  'layout.nav.liveNews.description': '7x24 財經快訊，依頻道篩選與重要級過濾', // 快讯导航项描述
  'layout.nav.news.title': '資訊', // 資訊一級分組導航項
  'layout.nav.news.description': '財經資訊與日曆', // 資訊一級分組導航項描述
  'layout.nav.choose.title': '選股', // 選股一級分組導航項
  'layout.nav.choose.description': 'AI 對話選股與智能決策建議', // 選股一級分組導航項描述
  'layout.nav.trading.title': '交易', // 交易一級分組導航項
  'layout.nav.trading.description': '組合持倉與交易管理', // 交易一級分組導航項描述
  'layout.nav.portfolio.title': '持倉', // 持倉導航項
  'layout.nav.portfolio.description': '組合快照、手工錄入與風險分析', // 持仓导航项描述
  'layout.nav.review.title': '復盤', // 復盤導航項
  'layout.nav.review.description': '歷史復盤與大盤回顧', // 复盘导航项描述
  'layout.nav.screening.title': '選股', // 選股導航項
  'layout.nav.screening.description': 'AlphaSift 策略選股與候選研究', // 选股导航项描述
  'layout.nav.sectorAnalysis.title': '板塊', // 板塊分析導航項
  'layout.nav.sectorAnalysis.description': '板塊漲跌、資金流向與熱點追蹤', // 板块导航项描述
  'layout.nav.settings.title': '設定', // 設定導航項
  'layout.nav.settings.description': '系統配置、模型與認證管理', // 设置导航项描述
  'layout.nav.stockCloud.title': '個股雲圖', // 個股雲圖導航項
  'layout.nav.stockCloud.description': '個股雲圖與板塊分佈視覺化', // 个股云图导航项描述
  'layout.nav.usage.title': '用量', // 用量導航項
  'layout.nav.usage.description': 'LLM Token 消耗與模型呼叫明細', // 用量导航项描述
  'layout.nav.watchlist.title': '自選', // 自選導航項
  'layout.nav.watchlist.description': '自選股列表與行情追蹤', // 自选导航项描述
  'layout.nav.discover.title': '發現', // 發現者導航項
  'layout.nav.discover.description': '發現者模組：選股與掃描', // 發現者導航項描述
  'layout.nav.eodPicker.title': '尾盤選股', // 尾盤選股導航項
  'layout.nav.eodPicker.description': '一日持股法分析工具 · 篩選分時強勢股票', // 尾盤選股導航項描述
  'layout.nav.scanner.title': '信號掃描', // 信號掃描導航項
  'layout.nav.scanner.description': '統一併發控制、支持取消的技術信號掃描器', // 信號掃描導航項描述
  'layout.nav.userManagement.title': '使用者管理', // 系統管理-使用者管理導航項
  'layout.nav.userManagement.description': '管理系統使用者與帳號資訊', // 使用者管理導航項描述
  'layout.nav.orgManagement.title': '組織管理', // 系統管理-組織管理導航項
  'layout.nav.orgManagement.description': '管理部門與組織層級結構', // 組織管理導航項描述
  'layout.nav.menuManagement.title': '選單管理', // 系統管理-選單管理導航項
  'layout.nav.menuManagement.description': '維護系統選單與頁面入口', // 選單管理導航項描述
  'layout.nav.dictManagement.title': '資料字典', // 系統管理-資料字典導航項
  'layout.nav.dictManagement.description': '維護分組、分類與字典值', // 資料字典導航項描述
  'layout.nav.development.docsCheckbox.title': '複選框', // 複選框組件文檔導航項
  'layout.nav.development.docsCheckbox.description': 'HrsCheckbox 勾選框組件演示與用法', // 复选框导航项描述
  'layout.nav.development.docsRadio.title': '單選框', // 單選框組件文檔導航項
  'layout.nav.development.docsRadio.description': 'HrsRadio 單選組組件演示與用法', // 單選框導航項描述
  'layout.nav.development.docsHrsSwitch.title': '開關', // 開關組件文檔導航項
  'layout.nav.development.docsHrsSwitch.description': 'HrsSwitch 開關組件演示與用法', // 開關導航項描述
  'layout.nav.development.docsDrawer.title': '抽屜', // 抽屜組件文檔導航項
  'layout.nav.development.docsDrawer.description': 'HrsDrawer 側滑抽屜組件演示與用法', // 抽屉导航项描述
  'layout.nav.development.docsButton.title': '按鈕', // 按鈕組件文檔導航項
  'layout.nav.development.docsButton.description': 'HrsButton 通用按鈕組件演示與用法', // 按钮导航项描述
  'layout.nav.development.docsSelect.title': '選擇器', // 選擇器組件文檔導航項
  'layout.nav.development.docsSelect.description': 'HrsSelect 選擇器組件演示與用法', // 選擇器導航項描述
  'layout.nav.development.docsDictSelect.title': '字典選擇器', // 字典選擇器組件文檔導航項
  'layout.nav.development.docsDictSelect.description': 'HrsDictSelect 字典驅動的選擇器組件演示與用法', // 字典選擇器導航項描述
  'layout.nav.development.docsSeparator.title': '分隔線', // 分隔線組件文檔導航項
  'layout.nav.development.docsSeparator.description': 'Separator 分隔線組件演示與用法', // 分割线导航项描述
  'layout.nav.development.docsTree.title': '樹形組件',
  'layout.nav.development.docsTree.description': 'Tree 資料驅動樹：選取、操作選單與拖放',
  'layout.nav.development.docsDropdown.title': '下拉選單', // 下拉選單組件文件導航項
  'layout.nav.development.docsDropdown.description': 'HrsDropdown 資料驅動下拉選單演示與用法', // 下拉選單導航項描述
  'layout.nav.development.docsTable.title': '表格', // 表格組件文檔導航項
  'layout.nav.development.docsTable.description': 'Table 通用資料表格組件演示與用法', // 表格导航项描述
  'layout.nav.development.docsToast.title': '輕提示', // 輕提示組件文檔導航項
  'layout.nav.development.docsToast.description': 'Toast 命令式輕提示組件演示與用法', // 轻提示导航项描述
  'layout.nav.development.docsInlineToast.title': '內聯輕提示', // InlineToast 內聯輕提示組件文檔導航項
  'layout.nav.development.docsInlineToast.description': 'InlineToast 內聯輕提示組件演示與用法', // 內聯輕提示導航項描述
  'layout.nav.development.docsModal.title': '模態框', // 模態框組件文檔導航項
  'layout.nav.development.docsModal.description': 'Modal 模態框組件演示與用法', // 模态框导航项描述
  'layout.nav.development.docsAnimCard.title': '動畫卡片', // 動畫卡片組件文檔導航項
  'layout.nav.development.docsAnimCard.description': 'AnimCard 動畫卡片組件演示與用法', // 动画卡片导航项描述
  'layout.nav.development.docsNewsCard.title': '快訊卡片', // 快訊卡片組件文檔導航項
  'layout.nav.development.docsNewsCard.description': 'NewsCard 財經快訊卡片組件演示與用法', // 快讯卡片导航项描述
  'layout.nav.development.docsListCard.title': '列表卡片', // 列表卡片組件文檔導航項
  'layout.nav.development.docsListCard.description': 'ListCard 通用列表卡片組件演示與用法', // 列表卡片导航项描述
  'layout.nav.development.docsUserIdentityCard.title': '使用者身分卡',
  'layout.nav.development.docsUserIdentityCard.description': '顯示使用者頭像、姓名和帳號，示範儲存格、可關閉的小卡片及詳細卡片預留區。',
  'layout.nav.development.docsTabNav.title': '標籤頁', // 標籤頁組件文檔導航項
  'layout.nav.development.docsTabNav.description': 'TabNav 標籤頁導航組件演示與用法', // 标签页导航项描述
  'layout.nav.development.docsSideBar.title': '側邊欄', // 側邊欄組件文檔導航項
  'layout.nav.development.docsSideBar.description': 'SidebarNav 側邊導航組件演示與用法', // 侧边栏导航项描述
  'layout.nav.development.docsInput.title': '輸入框', // 輸入框組件文檔導航項
  'layout.nav.development.docsInput.description': 'Input 通用表單輸入組件演示與用法', // 輸入框導航項描述
  'layout.nav.development.docsTextArea.title': '文本域', // 文本域組件文檔導航項
  'layout.nav.development.docsTextArea.description': 'HrsTextArea 多行文本輸入組件演示與用法', // 文本域導航項描述
  'layout.nav.development.docsNumberField.title': '數字輸入框', // 數字輸入框組件文檔導航項
  'layout.nav.development.docsNumberField.description': 'NumberField 數字輸入組件演示與用法', // 數字輸入框導航項描述
  'layout.nav.development.docsCountryMarketSelect.title': '國家市場選擇', // 國家市場選擇組件文檔導航項
  'layout.nav.development.docsCountryMarketSelect.description': 'CountryMarketSelect 國家市場單選與多選組件演示與用法', // 國家市場選擇導航項描述
  'layout.nav.development.docsBasicTreeSelect.title': '基礎樹選擇器',
  'layout.nav.development.docsBasicTreeSelect.description': 'BasicTreeSelect 的受控單選、多選、初始值及節點搜尋範例',
  'layout.nav.development.docsOrgTreeSelect.title': '組織選擇器', // 組織選擇器組件文檔導航項
  'layout.nav.development.docsOrgTreeSelect.description': 'OrgTreeSelect 組織選擇器組件演示與用法', // 組織選擇器導航項描述
  'layout.nav.development.docsDictCategoryTreeSelect.title': '字典分組樹選擇器', // 字典分组树选择器导航项
  'layout.nav.development.docsDictCategoryTreeSelect.description': '在多層字典分組中搜尋及單選，查看表單提交的分組主鍵。', // 字典分组树选择器导航项描述
  'layout.nav.development.docsUserChoise.title': '選人元件',
  'layout.nav.development.docsUserChoise.description': '在彈窗中依組織和條件篩選人員，示範單選、多選與確認結果。',
  'layout.nav.development.docsChip.title': '標籤芯片', // 標籤芯片組件文檔導航項
  'layout.nav.development.docsChip.description': 'Chip 圓角膠囊標籤組件演示與用法', // 標籤芯片導航項描述
  'layout.nav.development.docsEmptyState.title': '空狀態', // 空狀態組件文檔導航項
  'layout.nav.development.docsEmptyState.description': 'EmptyState 空狀態組件演示與用法', // 空狀態導航項描述
} as const;
