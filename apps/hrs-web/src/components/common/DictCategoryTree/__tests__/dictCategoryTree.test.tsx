/** 字典树闭环：真实组件/Hook，只有HTTP边界被替换，不模拟树和弹窗。 */
import { StrictMode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/api/system/dictionary';
import { showToast } from '@components/basic/Toast';
import { DictCategoryTree } from '../dictCategoryTree';
import { useDictTree } from '../hooks/useDictTree';
import type { DictRowDef } from '@/types/systemDictionary';
import type { DictCategoryDef } from '../dictCategoryTree.types';
vi.mock('@/api/system/dictionary', async importActual => ({...await importActual<object>(),dictionaryApi:{queryCategoriesFn:vi.fn(),queryDetailFn:vi.fn(),submitFormFn:vi.fn(),deleteRowFn:vi.fn(),draftCodeFn:vi.fn()}}));
vi.mock('@components/basic/Toast', async importActual => ({ ...await importActual<object>(), showToast:{danger:vi.fn(),success:vi.fn()} }));

/** 完整分组记录，类型与真实接口一致。 */
function createCategoryFn(id: number, dictCategoryName: string, children: DictCategoryDef[] = [], parentId = 0): DictCategoryDef {
  return {id,dictCategoryName,children,parentId,dictCategoryCode:`category_${id}`,sort:id,dictCategoryRemark:null,
    enterpriseId:null,organizationId:null,createBy:'',updateBy:'',createTime:'',updateTime:''};
}
const categoriesData = [createCategoryFn(1,'系统管理',[createCategoryFn(2,'组织人事',[createCategoryFn(3,'组织档案',[],2)],1)]),createCategoryFn(4,'证券投研',[createCategoryFn(5,'研究报告',[],4)])];
beforeEach(() => { vi.resetAllMocks();vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue(categoriesData); });

it('loads once in StrictMode, expands only the first root and ignores callback identity changes', async () => {
  const onTreeChangeFn=vi.fn();
  const {rerender}=render(<StrictMode><DictCategoryTree onDictTreeChangeFn={onTreeChangeFn}/></StrictMode>);
  expect(await screen.findByRole('row',{name:'组织人事'})).toBeInTheDocument();
  expect(screen.queryByText('组织档案')).not.toBeInTheDocument();
  expect(screen.queryByText('研究报告')).not.toBeInTheDocument();
  expect(screen.getByRole('row',{name:'全部'})).toHaveAttribute('aria-expanded','true');
  expect(screen.getByRole('button',{name:'全部 · 操作'})).toBeInTheDocument();
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledOnce();
  expect(onTreeChangeFn).toHaveBeenCalledWith(expect.objectContaining({actionCode:'loaded',dictCategoriesData:categoriesData,isFreshState:true}));
  rerender(<StrictMode><DictCategoryTree onDictTreeChangeFn={vi.fn()}/></StrictMode>);
  await act(async()=>{});
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledOnce();
});

/** 字典树选择是导航筛选，重复点击或修饰键点击不能取消当前节点。 */
it('keeps the selected group on repeated clicks and clears scope only through All', async () => {
  const onCategoryChangeFn = vi.fn();
  render(<DictCategoryTree onDictCategoryChangeFn={onCategoryChangeFn} />);
  const dictSelectedRowData = await screen.findByRole('row', { name: '组织人事' });
  fireEvent.click(within(dictSelectedRowData).getByText('组织人事'));
  expect(dictSelectedRowData).toHaveAttribute('aria-selected', 'true');
  expect(onCategoryChangeFn).toHaveBeenLastCalledWith(2, 'category_2');
  onCategoryChangeFn.mockClear();
  fireEvent.click(within(dictSelectedRowData).getByText('组织人事'));
  expect(dictSelectedRowData).toHaveAttribute('aria-selected', 'true');
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
  fireEvent.click(within(dictSelectedRowData).getByText('组织人事'), { ctrlKey: true });
  expect(dictSelectedRowData).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('row', { name: '全部' })).toHaveAttribute('aria-selected', 'false');
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('row', { name: '证券投研' }));
  expect(onCategoryChangeFn).toHaveBeenLastCalledWith(4, 'category_4');
  fireEvent.click(screen.getByRole('row', { name: '全部' }));
  expect(onCategoryChangeFn).toHaveBeenLastCalledWith(0, '');
  onCategoryChangeFn.mockClear();
  fireEvent.click(screen.getByRole('row', { name: '全部' }));
  expect(screen.getByRole('row', { name: '全部' })).toHaveAttribute('aria-selected', 'true');
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
});

