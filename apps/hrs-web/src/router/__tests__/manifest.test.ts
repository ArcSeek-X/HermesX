import { describe, expect, it } from 'vitest';
import { MENU_MANIFEST } from '../manifest';
import { resolvePageImporter } from '../asyncRouteFactory';
import { UI_TEXT } from '../../i18n/uiText';
import type { NavMenuNode } from '../../types/moduleMenu';

const flatten = (nodes: NavMenuNode[]): NavMenuNode[] =>
  nodes.flatMap((node) => [node, ...flatten(node.children ?? [])]);

const nodes = flatten(MENU_MANIFEST);

describe('统一菜单清单契约', () => {
  it('保留三个模块、13 个分组和 58 个页面，统一使用 menuCode/menuType', () => {
    expect(MENU_MANIFEST.map((node) => [node.menuCode, node.menuType])).toEqual([
      ['productMode', 'module'], ['developmentMode', 'module'], ['systemMode', 'module'],
    ]);
    expect(nodes.filter((node) => node.menuType === 'group')).toHaveLength(13);
    expect(nodes.filter((node) => node.menuType === 'page')).toHaveLength(58);
    expect(new Set(nodes.map((node) => node.menuCode)).size).toBe(nodes.length);
    for (const node of nodes) {
      expect(['module', 'group', 'page']).toContain(node.menuType);
      expect(node.menuName).toBeTypeOf('string');
      expect(node.menuDescription).toBeTypeOf('string');
      expect(node.menuStatus).toBe(1);
      expect(node.menuVisible).toBe(true);
      expect(node.menuExpanded).toBeTypeOf('boolean');
      expect(node.menuSort).toBeGreaterThanOrEqual(0);
      for (const oldField of ['moduleId', 'moduleName', 'moduleDescription', 'moduleIcon',
        'moduleGroupId', 'moduleGroupName', 'menuId', 'routePath', 'description', 'level']) {
        expect(node).not.toHaveProperty(oldField);
      }
      // 后端尚未接入，不用数组序号或字符串业务码伪造数据库主键。
      expect(node.id).toBeUndefined();
      expect(node.menuParentId).toBeUndefined();
    }
  });

  it('全部页面保留有效路由、登录策略及真实可解析的页面文件', () => {
    const pages = nodes.filter((node) => node.menuType === 'page');
    expect(new Set(pages.map((node) => node.menuRoutePath)).size).toBe(pages.length);
    for (const page of pages) {
      expect(page.menuRoutePath).toMatch(/^\//);
      expect(page.auth).toBe('protected');
      expect(resolvePageImporter(page.menuPagePath)).toBeTypeOf('function');
    }
    expect(pages.find((node) => node.menuCode === 'docs-radio')).toMatchObject({
      menuRoutePath: '/docs/component/radio', menuPagePath: 'pages/DocsPage/Components/Docs_radio',
    });
    expect(pages.find((node) => node.menuCode === 'docs-search-conditions')).toMatchObject({
      menuRoutePath: '/docs/component/searchConditions', menuPagePath: 'pages/DocsPage/Components/Docs_searchConditions',
    });
    expect(pages.find((node) => node.menuCode === 'docs-date-range-picker')).toMatchObject({
      menuRoutePath: '/docs/component/dateRangePicker', menuPagePath: 'pages/DocsPage/Components/Docs_dateRangePicker',
    });
    expect(pages.find((node) => node.menuCode === 'watchlist')).toMatchObject({
      menuRoutePath: '/watchlist', menuPagePath: 'pages/ProductMode/WatchlistPage/WatchlistPage',
    });
  });

  it('布局分组中的用户身份卡紧跟列表卡片', () => {
    const layoutPages = nodes.find(node => node.menuCode === 'Layout')?.children ?? [];
    const listCardIndex = layoutPages.findIndex(node => node.menuCode === 'docs-list-card');
    expect(listCardIndex).toBeGreaterThanOrEqual(0);
    expect(layoutPages[listCardIndex + 1]).toMatchObject({
      menuCode: 'docs-user-identity-card',
      menuRoutePath: '/docs/component/userIdentityCard',
      menuSort: layoutPages[listCardIndex].menuSort + 1,
    });
    expect(layoutPages.map(node => node.menuSort)).toEqual(layoutPages.map((_, index) => index));
  });

  it('表单分组按业务顺序排列，menuSort 与物理顺序一致', () => {
    const formGroup = MENU_MANIFEST
      .flatMap((node) => node.children ?? [])
      .find((node) => node.menuCode === 'Form');
    expect(formGroup?.children?.map((node) => node.menuCode)).toEqual([
      'docs-input', 'docs-text-area', 'docs-select', 'docs-checkbox', 'docs-radio',
      'docs-number-field', 'docs-date-picker', 'docs-date-range-picker', 'docs-hrs-switch',
      'docs-country-market-select', 'docs-dict-select', 'docs-basic-tree-select', 'docs-org-tree-select',
      'docs-dict-category-tree-select', 'docs-user-choise', 'docs-search-conditions',
    ]);
    expect(formGroup?.children?.map((node) => node.menuSort)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it('选择器类菜单在三语下使用一致的名称', () => {
    const menuNameKeys = [
      'layout.nav.development.docsSelect.title',
      'layout.nav.development.docsDictSelect.title',
      'layout.nav.development.docsOrgTreeSelect.title',
      'layout.nav.development.docsCountryMarketSelect.title',
      'layout.nav.development.docsBasicTreeSelect.title',
    ] as const;
    expect(UI_TEXT.zh[menuNameKeys[0]]).toBe('选择器');
    expect(UI_TEXT['zh-Hant'][menuNameKeys[0]]).toBe('選擇器');
    expect(UI_TEXT.en[menuNameKeys[0]]).toBe('Selector');
    expect(UI_TEXT.zh[menuNameKeys[1]]).toBe('字典选择器');
    expect(UI_TEXT['zh-Hant'][menuNameKeys[1]]).toBe('字典選擇器');
    expect(UI_TEXT.en[menuNameKeys[1]]).toBe('Dict Selector');
    expect(UI_TEXT.zh[menuNameKeys[2]]).toBe('组织选择器');
    expect(UI_TEXT['zh-Hant'][menuNameKeys[2]]).toBe('組織選擇器');
    expect(UI_TEXT.en[menuNameKeys[2]]).toBe('Organization Selector');
    expect(UI_TEXT.zh[menuNameKeys[3]]).toBe('国家市场选择');
    expect(UI_TEXT['zh-Hant'][menuNameKeys[3]]).toBe('國家市場選擇');
    expect(UI_TEXT.en[menuNameKeys[3]]).toBe('Country Market Selector');
    expect(UI_TEXT.zh[menuNameKeys[4]]).toBe('基础树选择器');
    expect(UI_TEXT['zh-Hant'][menuNameKeys[4]]).toBe('基礎樹選擇器');
    expect(UI_TEXT.en[menuNameKeys[4]]).toBe('Basic Tree Selector');
  });
});
