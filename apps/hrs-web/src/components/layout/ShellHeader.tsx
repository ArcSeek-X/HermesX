/**
 * 顶部页头 ShellHeader（h-14，固定在右侧列顶部，不随内容滚动）
 *
 * 含：移动端菜单按钮（< lg）、桌面端侧栏折叠按钮（>= lg）、当前路由标题/描述
 * （查当前路由 handle，与侧栏/路由同源无需维护映射）、右侧操作区
 * （股票搜索 / 主题设置 / 语言切换 / 个人设置）。
 *
 * @author Lensgcx (GaoCangxiong)
 */
import type React from 'react';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { klineApi } from '@/api/market/kline';
import { ThemeSetting } from './HeaderComponents/ThemeSetting';
import { UserSetting } from './HeaderComponents/UserSetting';
import { LanguageSwitch } from './HeaderComponents/LanguageSwitch';
import { FullscreenToggle } from './HeaderComponents/FullscreenToggle';
import { ApplicationMenu } from './HeaderComponents/ApplicationMenu';
import { MenuSwitcher } from './HeaderComponents/MenuSwitcher';
import { BackToHome } from './HeaderComponents/BackToHome';
import { ThemeToggle } from '../theme/ThemeToggle';
// import { ModeSwitch } from './HeaderComponents/ModeSwitch';
import { StockSearch } from '../common/StockSearch/StockSearch';
import { cn } from '../../utils/cn';

type ShellHeaderProps = {
  /** 切换侧边栏折叠状态（按 offcanvas → collapsed → fully 循环） */
  onToggleSidebar: () => void;
  /** 打开移动端导航抽屉 */
  onOpenMobileNav: () => void;
  /** 自定义类名，追加到根 header 元素，用于个性化样式覆盖 */
  className?: string;
};

export const ShellHeader: React.FC<ShellHeaderProps> = ({
  onToggleSidebar,
  onOpenMobileNav,
  className,
}) => {
  const navigate = useNavigate();
  const { t } = useUiLanguage();
  const location = useLocation();
  // 个股 K 线页已有独立页内搜索框，顶部搜索框在该路由下隐藏（避免重复输入入口）
  const isKLineRoute = location.pathname === '/stock/kline';
  // 窄屏首页优先保留导航和页内提示词输入，股票搜索仍在较宽屏幕的页头提供。
  const isHomeRoute = location.pathname === '/home';
  // 当前页标题/描述：保留路由 handle 读取代码以备重新开启，当前 JSX 注释不展示标题
  // 头部股票搜索框：提交后先解析成纯代码，再带 ?stockCode= 跳转 K 线页
  const [stockQuery, setStockQuery] = useState('');

  return (
    <header className={cn('hrs-header z-30 h-14 border-b border-border/60', className)}>
      <div className={cn("flex h-full w-full items-center", isHomeRoute ? "gap-1 sm:gap-3" : "gap-3")}>
        {/* 移动端菜单按钮（< lg 断点显示） */}
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border/70 bg-card/70 text-secondary-text transition-colors hover:bg-hover hover:text-foreground lg:hidden"
          aria-label={t('layout.openNav')}
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* 桌面端侧边栏折叠/展开按钮（>= lg 断点显示） */}
        <MenuSwitcher onToggleSidebar={onToggleSidebar} />

        {/* 回到主页按钮：点击跳转 /home */}
        <BackToHome />

        {/* 我的应用下拉面板：应用入口从 MENU_MANIFEST 真源渲染 */}
        <ApplicationMenu />

        {/* 当前路由标题 + 描述 */}
        <div className="min-w-0 flex-1">
          {/* <p className="truncate text-sm font-semibold text-foreground">{title}</p>
          <p className="truncate text-xs text-secondary-text">{description}</p> */}
        </div>

        {/* 右侧操作区：股票搜索 / 主题设置 / 中英文切换 / 个人设置 */}
        <div className={cn("flex items-center", isHomeRoute ? "gap-1 sm:gap-2" : "gap-2")}>
          {!isKLineRoute && (
            <StockSearch
              value={stockQuery}
              size="sm"
              onChange={setStockQuery}
              onSubmit={async (stock) => {
                const keyword = (stock.canonicalCode || stock.code || '').trim();
                if (!keyword) return;
                // 只把纯代码放进 URL：中文名等无代码输入先经后端搜索解析，避免脏值写进 K 线页 store
                const numericCode = keyword.replace(/[（）]/g, '').match(/\d{4,7}/)?.[0] ?? '';
                let stockCode = numericCode || (/^[\dA-Za-z.]+$/.test(keyword) ? keyword : '');
                if (!stockCode) {
                  try {
                    const searchResults = await klineApi.searchStocks(keyword);
                    stockCode = searchResults?.[0]?.code ?? '';
                  } catch {
                    return;
                  }
                }
                stockCode = stockCode.split('.')[0].trim().toUpperCase();
                if (!stockCode) return;
                setStockQuery('');
                // 统一跳转模式：带 ?stockCode= 直达 K 线页，与自选股列表一致
                navigate(`/stock/kline?stockCode=${encodeURIComponent(stockCode)}`);
              }}
              onClear={() => setStockQuery('')}
              className={cn("h-9 text-xs w-60", isHomeRoute && "max-sm:hidden")}
            />
          )}
          {/* <ModeSwitch /> */}
          <ThemeSetting />
          <ThemeToggle />
          <LanguageSwitch />
          <FullscreenToggle />
          <UserSetting/>
        </div>
      </div>
    </header>
  );
};
