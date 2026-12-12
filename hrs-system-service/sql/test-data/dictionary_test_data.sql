-- 数据字典本机测试数据：使用贴近业务的名称、编码和层级，不用于生产初始化。
-- 先执行正式升级工具；本文件独立手动执行，不随Java启动或升级工具自动执行。
-- 12个分组（3层）、26个分类、129条字典值；编码和值保持字符串，不接入组织业务枚举。
-- create_by=seed.dictionary-sample仅标记数据来源，不创建账号。
-- 同编码/键值（含已删除）已存在则跳过，不覆盖人工修改，不复活记录，不替换已有默认值。
-- 父记录已删除或非本文件创建时不补子记录；重跑不是重置功能。
-- 运行前备份，事务内写入；不修改正式SQL或升级历史。
BEGIN IMMEDIATE;

-- 第1层分组。
WITH seed(code,parent_code,name,sort) AS (VALUES
    ('dc_system_management', NULL, '系统管理', 10),
    ('dc_securities_research', NULL, '证券投研', 20))
INSERT INTO hrs_system_dict_category(parent_id,dict_category_name,dict_category_code,sort,dict_category_remark,create_by,update_by)
SELECT 0,seed.name,seed.code,seed.sort,seed.name||'相关业务字典','seed.dictionary-sample','seed.dictionary-sample'
FROM seed
WHERE NOT EXISTS(SELECT 1 FROM hrs_system_dict_category existing WHERE existing.dict_category_code=seed.code);

-- 第2层分组。
WITH seed(code,parent_code,name,sort) AS (VALUES
    ('dc_organization_hr', 'dc_system_management', '组织人事', 10),
    ('dc_user_accounts', 'dc_system_management', '用户与账号', 20),
    ('dc_user_management', 'dc_system_management', '用户管理', 25),
    ('dc_notification_center', 'dc_system_management', '消息通知', 30),
    ('dc_security_master', 'dc_securities_research', '证券基础', 10),
    ('dc_research_reports', 'dc_securities_research', '研究报告', 20),
    ('dc_trading_management', 'dc_securities_research', '交易管理', 30))
INSERT INTO hrs_system_dict_category(parent_id,dict_category_name,dict_category_code,sort,dict_category_remark,create_by,update_by)
SELECT parent.id,seed.name,seed.code,seed.sort,seed.name||'相关业务字典','seed.dictionary-sample','seed.dictionary-sample'
FROM seed
JOIN hrs_system_dict_category parent ON parent.dict_category_code=seed.parent_code AND parent.delete_flag=0 AND parent.create_by='seed.dictionary-sample'
WHERE NOT EXISTS(SELECT 1 FROM hrs_system_dict_category existing WHERE existing.dict_category_code=seed.code);

-- 第3层分组。
WITH seed(code,parent_code,name,sort) AS (VALUES
    ('dc_organization_profile', 'dc_organization_hr', '组织档案', 10),
    ('dc_organization_workflow', 'dc_organization_hr', '审批流程', 20),
    ('dc_trading_risk', 'dc_trading_management', '风险控制', 10))
INSERT INTO hrs_system_dict_category(parent_id,dict_category_name,dict_category_code,sort,dict_category_remark,create_by,update_by)
SELECT parent.id,seed.name,seed.code,seed.sort,seed.name||'相关业务字典','seed.dictionary-sample','seed.dictionary-sample'
FROM seed
JOIN hrs_system_dict_category parent ON parent.dict_category_code=seed.parent_code AND parent.delete_flag=0 AND parent.create_by='seed.dictionary-sample'
WHERE NOT EXISTS(SELECT 1 FROM hrs_system_dict_category existing WHERE existing.dict_category_code=seed.code);

