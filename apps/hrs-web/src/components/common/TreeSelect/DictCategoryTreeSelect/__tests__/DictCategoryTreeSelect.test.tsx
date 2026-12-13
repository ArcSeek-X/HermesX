import { StrictMode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import { UiLanguageProvider } from '@/contexts/UiLanguageContext';
import { UI_LANGUAGE_STORAGE_KEY } from '@/utils/uiLanguage';
import type { DictCategoryDef } from '../../../DictCategoryTree/dictCategoryTree.types';
import { DictCategoryTreeSelect } from '../DictCategoryTreeSelect';

const category: DictCategoryDef = {
  id: 7,
  parentId: 0,
  dictCategoryName: '账号配置',
  dictCategoryCode: 'dc_accounts',
  dictCategoryRemark: null,
  sort: 1,
  children: [],
  enterpriseId: null,
  organizationId: null,
  createBy: '',
  updateBy: '',
  createTime: '',
  updateTime: '',
};

beforeEach(() => localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, 'zh'));
afterEach(() => vi.restoreAllMocks());

it('loads once in StrictMode, retries after an error and emits the selected category ID', async () => {
  const query = vi.spyOn(dictionaryApi, 'queryCategoriesFn')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([category]);
  const changeCategory = vi.fn();
  render(
    <StrictMode>
      <UiLanguageProvider>
        <DictCategoryTreeSelect label="所属分组" onChange={changeCategory} />
      </UiLanguageProvider>
    </StrictMode>,
  );

  const trigger = screen.getByRole('button', { name: '所属分组' });
  fireEvent.click(trigger);
  expect(await screen.findByText('字典分组加载失败，请重试')).toBeInTheDocument();
  expect(query).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: '重试' }));
  const tree = await screen.findByRole('treegrid', { name: '所属分组' });
  fireEvent.click(within(tree).getByRole('checkbox'));
  expect(query).toHaveBeenCalledTimes(2);
  expect(changeCategory).toHaveBeenCalledExactlyOnceWith(
    [7],
    expect.objectContaining({ id: 7, dictCategoryName: '账号配置' }),
    [expect.objectContaining({ id: 7, dictCategoryName: '账号配置' })],
  );
  expect(changeCategory.mock.calls[0][2][0]).not.toHaveProperty('children');
  expect(trigger).toHaveTextContent('账号配置');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

it('uses the supplied snapshot without calling the dictionary API', async () => {
  const query = vi.spyOn(dictionaryApi, 'queryCategoriesFn');
  render(
    <UiLanguageProvider>
      <DictCategoryTreeSelect treeOption={[]} label="所属分组" />
    </UiLanguageProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '所属分组' }));
  expect(await screen.findByText('暂无可选分组')).toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});
