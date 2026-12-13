/**
 * @file Docs_dictCategoryTreeSelect.tsx
 * @description 字典分组树选择器 Demo，使用本地分组展示单选、搜索与表单提交。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState, type FormEvent } from 'react';
import { DictCategoryTreeSelect, HrsButton, JsonViewer } from '@components';
import type { DictCategoryDef } from '@components/common/DictCategoryTree/dictCategoryTree.types';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

/** 模拟业务树保留真实分组字段，便于演示名称、编码和拼音搜索。 */
function createCategory(
  id: number,
  parentId: number,
  dictCategoryName: string,
  dictCategoryCode: string,
  children: DictCategoryDef[] = [],
): DictCategoryDef {
  return {
    id, parentId, dictCategoryName, dictCategoryCode, children, sort: id,
    dictCategoryRemark: null, enterpriseId: null, organizationId: null,
    createBy: '', updateBy: '', createTime: '', updateTime: '',
  };
}

/** 默认值示例指向三级分组，用于展示回显及祖先展开。 */
const DEFAULT_CATEGORY_ID = 3;
const DEMO_CATEGORIES = [
  createCategory(1, 0, '用户管理', 'dc_users', [
    createCategory(2, 1, '账号配置', 'dc_accounts', [
      createCategory(DEFAULT_CATEGORY_ID, 2, '证件类型', 'dc_certificate_type'),
    ]),
    createCategory(4, 1, '用户状态', 'dc_user_status'),
  ]),
  createCategory(5, 0, '组织管理', 'dc_organizations', [
    createCategory(6, 5, '组织类型', 'dc_organization_type'),
  ]),
];

/** 选择回调的原始输出，示例页按同一结构展示。 */
type CategorySelectionEvent = {
  categoryIds: number[];
  currentCategory: Omit<DictCategoryDef, 'children'> | null;
  categories: Omit<DictCategoryDef, 'children'>[];
};

const DEMO_SIZES = ['xs', 'sm', 'md', 'lg'] as const;