-- 分类管理保留停用记录，便于重新启用。
WITH seed(code,parent_code,name,status) AS (VALUES
    ('dt_organization_profile_nature', 'dc_organization_profile', '组织性质', 1),
    ('dt_organization_profile_type', 'dc_organization_profile', '组织类型', 1),
    ('dt_organization_approval_status', 'dc_organization_workflow', '组织审批状态', 1),
    ('dt_organization_hierarchy', 'dc_organization_profile', '组织层级', 1),
    ('dt_account_status', 'dc_user_accounts', '用户状态', 1),
    ('dt_account_source', 'dc_user_accounts', '账号来源', 1),
    ('dt_account_notice_preference', 'dc_user_accounts', '通知偏好', 1),
    ('dt_certificate_type', 'dc_user_management', '证件类型', 1),
    ('dt_notice_channel', 'dc_notification_center', '通知渠道', 1),
    ('dt_notice_priority', 'dc_notification_center', '消息优先级', 1),
    ('dt_notice_delivery_status', 'dc_notification_center', '消息发送状态', 1),
    ('dt_security_market', 'dc_security_master', '证券市场', 1),
    ('dt_security_asset_class', 'dc_security_master', '资产类别', 1),
    ('dt_security_currency', 'dc_security_master', '计价币种', 1),
    ('dt_security_trading_status', 'dc_security_master', '交易状态', 1),
    ('dt_research_period', 'dc_research_reports', '分析周期', 1),
    ('dt_research_report_style', 'dc_research_reports', '报告风格', 1),
    ('dt_research_signal_strength', 'dc_research_reports', '信号强度', 1),
    ('dt_research_data_quality', 'dc_research_reports', '数据质量', 1),
    ('dt_report_review_stage', 'dc_research_reports', '报告审核环节', 1),
    ('dt_trade_order_type', 'dc_trading_management', '委托类型', 1),
    ('dt_trade_direction', 'dc_trading_management', '交易方向', 1),
    ('dt_trade_order_status', 'dc_trading_management', '委托状态', 1),
    ('dt_trade_risk_level', 'dc_trading_risk', '风险等级', 1),
    ('dt_trade_risk_response', 'dc_trading_risk', '风险处理方式', 1),
    ('dt_legacy_risk_strategy', 'dc_trading_risk', '历史风控策略', 0))
INSERT INTO hrs_system_dict_type(category_id,dict_type_name,dict_type_code,status,dict_type_remark,create_by,update_by)
SELECT parent.id,seed.name,seed.code,seed.status,'用于维护'||seed.name||'的可选项','seed.dictionary-sample','seed.dictionary-sample'
FROM seed JOIN hrs_system_dict_category parent ON parent.dict_category_code=seed.parent_code AND parent.delete_flag=0 AND parent.create_by='seed.dictionary-sample'
WHERE NOT EXISTS(SELECT 1 FROM hrs_system_dict_type existing WHERE existing.dict_type_code=seed.code);

