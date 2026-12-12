/**
 * 用户列表表格：平铺用户行 + 服务端分页，支持行内详情/编辑/启停/删除。
 * 表体为平铺结构（无树列），分页由页面 Hook 通过 pagination 受控。
 * 列定义按依赖缓存，页面无关状态变化不会引起整表重算；详情请求期间只冻结被点中的那一行。
 */

import { createContext, memo, useContext, useMemo } from 'react';
import { Ban, CircleCheck, Eye, Loader2, Pencil, Trash2 } from 'lucide-react';
import { AnimCard } from '@components';
import { Table, type TableColumnDef } from '@components/basic/Table';
import { Chip } from '@components/basic/Chip';
import { HrsButton } from '@components/basic/HrsButton';
import { Tooltip } from '@components/basic/Tooltip';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import type { UserPageDef, UserRowDef } from '@/types/systemUser';

interface UserTableProps {
  /** 当前页数据：list 为平铺用户记录，total/pages 为分页统计 */
  userTableData: UserPageDef;
  /** 分页页码变化回调 */
  onPageChange: (userPageNum: number) => void;
  /** 查看详情 */
  onViewUser: (user: UserRowDef) => void;
  /** 编辑用户 */
  onEditUser: (user: UserRowDef) => void;
  /** 启用或停用用户 */
  onToggleUserStatus: (user: UserRowDef) => void;
  /** 删除用户 */
  onDeleteUser: (user: UserRowDef) => void;
  /** 查询进行中 */
  isUserFetchingState: boolean;
  /** 增删改进行中，禁用行内操作按钮 */
  areUserActionsDisabledState: boolean;
  /** 正在拉取详情的用户主键；只冻结该行，避免整表在详情请求期间失去响应 */
  preparingUserId: number | null;
}

/** 空值占位符：列表统一用破折号表示无值。 */
const EMPTY_TEXT_PLACEHOLDER = '—';
/** 头像兜底：地址缺失或加载失败时显示姓名首字，避免出现破图。 */
const AVATAR_INITIAL_PLACEHOLDER = '?';

/** 行内操作的忙碌态：只驱动操作列重渲染，不进入列定义依赖。 */
interface UserRowBusyDef {
  /** 正在拉取详情的用户主键 */
  preparingUserId: number | null;
  /** 增删改进行中 */
  areUserActionsDisabledState: boolean;
}

const UserRowBusyContext = createContext<UserRowBusyDef>({
  preparingUserId: null,
  areUserActionsDisabledState: false,
});

interface UserRowActionsProps {
  /** 目标用户行 */
  user: UserRowDef;
  /** 查看详情 */
  onViewUser: (user: UserRowDef) => void;
  /** 编辑用户 */
  onEditUser: (user: UserRowDef) => void;
  /** 启用或停用用户 */
  onToggleUserStatus: (user: UserRowDef) => void;
  /** 删除用户 */
  onDeleteUser: (user: UserRowDef) => void;
}

/**
 * 行内操作按钮：忙碌态由 context 提供，只有操作列会随详情/写入状态重渲染。
 * 详情请求期间该行展示加载提示而不是一排禁用按钮，其他行保持可操作。
 */