/** 展示表单如何接收分组主键，以及选择器的初始值和展示状态。 */
export default function DocsDictCategoryTreeSelectPage() {
  const { t } = useUiLanguage();
  const [singleCategoryId, setSingleCategoryId] = useState<number | null>(null);
  const [uncontrolledCategoryId, setUncontrolledCategoryId] = useState<number | null>(null);
  const [presetCategoryId, setPresetCategoryId] = useState(DEFAULT_CATEGORY_ID);
  const [searchedCategoryId, setSearchedCategoryId] = useState<number | null>(null);
  const [formCategoryId, setFormCategoryId] = useState<number | null>(null);
  const [submittedCategoryId, setSubmittedCategoryId] = useState<number | null>(null);
  const [singleEvent, setSingleEvent] = useState<CategorySelectionEvent | null>(null);
  const [uncontrolledEvent, setUncontrolledEvent] = useState<CategorySelectionEvent | null>(null);
  const [presetEvent, setPresetEvent] = useState<CategorySelectionEvent | null>(null);
  const [searchedEvent, setSearchedEvent] = useState<CategorySelectionEvent | null>(null);
  const [formEvent, setFormEvent] = useState<CategorySelectionEvent | null>(null);

  /**
   * 记录本次表单提交的分组主键。
   * @param event - 示例表单的提交事件
   */
  function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedCategoryId(formCategoryId);
  }

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsDictCategoryTreeSelect.title')}
          description={t('layout.nav.development.docsDictCategoryTreeSelect.description')}
        />

        <DocsSection
          title="示例一：单选"
          description={<>用 <code>value</code> 控制已选分组，空数组表示未选。勾选分组后收起弹层，<code>onChange</code> 依次返回分组主键数组、本次新增分组和全部选中分组。</>}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="shrink-0">
              <DictCategoryTreeSelect
                className="max-w-sm"
                treeOption={DEMO_CATEGORIES}
                value={singleCategoryId === null ? [] : [singleCategoryId]}
                label="所属分组（单选）"
                onChange={(categoryIds, currentCategory, categories) => {
                  setSingleCategoryId(categoryIds[0] ?? null);
                  setSingleEvent({ categoryIds, currentCategory, categories });
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <JsonViewer
                data={{
                  selectionMode: 'single',
                  value: singleCategoryId === null ? [] : [singleCategoryId],
                  currentCategory: singleEvent?.currentCategory ?? null,
                  selectedNodes: singleEvent?.categories ?? [],
                  onChange: singleEvent,
                }}
                maxHeight="200px"
                size="xs"
                isNullVisibleState
              />
            </div>
          </div>
        </DocsSection>

        <DocsSection
          title="示例二：默认值与初始回显"
          description={<>两侧均由组件维护选中值。右侧通过 <code>defaultValue</code> 预选三级分组「证件类型」，打开后可看到该分组及其祖先。</>}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <DictCategoryTreeSelect
                className="w-full max-w-80"
                treeOption={DEMO_CATEGORIES}
                label="所属分组（初始未选）"
                onChange={(categoryIds, currentCategory, categories) => {
                  setUncontrolledCategoryId(categoryIds[0] ?? null);
                  setUncontrolledEvent({ categoryIds, currentCategory, categories });
                }}
              />
              <JsonViewer
                className="h-[200px] [&>div]:h-full"
                data={{
                  selectionMode: 'single',
                  value: uncontrolledCategoryId === null ? [] : [uncontrolledCategoryId],
                  currentCategory: uncontrolledEvent?.currentCategory ?? null,
                  selectedNodes: uncontrolledEvent?.categories ?? [],
                  onChange: uncontrolledEvent,
                }}
                maxHeight="200px"
                size="xs"
                isNullVisibleState
              />
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <DictCategoryTreeSelect
                className="w-full max-w-80"
                treeOption={DEMO_CATEGORIES}
                defaultValue={[DEFAULT_CATEGORY_ID]}
                label="所属分组（预选证件类型）"
                onChange={(categoryIds, currentCategory, categories) => {
                  setPresetCategoryId(categoryIds[0] ?? DEFAULT_CATEGORY_ID);
                  setPresetEvent({ categoryIds, currentCategory, categories });
                }}
              />
              <JsonViewer
                className="h-[200px] [&>div]:h-full"
                data={{
                  selectionMode: 'single',
                  value: presetCategoryId === null ? [] : [presetCategoryId],
                  currentCategory: presetEvent?.currentCategory ?? null,
                  selectedNodes: presetEvent?.categories ?? [],
                  onChange: presetEvent,
                }}
                maxHeight="200px"
                size="xs"
                isNullVisibleState
              />
            </div>
          </div>
        </DocsSection>

        <DocsSection
          title="示例三：层级搜索"
          description={<>搜索「证件」、<code>dc_certificate_type</code> 或 <code>zhengjian</code>，查看命中节点及其祖先。搜索只筛选候选树，勾选分组后才会更新右侧结果。</>}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="shrink-0">
              <DictCategoryTreeSelect
                className="w-full max-w-80"
                treeOption={DEMO_CATEGORIES}
                value={searchedCategoryId === null ? [] : [searchedCategoryId]}
                label="搜索并选择分组"
                onChange={(categoryIds, currentCategory, categories) => {
                  setSearchedCategoryId(categoryIds[0] ?? null);
                  setSearchedEvent({ categoryIds, currentCategory, categories });
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <JsonViewer
                data={{
                  selectionMode: 'single',
                  value: searchedCategoryId === null ? [] : [searchedCategoryId],
                  currentCategory: searchedEvent?.currentCategory ?? null,
                  selectedNodes: searchedEvent?.categories ?? [],
                  onChange: searchedEvent,
                }}
                maxHeight="240px"
                size="xs"
                isNullVisibleState
              />
            </div>
          </div>
        </DocsSection>

        <DocsSection
          title="示例四：尺寸对比"
          description="xs、sm、md、lg 四档控制触发器和搜索框的高度、字号与圆角，默认 sm。"
        >
          <div className="flex flex-wrap items-end gap-4">
            {DEMO_SIZES.map(size => (
              <DictCategoryTreeSelect key={size} treeOption={DEMO_CATEGORIES} label={size} size={size} />
            ))}
          </div>
        </DocsSection>

        <DocsSection
          title="示例五：禁用与空树"
          description={<>传入 <code>isDisabled</code> 后保留已选分组的回显。空分组树仍可展开，弹层会提示暂无可选分组。</>}
        >
          <div className="flex flex-wrap items-start gap-4">
            <DictCategoryTreeSelect
              className="w-64"
              treeOption={DEMO_CATEGORIES}
              defaultValue={[DEFAULT_CATEGORY_ID]}
              label="所属分组（禁用）"
              isDisabled
            />
            <DictCategoryTreeSelect className="w-64" treeOption={[]} label="所属分组（空树）" />
          </div>
        </DocsSection>

        <DocsSection
          title="示例六：表单字段"
          description={<>用 <code>label</code> 显示字段名称。选择分组后点击「提交示例」，右侧显示提交载荷中的数字 <code>categoryId</code>。</>}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <form className="flex shrink-0 flex-col gap-3" onSubmit={submitCategory}>
              <DictCategoryTreeSelect
                className="w-64"
                treeOption={DEMO_CATEGORIES}
                value={formCategoryId === null ? [] : [formCategoryId]}
                label="所属分组"
                onChange={(categoryIds, currentCategory, categories) => {
                  setFormCategoryId(categoryIds[0] ?? null);
                  setFormEvent({ categoryIds, currentCategory, categories });
                }}
              />
              <div className="flex flex-wrap gap-2">
                <HrsButton type="submit" isDisabled={formCategoryId === null}>提交示例</HrsButton>
                <HrsButton type="button" variant="secondary" onClick={() => setFormCategoryId(null)}>清空选择</HrsButton>
              </div>
            </form>
            <div className="min-w-0 flex-1">
              <JsonViewer
                data={{
                  selectionMode: 'single',
                  value: formCategoryId === null ? [] : [formCategoryId],
                  currentCategory: formEvent?.currentCategory ?? null,
                  selectedNodes: formEvent?.categories ?? [],
                  onChange: formEvent,
                  submitted: submittedCategoryId === null ? null : { categoryId: submittedCategoryId },
                }}
                maxHeight="200px"
                size="xs"
                isNullVisibleState
              />
            </div>
          </div>
        </DocsSection>
      </div>
    </AppPage>
  );
}
