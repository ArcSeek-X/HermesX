/**
 * @file dictEditorDialog.test.tsx
 * @description 字典编辑器脏草稿关闭确认：确认框可见、取消保留草稿、确认关闭编辑器。
 * @author Lensgcx (GaoCangxiong)
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '@/contexts/UiLanguageContext';
import { UI_LANGUAGE_STORAGE_KEY } from '@/utils/uiLanguage';
import { DictCategoryEditorDialog } from '@components/common/DictCategoryTree/dictCategoryEditorDialog';
import { DictEditorDialog } from '../dictEditorDialog';

const dictEditors = [
  {
    kind: 'category',
    data: {
      id: 1,
      fields: { parentId: 0, dictCategoryName: '行业', dictCategoryCode: 'dc_industry', sort: 1, dictCategoryRemark: null },
    },
  },
  {
    kind: 'type',
    data: {
      kind: 'type' as const,
      id: 1,
      fields: { categoryId: 1, dictTypeName: '行业', dictTypeCode: 'dt_industry', status: 1, dictTypeRemark: null },
    },
  },
  {
    kind: 'data',
    data: {
      kind: 'data' as const,
      id: 1,
      fields: { dictTypeId: 1, dictLabel: '行业', dictValue: 'industry', sort: 1, status: 1, dictTag: 'default', isDefault: false, dictRemark: null },
    },
  },
] as const;

function renderEditor(dictEditor: (typeof dictEditors)[number], closeDictEditorFn = vi.fn()) {
  const dictEditorProps = {
    dictCategoriesData: [],
    isDictWritingState: false,
    dictErrorData: null,
    submitDictFormFn: vi.fn(),
    closeDictEditorFn,
  };
  render(
    <UiLanguageProvider>
      {dictEditor.kind === 'category'
        ? <DictCategoryEditorDialog {...dictEditorProps} dictEditorData={dictEditor.data} />
        : <DictEditorDialog {...dictEditorProps} dictEditorData={dictEditor.data} />}
    </UiLanguageProvider>,
  );
  return closeDictEditorFn;
}

function modifyNameAndCancel() {
  fireEvent.change(screen.getByLabelText('名称'), {
    target: { value: '行业分类' },
  });
  fireEvent.click(screen.getByRole('button', { name: '取消' }));
}

describe.each(dictEditors)('字典编辑弹窗（$kind）', (dictEditor) => {
  beforeEach(() => {
    localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, 'zh');
  });

  it('shows the discard confirmation above the editor when a dirty form is closed', async () => {
    const closeDictEditorFn = renderEditor(dictEditor);

    modifyNameAndCancel();

    expect(await screen.findByText('关闭后当前填写的内容将不会保存。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确认放弃' })).toBeInTheDocument();
    expect(closeDictEditorFn).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(document.querySelector('.modal__backdrop')).not.toBeInTheDocument();
    });
  });

  it('keeps the draft when the discard confirmation is cancelled', async () => {
    const closeDictEditorFn = renderEditor(dictEditor);

    modifyNameAndCancel();
    fireEvent.click(await screen.findByRole('button', { name: '取消' }));

    expect(await screen.findByLabelText('名称')).toHaveValue('行业分类');
    expect(closeDictEditorFn).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(document.querySelector('.modal__backdrop')).toBeInTheDocument();
    });
  });

  it('closes the editor when the discard confirmation is confirmed', async () => {
    const closeDictEditorFn = renderEditor(dictEditor);

    modifyNameAndCancel();
    fireEvent.click(await screen.findByRole('button', { name: '确认放弃' }));

    expect(closeDictEditorFn).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('关闭后当前填写的内容将不会保存。')).not.toBeInTheDocument();
  });
});

it('searches the category tree and submits the selected child group id', async () => {
  localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, 'zh');
  const submitDictFormFn = vi.fn();
  const audit = { enterpriseId: null, organizationId: null, createBy: '', updateBy: '', createTime: '', updateTime: '' };
  render(
    <UiLanguageProvider>
      <DictEditorDialog
        dictEditorData={dictEditors[1].data}
        dictCategoriesData={[{
          ...audit, id: 1, parentId: 0, dictCategoryName: '用户管理', dictCategoryCode: 'dc_users',
          dictCategoryRemark: null, sort: 0, children: [{
            ...audit, id: 2, parentId: 1, dictCategoryName: '账号配置', dictCategoryCode: 'dc_accounts',
            dictCategoryRemark: null, sort: 0, children: [],
          }],
        }]}
        dictErrorData={null}
        isDictWritingState={false}
        submitDictFormFn={submitDictFormFn}
        closeDictEditorFn={vi.fn()}
      />
    </UiLanguageProvider>,
  );
  const trigger = screen.getByRole('button', { name: '分组' });
  expect(trigger).toHaveTextContent('用户管理');
  fireEvent.click(trigger);
  const treeDialog = await screen.findByRole('dialog', { name: '分组' });
  const search = within(treeDialog).getByRole('textbox', { name: '搜索名称、编码或拼音' });
  fireEvent.change(search, { target: { value: 'missing' } });
  expect(within(treeDialog).getByText('暂无匹配分组')).toBeInTheDocument();
  fireEvent.change(search, { target: { value: 'zhanghaopeizhi' } });
  expect(within(treeDialog).getByText('用户管理')).toBeInTheDocument();
  const childRow = within(treeDialog).getByText('账号配置').closest('[role="row"]');
  expect(childRow).not.toBeNull();
  fireEvent.click(within(childRow as HTMLElement).getByRole('checkbox'));
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  expect(trigger).toHaveTextContent('账号配置');
  expect(submitDictFormFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '保存' }));
  expect(submitDictFormFn).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ categoryId: 2 }));
});

it.each([
  { id: null, initialParent: 0, initialLabel: '无上级', targetLabel: '候选分组', expectedParent: 4 },
  { id: 2, initialParent: 1, initialLabel: '父分组', targetLabel: '无上级', expectedParent: 0 },
])('selects a parent in the group editor ($initialLabel)', async ({ id, initialParent, initialLabel, targetLabel, expectedParent }) => {
  localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, 'zh');
  const submitDictFormFn = vi.fn();
  const audit = { enterpriseId: null, organizationId: null, createBy: '', updateBy: '', createTime: '', updateTime: '' };
  const baseCategory = { ...audit, dictCategoryRemark: null, sort: 0 };
  const child = { ...baseCategory, id: 3, parentId: 2, dictCategoryName: '下级分组', dictCategoryCode: 'dc_child', children: [] };
  const edited = { ...baseCategory, id: 2, parentId: 1, dictCategoryName: '当前分组', dictCategoryCode: 'dc_current', children: [child] };
  render(
    <UiLanguageProvider>
      <DictCategoryEditorDialog
        dictEditorData={{ id, fields: { ...dictEditors[0].data.fields, parentId: initialParent } }}
        dictCategoriesData={[
          { ...baseCategory, id: 1, parentId: 0, dictCategoryName: '父分组', dictCategoryCode: 'dc_parent', children: [edited] },
          { ...baseCategory, id: 4, parentId: 0, dictCategoryName: '候选分组', dictCategoryCode: 'dc_candidate', children: [] },
        ]}
        dictErrorData={null}
        isDictWritingState={false}
        submitDictFormFn={submitDictFormFn}
        closeDictEditorFn={vi.fn()}
      />
    </UiLanguageProvider>,
  );
  const trigger = screen.getByRole('button', { name: '上级分组' });
  expect(trigger).toHaveTextContent(initialLabel);
  fireEvent.click(trigger);
  const treeDialog = within(await screen.findByRole('dialog', { name: '上级分组' }));
  const search = treeDialog.getByRole('textbox', { name: '搜索名称、编码或拼音' });
  if (id !== null) {
    fireEvent.change(search, { target: { value: 'dc_current' } });
    expect(treeDialog.getByText('暂无匹配分组')).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'dc_child' } });
    expect(treeDialog.getByText('暂无匹配分组')).toBeInTheDocument();
  }
  fireEvent.change(search, { target: { value: id === null ? 'dc_candidate' : targetLabel } });
  const targetRow = treeDialog.getByText(targetLabel).closest<HTMLElement>('[role="row"]');
  expect(targetRow).not.toBeNull();
  fireEvent.click(within(targetRow!).getByRole('checkbox'));
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  expect(trigger).toHaveTextContent(targetLabel);
  expect(submitDictFormFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '保存' }));
  expect(submitDictFormFn).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ parentId: expectedParent }));
});