it('owns the create dialog, submits once, reloads the tree and emits a committed change', async () => {
  const onTreeChangeFn=vi.fn();
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(createCategoryFn(6,'新分组'));
  render(<DictCategoryTree onDictTreeChangeFn={onTreeChangeFn}/>);
  await screen.findByText('组织人事');
  fireEvent.click(screen.getByRole('button', { name: '全部 · 操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '新增分组' }));
  const dialogData=await screen.findByRole('dialog');
  fireEvent.change(within(dialogData).getByRole('textbox',{name:'名称'}),{target:{value:'新分组'}});
  fireEvent.change(within(dialogData).getByRole('textbox',{name:'编码'}),{target:{value:'new_group'}});
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([...categoriesData,createCategoryFn(6,'新分组')]);
  const formData=dialogData.querySelector('form')!;
  fireEvent.submit(formData);fireEvent.submit(formData);
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledOnce();
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledWith('category',null,expect.objectContaining({dictCategoryName:'新分组',dictCategoryCode:'dc_new_group',parentId:0}));
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledTimes(2);
  expect(onTreeChangeFn).toHaveBeenLastCalledWith(expect.objectContaining({actionCode:'created',isFreshState:true}));
  expect(await screen.findByRole('row',{name:'新分组'})).toBeInTheDocument();
});

it('locks the parent to the node whose menu creates the child group', async () => {
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(createCategoryFn(6, '新下级', [], 2));
  render(<DictCategoryTree />);

  fireEvent.click(await screen.findByRole('button', { name: '组织人事 · 操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: /^新增/ }));
  const dialog = await screen.findByRole('dialog', { name: '新增分组' });
  const parent = within(dialog).getByRole('button', { name: '上级分组' });
  expect(parent).toHaveTextContent('组织人事');
  expect(parent).toBeDisabled();
  fireEvent.click(parent);
  expect(parent).toHaveAttribute('aria-expanded', 'false');

  fireEvent.change(within(dialog).getByRole('textbox', { name: '名称' }), { target: { value: '新下级' } });
  fireEvent.change(within(dialog).getByRole('textbox', { name: '编码' }), { target: { value: 'new_child' } });
  fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));
  await waitFor(() => expect(dictionaryApi.submitFormFn).toHaveBeenCalledExactlyOnceWith(
    'category', null, expect.objectContaining({ parentId: 2, dictCategoryCode: 'dc_new_child' }),
  ));
});

/** 虚拟根操作只新增一级分组，不改变当前筛选，也不把虚拟根当作业务记录编辑。 */
it('creates a top-level group through the All menu without changing selection', async () => {
  const onCategoryChangeFn = vi.fn();
  const onTreeChangeFn = vi.fn();
  render(<DictCategoryTree onDictCategoryChangeFn={onCategoryChangeFn} onDictTreeChangeFn={onTreeChangeFn} />);
  const dictSelectedRowData = await screen.findByRole('row', { name: '组织人事' });
  fireEvent.click(within(dictSelectedRowData).getByText('组织人事'));
  onCategoryChangeFn.mockClear();
  fireEvent.click(screen.getByRole('button', { name: '全部 · 操作' }));
  const dictMenuData = await screen.findByRole('menu');
  expect(within(dictMenuData).getAllByRole('menuitem')).toHaveLength(1);
  expect(within(dictMenuData).queryByRole('menuitem', { name: '编辑' })).not.toBeInTheDocument();
  expect(within(dictMenuData).queryByRole('menuitem', { name: '删除' })).not.toBeInTheDocument();
  fireEvent.click(within(dictMenuData).getByRole('menuitem', { name: '新增分组' }));
  const dictDialogData = await screen.findByRole('dialog');
  expect(dictSelectedRowData).toHaveAttribute('aria-selected', 'true');
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
  expect(dictionaryApi.queryDetailFn).not.toHaveBeenCalled();
  vi.mocked(dictionaryApi.draftCodeFn).mockResolvedValue('business_support');
  const dictNameInput = within(dictDialogData).getByRole('textbox', { name: '名称' });
  fireEvent.change(dictNameInput, { target: { value: '业务支持' } });
  fireEvent.blur(dictNameInput);
  await waitFor(() => expect(within(dictDialogData).getByRole('textbox', { name: '编码' })).toHaveValue('business_support'));
  expect(dictionaryApi.draftCodeFn).toHaveBeenCalledWith('category', '业务支持');
  const dictNewCategoryData = createCategoryFn(6, '业务支持');
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(dictNewCategoryData);
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([...categoriesData, dictNewCategoryData]);
  fireEvent.submit(dictDialogData.querySelector('form')!);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledOnce();
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledWith('category', null, expect.objectContaining({ parentId: 0, dictCategoryName: '业务支持', dictCategoryCode: 'dc_business_support' }));
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledTimes(2);
  expect(await screen.findByRole('row', { name: '业务支持' })).toBeInTheDocument();
  expect(onTreeChangeFn).toHaveBeenLastCalledWith(expect.objectContaining({ actionCode: 'created', dictCategoriesData: [...categoriesData, dictNewCategoryData] }));
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
});

it('clears a deleted selection and publishes the new tree without selecting the menu row', async () => {
  const onCategoryChangeFn=vi.fn();const onTreeChangeFn=vi.fn();
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([...categoriesData,createCategoryFn(6,'可删除分组')]);
  render(<DictCategoryTree onDictCategoryChangeFn={onCategoryChangeFn} onDictTreeChangeFn={onTreeChangeFn}/>);
  fireEvent.click(await screen.findByText('可删除分组'));
  fireEvent.click(screen.getByRole('button',{name:'可删除分组 · 操作'}));
  fireEvent.click(await screen.findByRole('menuitem',{name:/^删除/}));
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue(categoriesData);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button',{name:'删除'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(dictionaryApi.deleteRowFn).toHaveBeenCalledWith('category',6);
  expect(onCategoryChangeFn).toHaveBeenLastCalledWith(0, '');
  expect(onTreeChangeFn).toHaveBeenLastCalledWith(expect.objectContaining({actionCode:'deleted',dictCategoryId:0,isSelectionChangedState:true,isFreshState:true}));
});

it('retains the editor and error after a failed write without pretending to refresh', async () => {
  vi.mocked(dictionaryApi.submitFormFn).mockRejectedValue(new Error('write failed'));
  const {result}=renderHook(()=>useDictTree());
  await waitFor(()=>expect(result.current.isDictFetchingState).toBe(false));
  await act(async()=>result.current.openDictEditorFn());
  await act(async()=>result.current.submitDictActionFn({ parentId: 0, dictCategoryName: 'x', dictCategoryCode: 'dc_x', sort: 0, dictCategoryRemark: null }));
  expect(result.current.dictEditorData).not.toBeNull();
  expect(result.current.dictActionErrorData).toBeInstanceOf(Error);
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledOnce();
});

it('reports refresh failure after commit without retrying the write or clearing the cached tree', async () => {
  const onTreeChangeFn=vi.fn();
  const {result}=renderHook(()=>useDictTree({onDictTreeChangeFn:onTreeChangeFn}));
  await waitFor(()=>expect(result.current.isDictFetchingState).toBe(false));
  await act(async()=>result.current.openDictEditorFn());
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(createCategoryFn(6,'x'));
  vi.mocked(dictionaryApi.queryCategoriesFn).mockRejectedValue(new Error('offline'));
  await act(async()=>{await Promise.all([result.current.submitDictActionFn({ parentId: 0, dictCategoryName: 'x', dictCategoryCode: 'dc_x', sort: 0, dictCategoryRemark: null }),result.current.submitDictActionFn({ parentId: 0, dictCategoryName: 'x', dictCategoryCode: 'dc_x', sort: 0, dictCategoryRemark: null })]);});
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledOnce();
  expect(result.current.dictEditorData).toBeNull();
  expect(result.current.dictCategoriesData).toEqual(categoriesData);
  expect(onTreeChangeFn).toHaveBeenLastCalledWith(expect.objectContaining({actionCode:'created',isFreshState:false}));
  expect(showToast.success).toHaveBeenCalledWith(expect.objectContaining({title:'已保存，列表刷新失败，请重新查询。'}));
});

it('discards late details after closing and late tree responses after unmount', async () => {
  let resolveDetailsFn!: (row:DictRowDef)=>void;
  vi.mocked(dictionaryApi.queryDetailFn).mockImplementation(()=>new Promise(resolveFn=>{resolveDetailsFn=resolveFn;}));
  const onTreeChangeFn=vi.fn();
  const {result,unmount}=renderHook(()=>useDictTree({onDictTreeChangeFn:onTreeChangeFn}));
  await waitFor(()=>expect(result.current.isDictFetchingState).toBe(false));
  let pendingDetailsData!: Promise<void>;
  act(()=>{pendingDetailsData=result.current.openDictEditorFn(categoriesData[0]);});
  act(()=>result.current.closeDictEditorFn());
  await act(async()=>{resolveDetailsFn(categoriesData[0]);await pendingDetailsData;});
  expect(result.current.dictEditorData).toBeNull();
  let resolveTreeFn!: (rows:DictCategoryDef[])=>void;
  vi.mocked(dictionaryApi.queryCategoriesFn).mockImplementation(()=>new Promise(resolveFn=>{resolveTreeFn=resolveFn;}));
  let pendingTreeData!:Promise<boolean>;
  act(()=>{pendingTreeData=result.current.queryDictCategoriesFn();});
  unmount();
  await act(async()=>{resolveTreeFn([]);await pendingTreeData;});
  expect(onTreeChangeFn).toHaveBeenCalledOnce();
});

it('shows query failure locally and retries without publishing a fake empty tree', async () => {
  const onTreeChangeFn=vi.fn();
  vi.mocked(dictionaryApi.queryCategoriesFn).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(categoriesData);
  render(<DictCategoryTree onDictTreeChangeFn={onTreeChangeFn}/>);
  await waitFor(()=>expect(showToast.danger).toHaveBeenCalledOnce());
  expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
  expect(onTreeChangeFn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'重试'}));
  expect(await screen.findByRole('row',{name:'组织人事'})).toBeInTheDocument();
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledTimes(2);
  expect(onTreeChangeFn).toHaveBeenCalledOnce();
});

it('keeps a committed operation successful when the linked page cannot refresh', async () => {
  const onTreeChangeFn=vi.fn().mockImplementation(changeData=>changeData.actionCode==='loaded');
  const {result}=renderHook(()=>useDictTree({onDictTreeChangeFn:onTreeChangeFn}));
  await waitFor(()=>expect(result.current.isDictFetchingState).toBe(false));
  await act(async()=>result.current.openDictEditorFn());
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(createCategoryFn(6,'x'));
  await act(async()=>result.current.submitDictActionFn({ parentId: 0, dictCategoryName: 'x', dictCategoryCode: 'dc_x', sort: 0, dictCategoryRemark: null }));
  expect(dictionaryApi.submitFormFn).toHaveBeenCalledOnce();
  expect(result.current.dictEditorData).toBeNull();
  expect(result.current.dictActionErrorData).toBeNull();
  expect(result.current.dictQueryErrorData).toBeNull();
  expect(showToast.success).toHaveBeenCalledWith(expect.objectContaining({title:'已保存，列表刷新失败，请重新查询。'}));
});

it('keeps one server root unchanged and never publishes a virtual category', async () => {
  const onTreeChangeFn=vi.fn();
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([categoriesData[0]]);
  render(<DictCategoryTree onDictTreeChangeFn={onTreeChangeFn}/>);
  await screen.findByRole('row',{name:'系统管理'});
  expect(screen.queryByRole('row',{name:'全部'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'全部分组'})).not.toBeInTheDocument();
  expect(screen.getByRole('row',{name:'系统管理'})).toHaveAttribute('aria-level','1');
  expect(onTreeChangeFn).toHaveBeenCalledWith(expect.objectContaining({dictCategoriesData:[categoriesData[0]]}));
});

it('adds and removes the virtual root across CRUD transitions without hiding real roots', async () => {
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([categoriesData[0]]);
  vi.mocked(dictionaryApi.submitFormFn).mockResolvedValue(createCategoryFn(6,'第二根分组'));
  render(<DictCategoryTree/>);
  await screen.findByRole('row',{name:'组织人事'});
  fireEvent.click(screen.getByRole('button', { name: '系统管理 · 操作' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: '新增一级分组' }));
  const dialogData=await screen.findByRole('dialog');
  fireEvent.change(within(dialogData).getByRole('textbox',{name:'名称'}),{target:{value:'第二根分组'}});
  fireEvent.change(within(dialogData).getByRole('textbox',{name:'编码'}),{target:{value:'second_group'}});
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([categoriesData[0],createCategoryFn(6,'第二根分组')]);
  fireEvent.submit(dialogData.querySelector('form')!);
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('row',{name:'全部'})).toHaveAttribute('aria-expanded','true');
  expect(screen.getByRole('row',{name:'系统管理'})).toHaveAttribute('aria-expanded','true');
  fireEvent.click(screen.getByRole('button',{name:'第二根分组 · 操作'}));
  fireEvent.click(await screen.findByRole('menuitem',{name:/^删除/}));
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([categoriesData[0]]);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button',{name:'删除'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.queryByRole('row',{name:'全部'})).not.toBeInTheDocument();
  expect(screen.getByRole('row',{name:'系统管理'})).toHaveAttribute('aria-expanded','true');
  expect(screen.getByRole('row',{name:'系统管理'})).toHaveAttribute('aria-level','1');
  expect(dictionaryApi.deleteRowFn).toHaveBeenCalledWith('category',6);
});

it('does not add a virtual root to an empty tree', async () => {
  vi.mocked(dictionaryApi.queryCategoriesFn).mockResolvedValue([]);
  const onTreeChangeFn=vi.fn();
  render(<DictCategoryTree onDictTreeChangeFn={onTreeChangeFn}/>);
  await waitFor(()=>expect(onTreeChangeFn).toHaveBeenCalledOnce());
  expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'创建首个分组'})).toBeInTheDocument();
});