const UserRowActions = memo(function UserRowActions(props: UserRowActionsProps) {
  const { t } = useUiLanguage();
  const { preparingUserId, areUserActionsDisabledState } = useContext(UserRowBusyContext);
  const { user, onViewUser, onEditUser, onToggleUserStatus, onDeleteUser } = props;

  if (preparingUserId === user.userId) {
    return (
      <div role="status" className="flex items-center gap-2 text-xs text-muted-text">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Tooltip content={t('userManagement.detail')}>
        <HrsButton
          className="text-foreground-soft"
          size="xxs"
          variant="ghost"
          aria-label={t('userManagement.detail')}
          isDisabled={areUserActionsDisabledState}
          onClick={() => onViewUser(user)}
        >
          <Eye size={14} />
        </HrsButton>
      </Tooltip>
      <Tooltip content={t('userManagement.edit')}>
        <HrsButton
          className="text-foreground-soft"
          size="xxs"
          variant="ghost"
          aria-label={t('userManagement.edit')}
          isDisabled={areUserActionsDisabledState}
          onClick={() => onEditUser(user)}
        >
          <Pencil size={14} />
        </HrsButton>
      </Tooltip>
      <Tooltip content={t(user.userStatus === 1 ? 'userManagement.disable' : 'userManagement.enable')}>
        <HrsButton
          className="text-foreground-soft"
          size="xxs"
          variant="ghost"
          aria-label={t(user.userStatus === 1 ? 'userManagement.disable' : 'userManagement.enable')}
          isDisabled={areUserActionsDisabledState}
          onClick={() => onToggleUserStatus(user)}
        >
          {/* 图标表达本次要执行的动作：启用中的账号点按后停用（禁止），停用的账号点按后启用（对勾）。 */}
          {user.userStatus === 1 ? <Ban size={14} /> : <CircleCheck size={14} />}
        </HrsButton>
      </Tooltip>
      <Tooltip content={t('userManagement.delete')}>
        <HrsButton
          className="text-foreground-soft"
          size="xxs"
          variant="ghost"
          aria-label={t('userManagement.delete')}
          isDisabled={areUserActionsDisabledState}
          onClick={() => onDeleteUser(user)}
        >
          <Trash2 size={14} />
        </HrsButton>
      </Tooltip>
    </div>
  );
});

interface UserAvatarProps {
  /** 头像图片地址，可空 */
  userAvatar: string | null;
  /** 用户姓名，用于生成兜底首字与替代文本 */
  userName: string;
}

/**
 * 列表头像：固定尺寸圆形，加载失败或地址缺失时回退为首字。
 * 用原生 img 而非图片组件，避免为单点需求引入额外依赖。
 */
function UserAvatar(props: UserAvatarProps) {
  const userAvatarInitialText = props.userName.trim().charAt(0) || AVATAR_INITIAL_PLACEHOLDER;
  if (!props.userAvatar) {
    return (
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-faint text-xs font-medium text-primary"
      >
        {userAvatarInitialText}
      </span>
    );
  }
  return (
    <img
      alt={props.userName}
      className="size-8 shrink-0 rounded-full object-cover"
      loading="lazy"
      src={props.userAvatar}
    />
  );
}

export const UserTable = memo(function UserTable(props: UserTableProps) {
  const { t } = useUiLanguage();
  const {
    userTableData,
    onPageChange,
    onViewUser,
    onEditUser,
    onToggleUserStatus,
    onDeleteUser,
    isUserFetchingState,
    areUserActionsDisabledState,
    preparingUserId,
  } = props;

  /**
   * 列定义只在文案、禁用态或回调变化时重建。
   * 页面其他状态（打开确认框、写操作反馈等）不会让 20 行 × 17 列重新计算。
   */
  const columns = useMemo<TableColumnDef<UserRowDef>[]>(() => {
    /**
     * 构造纯文本列：超长内容用 tooltip 展示，空值显示破折号。
     *
     * @param fieldName - 渲染的用户字段名
     * @param title - 列标题文案
     * @param width - 列最小宽度与默认宽度
     * @returns 对应字段的表格列定义
     */
    const buildTextColumn = (
      fieldName: 'userNickname' | 'userPhone' | 'userEmail'
        | 'userCertificateType' | 'userCertificateNumber' | 'organizationName'
        | 'userPosition' | 'userJob' | 'userRemark',
      title: string,
      width: number,
    ): TableColumnDef<UserRowDef> => ({
      key: fieldName,
      title,
      minWidth: width,
      defaultWidth: width,
      render: user => (
        <Tooltip content={user[fieldName] ?? undefined}>
          <span className="block truncate">{user[fieldName] || EMPTY_TEXT_PLACEHOLDER}</span>
        </Tooltip>
      ),
    });

    return [
      {
        key: 'userAccount',
        title: t('userManagement.column.userNameAndAccount'),
        minWidth: 200,
        defaultWidth: 220,
        isRowHeader: true,
        fixed: 'left',
        render: user => (
          // 头像与姓名/账号左右布局：头像固定尺寸，文字区可截断，避免撑破列宽。
          <div className="flex min-w-0 items-center gap-2">
            <UserAvatar userAvatar={user.userAvatar} userName={user.userName} />
            <div className="min-w-0">
              <span className="block truncate font-medium">{user.userName}</span>
              <span className="block truncate text-xs text-muted-text">{user.userAccount}</span>
            </div>
          </div>
        ),
      },
      buildTextColumn('userNickname', t('userManagement.column.userNickname'), 100),
      buildTextColumn('organizationName', t('userManagement.column.organizationName'), 160),
      {
        key: 'userSex',
        title: t('userManagement.column.userSex'),
        minWidth: 70,
        defaultWidth: 70,
        render: user => (
          <span className="block truncate">
            {user.userSex === null
              ? EMPTY_TEXT_PLACEHOLDER
              : t(user.userSex === 0 ? 'userManagement.male' : 'userManagement.female')}
          </span>
        ),
      },
      {
        key: 'userAge',
        title: t('userManagement.column.userAge'),
        minWidth: 70,
        defaultWidth: 70,
        render: user => <span className="block truncate">{user.userAge ?? EMPTY_TEXT_PLACEHOLDER}</span>,
      },
      buildTextColumn('userCertificateType', t('userManagement.column.userCertificateType'), 110),
      buildTextColumn('userCertificateNumber', t('userManagement.column.userCertificateNumber'), 160),
      buildTextColumn('userPosition', t('userManagement.column.userPosition'), 130),
      buildTextColumn('userJob', t('userManagement.column.userJob'), 110),
      buildTextColumn('userPhone', t('userManagement.column.userPhone'), 130),
      buildTextColumn('userEmail', t('userManagement.column.userEmail'), 190),
      {
        key: 'userEmploymentState',
        title: t('userManagement.column.userEmploymentState'),
        minWidth: 90,
        defaultWidth: 90,
        render: user => (
          <Chip size="xs" color={user.userEmploymentState === 1 ? 'success' : 'default'} variant="soft">
            {t(user.userEmploymentState === 1 ? 'userManagement.employed' : 'userManagement.resigned')}
          </Chip>
        ),
      },
      {
        key: 'userStatus',
        title: t('userManagement.column.userStatus'),
        minWidth: 90,
        defaultWidth: 90,
        render: user => (
          <Chip size="xs" color={user.userStatus === 1 ? 'success' : 'danger'} variant="soft">
            {t(user.userStatus === 1 ? 'userManagement.enabled' : 'userManagement.disabled')}
          </Chip>
        ),
      },
      buildTextColumn('userRemark', t('userManagement.column.userRemark'), 180),
      {
        key: 'userActions',
        title: t('userManagement.actions'),
        minWidth: 160,
        defaultWidth: 160,
        fixed: 'right',
        render: user => (
          <UserRowActions
            user={user}
            onViewUser={onViewUser}
            onEditUser={onEditUser}
            onToggleUserStatus={onToggleUserStatus}
            onDeleteUser={onDeleteUser}
          />
        ),
      },
    ];
  }, [t, onViewUser, onEditUser, onToggleUserStatus, onDeleteUser]);

  /** 分页对象保持稳定，避免表格因新对象引用重渲染。 */
  const pagination = useMemo(() => ({
    total: userTableData.total,
    pageSize: userTableData.pageSize,
    pages: userTableData.pages,
    pageNum: userTableData.pageNum,
    onPageChange,
  }), [userTableData, onPageChange]);

  /** 忙碌态对象只在真正变化时通知操作列，避免整表跟着重建。 */
  const userRowBusyData = useMemo(
    () => ({ preparingUserId, areUserActionsDisabledState }),
    [preparingUserId, areUserActionsDisabledState],
  );

  return (
    <UserRowBusyContext.Provider value={userRowBusyData}>
      <AnimCard
        aria-label={t('userManagement.list')}
        aria-busy={isUserFetchingState}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-elevated"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-subtle px-4 py-3 text-sm">
          <h2 className="font-semibold text-foreground">{t('userManagement.list')}</h2>
          <span role="status" className="text-xs text-muted-text">
            {isUserFetchingState
              ? t('userManagement.fetching')
              : t('userManagement.totalCount', { count: userTableData.total })}
          </span>
        </div>

        <Table
          rows={userTableData.list}
          columns={columns}
          rowKey="userId"
          selectionMode="none"
          fillHeight
          wrapperClassName="min-h-80"
          isLoading={isUserFetchingState}
          pagination={pagination}
        />
      </AnimCard>
    </UserRowBusyContext.Provider>
  );
});
