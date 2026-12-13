/**
 * @file Docs_userChoise.tsx
 * @description 选人组件 Demo，展示按组织和条件查询、单选与多选的确认结果。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { JsonViewer } from '@components/basic/JsonViewer';
import { UserChoise, type UserChoiseValue } from '@components/common/UserChoise';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 演示两种选择模式如何将确认结果同步到受控表单值。 */
export default function DocsUserChoisePage() {
  const { t } = useUiLanguage();
  const [ownerIds, setOwnerIds] = useState<number[]>([]);
  const [ownerRows, setOwnerRows] = useState<UserChoiseValue[]>([]);
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [memberRows, setMemberRows] = useState<UserChoiseValue[]>([]);
  const [ownerEvent, setOwnerEvent] = useState<{ userIds: number[]; currentRow: UserChoiseValue | null; selectedRows: UserChoiseValue[] } | null>(null);
  const [memberEvent, setMemberEvent] = useState<{ userIds: number[]; currentRow: UserChoiseValue | null; selectedRows: UserChoiseValue[] } | null>(null);

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsUserChoise.title')}
          description={t('layout.nav.development.docsUserChoise.description')}
        />

        {/* 示例一：单选 */}
        <DocsSection
          title="示例一：单选"
          description="点击字段打开弹窗，勾选另一人会替换当前选择。点击确定后，右侧显示选中的用户 ID 和对应表格行。"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <UserChoise
              className="w-80 max-w-full shrink-0"
              value={ownerIds}
              label="负责人"
              selectionMode="single"
              onChange={(userIds, currentRow, selectedUsers) => {
                setOwnerIds(userIds);
                setOwnerRows(selectedUsers);
                setOwnerEvent({ userIds, currentRow, selectedRows: selectedUsers });
              }}
            />
            <JsonViewer className="h-[200px] min-w-0 flex-1 [&>div]:h-full" data={{ selectionMode: 'single', value: ownerIds, selectedRows: ownerRows, onChange: ownerEvent }} size="xs" maxHeight="200px" />
          </div>
        </DocsSection>

        {/* 示例二：多选 */}
        <DocsSection
          title="示例二：多选"
          description="可按组织和关键词筛选，点击表头复选框全选当前页，翻页时保留已选人员。点击确定更新右侧 JSON。有已选人员时，关闭前会提示是否放弃本次选择。"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <UserChoise
              className="w-80 max-w-full shrink-0"
              value={memberIds}
              label="参与人员"
              selectionMode="multiple"
              onChange={(userIds, currentRow, selectedUsers) => {
                setMemberIds(userIds);
                setMemberRows(selectedUsers);
                setMemberEvent({ userIds, currentRow, selectedRows: selectedUsers });
              }}
            />
            <JsonViewer className="h-[200px] min-w-0 flex-1 [&>div]:h-full" data={{ selectionMode: 'multiple', value: memberIds, selectedRows: memberRows, onChange: memberEvent }} size="xs" maxHeight="200px" />
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
}

