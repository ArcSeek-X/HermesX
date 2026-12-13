/**
 * @file Docs_userIdentityCard.tsx
 * @description 用户身份卡 Demo，展示单元格、小卡片和详细卡片占位。
 * @author Lensgcx (GaoCangxiong)
 */
import { useState } from 'react';
import { HrsButton } from '@components/basic/HrsButton';
import { UserIdentityCard } from '@components/common/Card/UserIdentityCard';
import { AppPage } from '@components/layout/AppPage';
import { PageHeader } from '@components/layout/PageLayout/PageHeader';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { DocsSection } from '../DocsSection';

const DEMO_USERS = [
  { userName: '示例用户甲', userAccount: 'demo-alex', userSex: 0 },
  { userName: '示例用户乙', userAccount: 'demo-taylor', userSex: 1 },
  { userName: '示例用户丙', userAccount: 'demo-jordan', userSex: 0 },
  { userName: '示例用户丁', userAccount: 'demo-morgan', userSex: 1 },
  { userName: '示例用户戊', userAccount: 'demo-casey', userSex: 0 },
  { userName: '示例用户己', userAccount: 'demo-riley', userSex: 1 },
  { userName: '示例用户庚', userAccount: 'demo-jamie', userSex: 0 },
  { userName: '示例用户辛', userAccount: 'demo-quinn', userSex: 1 },
] as const;

/** 使用本地示例数据展示身份卡的外观和关闭行为。 */
export default function DocsUserIdentityCardPage() {
  const { t } = useUiLanguage();
  const [visibleUsers, setVisibleUsers] = useState<(typeof DEMO_USERS)[number][]>(() => [...DEMO_USERS]);
  const [entryRun, setEntryRun] = useState(0);

  /** 恢复已关闭的卡片并重新挂载整组卡片，重播入场动画。 */
  function replayEntry() {
    setVisibleUsers([...DEMO_USERS]);
    setEntryRun(current => current + 1);
  }

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t('layout.nav.development.docsUserIdentityCard.title')}
          description={t('layout.nav.development.docsUserIdentityCard.description')}
        />

        <DocsSection title="示例一：单元格" description="默认风格无边框，头像未提供时按性别使用本地默认图。">
          <div className="flex flex-wrap gap-6">
            <UserIdentityCard userName="示例用户甲" userAccount="demo-alex" userSex={0} />
            <UserIdentityCard userName="示例用户乙" userAccount="demo-taylor" userSex={1} />
          </div>
        </DocsSection>

        <DocsSection title="示例二：可关闭的小卡片" description="小卡片按顺序淡入上移，可单独关闭。重播入场会恢复全部卡片并重新播放动画。">
          <div className="flex flex-col items-start gap-3">
            <HrsButton type="button" size="sm" variant="secondary" onClick={replayEntry}>
              重播入场
            </HrsButton>
            <div key={entryRun} className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
              {visibleUsers.map(({ userName, userAccount, userSex }, index) => (
                <UserIdentityCard
                  key={userAccount}
                  userName={userName}
                  userAccount={userAccount}
                  userSex={userSex}
                  type="noteCard"
                  ordinal={index}
                  onClose={() => setVisibleUsers(users => users.filter(user => user.userAccount !== userAccount))}
                />
              ))}
            </div>
          </div>
        </DocsSection>

        <DocsSection title="示例三：详细卡片占位" description="详细卡片预留为空白占位。">
          <UserIdentityCard className="w-52 max-w-full rounded-md border border-dashed border-subtle" type="detailsCard" />
        </DocsSection>
      </div>
    </AppPage>
  );
}