-- 首项为默认值；已有有效默认值时不覆盖。
WITH seed(type_code,label,value,sort,status,tag,is_default,remark) AS (VALUES
    ('dt_organization_profile_nature', '企业', 'enterprise', 0, 1, 'default', 1, NULL),
    ('dt_organization_profile_nature', '事业单位', 'institution', 10, 1, 'primary', 0, NULL),
    ('dt_organization_profile_nature', '社会组织', 'social_organization', 20, 1, 'success', 0, NULL),
    ('dt_organization_profile_nature', '其他组织', 'other', 30, 0, 'warning', 0, NULL),
    ('dt_organization_profile_type', '集团', 'group', 0, 1, 'primary', 1, NULL),
    ('dt_organization_profile_type', '部门', 'department', 10, 1, 'success', 0, NULL),
    ('dt_organization_profile_type', '团队', 'team', 20, 1, 'warning', 0, NULL),
    ('dt_organization_profile_type', '项目组', 'project', 30, 0, 'danger', 0, NULL),
    ('dt_organization_approval_status', '待提交', 'draft', 0, 1, 'success', 1, NULL),
    ('dt_organization_approval_status', '审批中', 'pending', 10, 1, 'warning', 0, NULL),
    ('dt_organization_approval_status', '已通过', 'approved', 20, 1, 'danger', 0, NULL),
    ('dt_organization_approval_status', '已退回', 'rejected', 30, 0, 'default', 0, NULL),
    ('dt_organization_hierarchy', '总部', 'headquarters', 0, 1, 'warning', 1, NULL),
    ('dt_organization_hierarchy', '区域公司', 'regional', 10, 1, 'danger', 0, NULL),
    ('dt_organization_hierarchy', '分支机构', 'branch', 20, 1, 'default', 0, NULL),
    ('dt_organization_hierarchy', '基层单位', 'grassroots', 30, 0, 'primary', 0, NULL),
    ('dt_account_status', '正常', 'active', 0, 1, 'danger', 1, NULL),
    ('dt_account_status', '待激活', 'pending', 10, 1, 'default', 0, NULL),
    ('dt_account_status', '已锁定', 'locked', 20, 1, 'primary', 0, NULL),
    ('dt_account_status', '已停用', 'disabled', 30, 0, 'success', 0, NULL),
    ('dt_account_source', '本地创建', 'local', 0, 1, 'default', 1, NULL),
    ('dt_account_source', '邀请注册', 'invitation', 10, 1, 'primary', 0, NULL),
    ('dt_account_source', '批量导入', 'import', 20, 1, 'success', 0, NULL),
    ('dt_account_source', '外部同步', 'external', 30, 0, 'warning', 0, NULL),
    ('dt_account_notice_preference', '站内消息', 'inbox', 0, 1, 'primary', 1, NULL),
    ('dt_account_notice_preference', '邮件提醒', 'email', 10, 1, 'success', 0, NULL),
    ('dt_account_notice_preference', '每日摘要', 'daily_digest', 20, 1, 'warning', 0, NULL),
    ('dt_account_notice_preference', '不接收', 'none', 30, 0, 'danger', 0, NULL),
    ('dt_certificate_type', '居民身份证', 'id_card', 1, 1, 'primary', 1, '默认取值；中国内地居民办理实名登记的法定身份证件'),
    ('dt_certificate_type', '护照', 'passport', 2, 1, 'default', 0, '含中国公民因私、因公护照及外国公民普通护照'),
    ('dt_certificate_type', '港澳居民来往内地通行证', 'hk_macao_permit', 3, 1, 'default', 0, '由公安机关出入境管理部门签发，简称回乡证'),
    ('dt_certificate_type', '台湾居民来往大陆通行证', 'taiwan_permit', 4, 1, 'default', 0, '由公安机关出入境管理部门签发，简称台胞证'),
    ('dt_certificate_type', '港澳台居民居住证', 'residence_permit', 5, 1, 'default', 0, '适用于在内地（大陆）居住半年以上的港澳台居民，与回乡证、台胞证并行使用'),
    ('dt_certificate_type', '外国人永久居留身份证', 'foreigner_permanent_residence', 6, 1, 'default', 0, '由公安机关签发，证件号码为 18 位，通称中国绿卡'),
    ('dt_certificate_type', '军官证', 'officer_card', 7, 1, 'default', 0, '适用于中国人民解放军现役军官'),
    ('dt_certificate_type', '士兵证', 'soldier_card', 8, 1, 'default', 0, '适用于中国人民解放军现役士兵'),
    ('dt_certificate_type', '其他', 'other', 99, 1, 'default', 0, '用于上述类型未涵盖的身份证件，选择后需人工核验'),
    ('dt_notice_channel', '站内信', 'inbox', 0, 1, 'success', 1, NULL),
    ('dt_notice_channel', '电子邮件', 'email', 10, 1, 'warning', 0, NULL),
    ('dt_notice_channel', '企业微信', 'wecom', 20, 1, 'danger', 0, NULL),
    ('dt_notice_channel', '短信', 'sms', 30, 0, 'default', 0, NULL),
    ('dt_notice_priority', '普通', 'normal', 0, 1, 'warning', 1, NULL),
    ('dt_notice_priority', '重要', 'important', 10, 1, 'danger', 0, NULL),
    ('dt_notice_priority', '紧急', 'urgent', 20, 1, 'default', 0, NULL),
    ('dt_notice_priority', '低优先级', 'low', 30, 0, 'primary', 0, NULL),
    ('dt_notice_delivery_status', '待发送', 'pending', 0, 1, 'danger', 1, NULL),
    ('dt_notice_delivery_status', '发送中', 'sending', 10, 1, 'default', 0, NULL),
    ('dt_notice_delivery_status', '已送达', 'delivered', 20, 1, 'primary', 0, NULL),
    ('dt_notice_delivery_status', '发送失败', 'failed', 30, 0, 'success', 0, NULL),
    ('dt_security_market', 'A股', 'cn', 0, 1, 'default', 1, NULL),
    ('dt_security_market', '港股', 'hk', 10, 1, 'primary', 0, NULL),
    ('dt_security_market', '美股', 'us', 20, 1, 'success', 0, NULL),
    ('dt_security_market', '其他市场', 'other', 30, 0, 'warning', 0, NULL),
    ('dt_security_asset_class', '股票', 'stock', 0, 1, 'primary', 1, NULL),
    ('dt_security_asset_class', '基金', 'fund', 10, 1, 'success', 0, NULL),
    ('dt_security_asset_class', '债券', 'bond', 20, 1, 'warning', 0, NULL),
    ('dt_security_asset_class', '衍生品', 'derivative', 30, 0, 'danger', 0, NULL),
    ('dt_security_currency', '人民币', 'CNY', 0, 1, 'success', 1, NULL),
    ('dt_security_currency', '港币', 'HKD', 10, 1, 'warning', 0, NULL),
    ('dt_security_currency', '美元', 'USD', 20, 1, 'danger', 0, NULL),
    ('dt_security_currency', '欧元', 'EUR', 30, 0, 'default', 0, NULL),
    ('dt_security_trading_status', '正常交易', 'trading', 0, 1, 'warning', 1, NULL),
    ('dt_security_trading_status', '临时停牌', 'suspended', 10, 1, 'danger', 0, NULL),
    ('dt_security_trading_status', '休市', 'closed', 20, 1, 'default', 0, NULL),
    ('dt_security_trading_status', '终止上市', 'delisted', 30, 0, 'primary', 0, NULL),
    ('dt_research_period', '日线', 'day', 0, 1, 'danger', 1, NULL),
    ('dt_research_period', '周线', 'week', 10, 1, 'default', 0, NULL),
    ('dt_research_period', '月线', 'month', 20, 1, 'primary', 0, NULL),
    ('dt_research_period', '分钟线', 'minute', 30, 0, 'success', 0, NULL),
    ('dt_research_report_style', '简洁摘要', 'summary', 0, 1, 'default', 1, NULL),
    ('dt_research_report_style', '标准报告', 'standard', 10, 1, 'primary', 0, NULL),
    ('dt_research_report_style', '深度研究', 'in_depth', 20, 1, 'success', 0, NULL),
    ('dt_research_report_style', '专题研究', 'thematic', 30, 0, 'warning', 0, NULL),
    ('dt_research_signal_strength', '弱', 'weak', 0, 1, 'primary', 1, NULL),
    ('dt_research_signal_strength', '中等', 'moderate', 10, 1, 'success', 0, NULL),
    ('dt_research_signal_strength', '强', 'strong', 20, 1, 'warning', 0, NULL),
    ('dt_research_signal_strength', '待确认', 'unconfirmed', 30, 0, 'danger', 0, NULL),
    ('dt_research_data_quality', '待检查', 'pending', 0, 1, 'success', 1, NULL),
    ('dt_research_data_quality', '合格', 'qualified', 10, 1, 'warning', 0, NULL),
    ('dt_research_data_quality', '需复核', 'review', 20, 1, 'danger', 0, NULL),
    ('dt_research_data_quality', '不合格', 'unqualified', 30, 0, 'default', 0, NULL),
    ('dt_report_review_stage', '资料收集', 'collection', 0, 1, 'warning', 1, NULL),
    ('dt_report_review_stage', '数据入库', 'ingestion', 10, 1, 'danger', 0, NULL),
    ('dt_report_review_stage', '完整性检查', 'completeness', 20, 1, 'default', 0, NULL),
    ('dt_report_review_stage', '数据清洗', 'cleansing', 30, 1, 'primary', 0, NULL),
    ('dt_report_review_stage', '口径核对', 'reconciliation', 40, 1, 'success', 0, NULL),
    ('dt_report_review_stage', '指标计算', 'calculation', 50, 1, 'warning', 0, NULL),
    ('dt_report_review_stage', '异常复核', 'anomaly_review', 60, 1, 'danger', 0, NULL),
    ('dt_report_review_stage', '行业分析', 'industry_analysis', 70, 1, 'default', 0, NULL),
    ('dt_report_review_stage', '公司分析', 'company_analysis', 80, 1, 'primary', 0, NULL),
    ('dt_report_review_stage', '财务分析', 'financial_analysis', 90, 1, 'success', 0, NULL),
    ('dt_report_review_stage', '估值分析', 'valuation', 100, 1, 'warning', 0, NULL),
    ('dt_report_review_stage', '风险识别', 'risk_identification', 110, 1, 'danger', 0, NULL),
    ('dt_report_review_stage', '观点形成', 'conclusion', 120, 1, 'default', 0, NULL),
    ('dt_report_review_stage', '初稿编写', 'drafting', 130, 1, 'primary', 0, NULL),
    ('dt_report_review_stage', '研究员自检', 'self_check', 140, 1, 'success', 0, NULL),
    ('dt_report_review_stage', '交叉复核', 'peer_review', 150, 1, 'warning', 0, NULL),
    ('dt_report_review_stage', '负责人审核', 'supervisor_review', 160, 1, 'danger', 0, NULL),
    ('dt_report_review_stage', '合规审查', 'compliance_review', 170, 1, 'default', 0, NULL),
    ('dt_report_review_stage', '修改完善', 'revision', 180, 1, 'primary', 0, NULL),
    ('dt_report_review_stage', '终稿确认', 'final_confirmation', 190, 1, 'success', 0, NULL),
    ('dt_report_review_stage', '排版校对', 'proofreading', 200, 1, 'warning', 0, NULL),
    ('dt_report_review_stage', '发布审批', 'publication_approval', 210, 1, 'danger', 0, NULL),
    ('dt_report_review_stage', '归档登记', 'archiving', 220, 1, 'default', 0, NULL),
    ('dt_report_review_stage', '历史复审', 'historical_review', 230, 0, 'primary', 0, NULL),
    ('dt_trade_order_type', '限价委托', 'limit', 0, 1, 'danger', 1, NULL),
    ('dt_trade_order_type', '市价委托', 'market', 10, 1, 'default', 0, NULL),
    ('dt_trade_order_type', '条件委托', 'conditional', 20, 1, 'primary', 0, NULL),
    ('dt_trade_order_type', '算法委托', 'algorithm', 30, 0, 'success', 0, NULL),
    ('dt_trade_direction', '买入', 'buy', 0, 1, 'default', 1, NULL),
    ('dt_trade_direction', '卖出', 'sell', 10, 1, 'primary', 0, NULL),
    ('dt_trade_direction', '调仓', 'rebalance', 20, 1, 'success', 0, NULL),
    ('dt_trade_direction', '撤单', 'cancel', 30, 0, 'warning', 0, NULL),
    ('dt_trade_order_status', '待报', 'pending', 0, 1, 'primary', 1, NULL),
    ('dt_trade_order_status', '已报', 'submitted', 10, 1, 'success', 0, NULL),
    ('dt_trade_order_status', '已成交', 'filled', 20, 1, 'warning', 0, NULL),
    ('dt_trade_order_status', '已撤销', 'cancelled', 30, 0, 'danger', 0, NULL),
    ('dt_trade_risk_level', '低风险', 'low', 0, 1, 'success', 1, NULL),
    ('dt_trade_risk_level', '中风险', 'medium', 10, 1, 'warning', 0, NULL),
    ('dt_trade_risk_level', '高风险', 'high', 20, 1, 'danger', 0, NULL),
    ('dt_trade_risk_level', '待评估', 'pending', 30, 0, 'default', 0, NULL),
    ('dt_trade_risk_response', '持续观察', 'observe', 0, 1, 'warning', 1, NULL),
    ('dt_trade_risk_response', '人工复核', 'manual_review', 10, 1, 'danger', 0, NULL),
    ('dt_trade_risk_response', '暂停交易', 'suspend', 20, 1, 'default', 0, NULL),
    ('dt_trade_risk_response', '解除预警', 'resolve', 30, 0, 'primary', 0, NULL),
    ('dt_legacy_risk_strategy', '固定止损', 'fixed_stop', 0, 1, 'danger', 1, NULL),
    ('dt_legacy_risk_strategy', '移动止损', 'trailing_stop', 10, 1, 'default', 0, NULL),
    ('dt_legacy_risk_strategy', '仓位控制', 'position_limit', 20, 1, 'primary', 0, NULL),
    ('dt_legacy_risk_strategy', '波动率控制', 'volatility_limit', 30, 0, 'success', 0, NULL))
INSERT INTO hrs_system_dict_data(dict_type_id,dict_label,dict_value,sort,status,dict_tag,is_default,dict_remark,create_by,update_by)
SELECT parent.id,seed.label,seed.value,seed.sort,seed.status,seed.tag,
       CASE WHEN seed.is_default=1 AND NOT EXISTS(SELECT 1 FROM hrs_system_dict_data existing WHERE existing.dict_type_id=parent.id AND existing.delete_flag=0 AND existing.is_default=1) THEN 1 ELSE 0 END,
       seed.remark,'seed.dictionary-sample','seed.dictionary-sample'
FROM seed JOIN hrs_system_dict_type parent ON parent.dict_type_code=seed.type_code AND parent.delete_flag=0 AND parent.create_by='seed.dictionary-sample'
WHERE NOT EXISTS(SELECT 1 FROM hrs_system_dict_data existing WHERE existing.dict_type_id=parent.id AND existing.dict_value=seed.value);
COMMIT;