/** 搜索不触发服务端查询或业务选择；清空时恢复原来的展开状态。 */
it('filters by name, code and pinyin while retaining ancestors and the current selection', async () => {
  const onCategoryChangeFn = vi.fn();
  render(<DictCategoryTree onDictCategoryChangeFn={onCategoryChangeFn} />);
  fireEvent.click(await screen.findByText('组织人事'));
  onCategoryChangeFn.mockClear();
  expect(screen.queryByRole('button', { name: '新增分组' })).not.toBeInTheDocument();
  const dictSearchInputData = screen.getByRole('textbox', { name: '搜索名称、编码或拼音' });
  for (const dictSearchMsg of ['档案', 'ZZDA', 'ZU ZHI DANG AN', 'CATEGORY_3']) {
    fireEvent.change(dictSearchInputData, { target: { value: dictSearchMsg } });
    expect(screen.getByRole('row', { name: '组织档案' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: '系统管理' })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: '证券投研' })).not.toBeInTheDocument();
  }
  fireEvent.change(dictSearchInputData, { target: { value: 'does_not_exist' } });
  expect(screen.getByRole('status')).toHaveTextContent('暂无匹配分组');
  expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '清除分组搜索' }));
  expect(screen.getByRole('row', { name: '组织人事' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('row', { name: '组织档案' })).not.toBeInTheDocument();
  expect(screen.getByRole('row', { name: '证券投研' })).toBeInTheDocument();
  expect(onCategoryChangeFn).not.toHaveBeenCalled();
  expect(dictionaryApi.queryCategoriesFn).toHaveBeenCalledOnce();
});
