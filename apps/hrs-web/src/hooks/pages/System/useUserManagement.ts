/**
 * 用户管理页面的全部状态与操作：筛选、分页、列表、详情回填与写入。
 *
 * 三个关键设计约束：
 * - 组织树组件只通过选择通知传入组织条件，本 Hook 不持有组织树数据，也不向任何弹窗回传组织快照；
 * - 查询与编辑弹窗各用递增代次号拒绝过期响应，避免快速切换筛选或关闭弹窗后结果错乱；
 * - 保存/删除用 ref 互斥锁防止重复提交；写失败保留弹窗草稿，写成功后再刷新列表。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { userApi } from '../../../api/system/userManagement';
import type {
  UserDetailDef,
  UserEditorDef,
  UserFilterDef,
  UserOrganizationSelectionDef,
  UserPageDef,
  UserQueryDef,
  UserRowDef,
  UserWriteDef,
} from '../../../types/systemUser';

/** 写操作后的页面提示：成功态与「写成功但列表刷新失败」两态。 */
export type UserActionFeedbackCode = 'created' | 'updated' | 'statusChanged' | 'deleted'
  | 'savedRefreshFailed' | 'deletedRefreshFailed' | null;

const DEFAULT_USER_PAGE_SIZE = 20;

/** 每次调用返回新的查询对象，避免调用方复用同一对象时被后续修改污染。 */
const createInitUserQuery = (): UserQueryDef => ({ pageNum: 1, pageSize: DEFAULT_USER_PAGE_SIZE, filterList: [] });

/** 新增用户的初始表单字段：在职、启用，排序 0，可空字段为 null。 */
const createEmptyUserWriteData = (): UserWriteDef => ({
  userAccount: '',
  userName: '',
  userNickname: null,
  userPhone: null,
  userEmail: null,
  userAvatar: null,
  userSex: null,
  userAge: null,
  organizationId: null,
  userPosition: null,
  userJob: null,
  userEmploymentState: 1,
  userStatus: 1,
  userOrder: 0,
  userRemark: null,
});

/**
 * 从详情提取可编辑字段，只保留 UserWriteDef 声明的字段。
 * organizationName、enterpriseId、证件字段与审计字段属于只读数据，不能回填到保存请求体。
 *
 * @param userDetailData - 详情接口返回的用户记录
 * @returns 可直接提交的新增/编辑字段
 */
const buildUserWriteData = (userDetailData: UserDetailDef): UserWriteDef => ({
  userAccount: userDetailData.userAccount,
  userName: userDetailData.userName,
  userNickname: userDetailData.userNickname,
  userPhone: userDetailData.userPhone,
  userEmail: userDetailData.userEmail,
  userAvatar: userDetailData.userAvatar,
  userSex: userDetailData.userSex,
  userAge: userDetailData.userAge,
  organizationId: userDetailData.organizationId,
  userPosition: userDetailData.userPosition,
  userJob: userDetailData.userJob,
  userEmploymentState: userDetailData.userEmploymentState,
  userStatus: userDetailData.userStatus,
  userOrder: userDetailData.userOrder,
  userRemark: userDetailData.userRemark,
});

/**
 * 把组织树选择合并进筛选条件：组织与「包含下级」始终成对出现。
 * @param userFiltersData - 页面自有的筛选条件（关键词、状态等）
 * @param userOrganizationSelectionData - 当前选中的组织与包含下级开关
 * @returns 追加组织条件后的筛选数组
 */
function withUserOrganizationFilterFn(
  userFiltersData: UserFilterDef[],
  userOrganizationSelectionData: UserOrganizationSelectionDef,
): UserFilterDef[] {
  const { organizationId, includeDescendants } = userOrganizationSelectionData;
  if (organizationId === null) return userFiltersData;
  const userOrganizationFiltersData: UserFilterDef[] = [
    { fieldName: 'organizationId', comparison: 'EQUAL', fieldValue: organizationId },
  ];
  // 「包含下级」只在勾选时提交，避免服务端收到无意义的 false 条件。
  if (includeDescendants) {
    userOrganizationFiltersData.push({ fieldName: 'includeDescendants', comparison: 'EQUAL', fieldValue: true });
  }
  return [...userFiltersData, ...userOrganizationFiltersData];
}

export function useUserManagement() {
  // ── 列表查询状态 ──────────────────────────────────────────────────────────
  /** 当前页用户列表；total/pages 为全量统计。 */
  const [userTableData, setUserPageFn] = useState<UserPageDef>({
    list: [], total: 0, pages: 0, pageNum: 1, pageSize: DEFAULT_USER_PAGE_SIZE,
  });
  /** 筛选组件重置版本号：写入成功后递增，通过 key 重新挂载清空草稿。 */
  const [userFilterResetVersionCode, setUserFilterResetVersionFn] = useState(0);
  /** 初始为 true，让首屏直接显示加载态而不是闪一下空列表。 */
  const [isUserFetchingState, setIsUserFetchingFn] = useState(true);
  /** 查询失败原因，页面据此展示错误态与重试入口。 */
  const [userQueryErrorData, setUserQueryErrorFn] = useState<unknown>(null);
  /** 保存/删除失败原因，由资料弹窗和删除确认框共用。 */
  const [userActionErrorData, setUserActionErrorFn] = useState<unknown>(null);
  /** 写操作结果提示，区分「成功」与「写成功但列表刷新失败」。 */
  const [userActionFeedbackCode, setUserActionFeedbackFn] = useState<UserActionFeedbackCode>(null);

  // ── 弹窗状态 ──────────────────────────────────────────────────────────────
  /** 资料弹窗入参（新增/详情/编辑共用）；null 表示未打开。 */
  const [userEditorDialogData, setUserEditorDialogFn] = useState<UserEditorDef | null>(null);
  /** 删除确认框的目标用户；null 表示未打开。 */
  const [userDeleteDialogData, setUserDeleteDialogFn] = useState<UserRowDef | null>(null);
  /** 启停确认框的目标用户；null 表示未打开。 */
  const [userStatusDialogData, setUserStatusDialogFn] = useState<UserRowDef | null>(null);
  /** 正在拉取详情的用户主键；null 表示没有待回填的详情请求。只冻结该行的操作，不阻塞整表。 */
  const [userPreparingEditorIdState, setUserPreparingEditorIdFn] = useState<number | null>(null);
  /** 保存中的加载态，用于禁用提交按钮。 */
  const [isUserSavingState, setIsUserSavingFn] = useState(false);
  /** 删除中的加载态，用于禁用确认按钮。 */
  const [isUserDeletingState, setIsUserDeletingFn] = useState(false);
  /** 启停中的加载态，用于禁用确认按钮。 */
  const [isUserChangingStatusState, setIsUserChangingStatusFn] = useState(false);

  // ── 引用：跨渲染共享、但不触发重渲染的控制量 ──────────────────────────────
  /** 页面自有的筛选条件（不含组织条件），由最近一次提交决定。 */
  const userFiltersRefData = useRef<UserFilterDef[]>([]);
  /** 当前组织选择，来自组织树通知；只用于拼装筛选条件。默认包含下级，与组织树初始态一致。 */
  const userOrganizationSelectionRefData = useRef<UserOrganizationSelectionDef>({
    organizationId: null, includeDescendants: true,
  });
  /** 最近一次实际发出的查询，供「重试」和删除后原地刷新复用。 */
  const userQueryRefData = useRef(createInitUserQuery());
  /** 查询代次：只有最新一次请求能写回状态，旧响应一律丢弃。 */
  const userQueryGenerationRefData = useRef(0);
  /** 弹窗代次：关闭弹窗后到达的旧响应不得重新写入弹窗状态。 */
  const userEditorGenerationRefData = useRef(0);
  /** 写操作互斥锁：保存或删除进行中拒绝第二次提交。 */
  const userMutationInFlightRefData = useRef(false);
  /** 组件是否已挂载：卸载后所有异步回调都不再 setState。 */
  const isUserPageMountedRefData = useRef(false);

  /**
   * 拉取一页用户列表。页码越界时自动回退到最后一页重查；每个请求带代次号，
   * 过期或未挂载时直接丢弃结果。返回本次结果是否真正写回了页面。
   *
   * @param userQueryData - 页码、页大小与筛选条件
   * @returns 是否真正写回页面状态
   */
  const fetchUserPageFn = useCallback(async (userQueryData: UserQueryDef): Promise<boolean> => {
    // 发请求前先递增代次，保证后发请求的代次一定更大。
    const userQueryGenerationCode = ++userQueryGenerationRefData.current;
    userQueryRefData.current = userQueryData;
    setIsUserFetchingFn(true);
    setUserQueryErrorFn(null);
    try {
      let requestedQueryData = userQueryData;
      let fetchedUserPageData = await userApi.queryUsers(requestedQueryData);
      if (!isUserPageMountedRefData.current
        || userQueryGenerationCode !== userQueryGenerationRefData.current) return false;
      // 删除末页最后一条后，原页码会超过总页数；回退到最后一页重查，避免展示空列表。
      if (fetchedUserPageData.total > 0 && fetchedUserPageData.pageNum > fetchedUserPageData.pages) {
        requestedQueryData = { ...requestedQueryData, pageNum: fetchedUserPageData.pages };
        fetchedUserPageData = await userApi.queryUsers(requestedQueryData);
      }
      // 组件已卸载，或期间又发起了新查询：本次结果作废。
      if (!isUserPageMountedRefData.current
        || userQueryGenerationCode !== userQueryGenerationRefData.current) return false;
      // 记录回退后的真实页码，重试与删除后刷新都基于它。
      userQueryRefData.current = requestedQueryData;
      setUserPageFn(fetchedUserPageData);
      return true;
    } catch (userQueryError) {
      if (isUserPageMountedRefData.current
        && userQueryGenerationCode === userQueryGenerationRefData.current) setUserQueryErrorFn(userQueryError);
      return false;
    } finally {
      if (isUserPageMountedRefData.current
        && userQueryGenerationCode === userQueryGenerationRefData.current) setIsUserFetchingFn(false);
    }
  }, []);

  /** 用当前筛选条件与组织选择重新查询指定页。 */
  const queryUserPageFn = useCallback((userPageNum: number) => {
    void fetchUserPageFn({
      ...createInitUserQuery(),
      pageNum: userPageNum,
      filterList: withUserOrganizationFilterFn(userFiltersRefData.current, userOrganizationSelectionRefData.current),
    });
  }, [fetchUserPageFn]);

  useEffect(() => {
    isUserPageMountedRefData.current = true;
    let isInitialQueryCancelledState = false;
    // 放到微任务里发首屏查询，避免在 render 阶段同步 setState。
    void Promise.resolve().then(() => {
      if (!isInitialQueryCancelledState) void fetchUserPageFn(createInitUserQuery());
    });
    // 卸载只标记挂载状态：所有异步回调都会先检查它，不再写回状态。
    return () => {
      isInitialQueryCancelledState = true;
      isUserPageMountedRefData.current = false;
    };
  }, [fetchUserPageFn]);

  /**
   * 提交筛选条件：记录页面自有条件并回到第 1 页。
   * @param userFiltersData - 筛选组件提交的条件（不含组织条件）
   */
  const queryUserTableFn = useCallback((userFiltersData: UserFilterDef[]) => {
    setUserActionFeedbackFn(null);
    userFiltersRefData.current = userFiltersData;
    queryUserPageFn(1);
  }, [queryUserPageFn]);

  /**
   * 组织树选择通知：以当前已提交筛选条件从第 1 页重新查询。
   * @param userOrganizationSelectionData - 当前选中的组织与包含下级开关
   */
  const changeUserOrganizationSelectionFn = useCallback((
    userOrganizationSelectionData: UserOrganizationSelectionDef,
  ) => {
    userOrganizationSelectionRefData.current = userOrganizationSelectionData;
    setUserActionFeedbackFn(null);
    queryUserPageFn(1);
  }, [queryUserPageFn]);

  /** 用最后一次实际提交的查询重试，保留原有筛选条件与页码。 */
  const retryUserQueryFn = useCallback(() => {
    void fetchUserPageFn(userQueryRefData.current);
  }, [fetchUserPageFn]);

  /**
   * 跳转分页；筛选条件沿用最后一次查询，不从草稿重新拼装。
   * @param userPageNum - 目标页码，从 1 开始
   */
  const changeUserTablePageFn = useCallback((userPageNum: number) => {
    void fetchUserPageFn({ ...userQueryRefData.current, pageNum: userPageNum });
  }, [fetchUserPageFn]);

  /**
   * 打开资料弹窗：编辑/详情先拉取最新详情，避免从缺少可空字段的列表行拼接请求。
   * @param userTargetData - 目标用户行；不传表示新增
   * @param isReadOnlyState - 是否以只读详情视图打开
   */
  const openUserEditorDialogFn = useCallback(async (userTargetData?: UserRowDef, isReadOnlyState = false) => {
    const userEditorGenerationCode = ++userEditorGenerationRefData.current;
    setUserActionErrorFn(null);
    setUserActionFeedbackFn(null);
    // 只标记被点中的那一行，避免整表在详情请求期间被冻结。
    setUserPreparingEditorIdFn(userTargetData?.userId ?? null);
    try {
      const latestUserData = userTargetData ? await userApi.getUser(userTargetData.userId) : undefined;
      // 弹窗已关闭或又被重新打开：丢弃本次结果。
      if (!isUserPageMountedRefData.current
        || userEditorGenerationCode !== userEditorGenerationRefData.current) return;
      setUserEditorDialogFn({
        userId: latestUserData?.userId ?? null,
        initialFields: latestUserData ? buildUserWriteData(latestUserData) : createEmptyUserWriteData(),
        auditDetails: latestUserData,
        // 详情视图只读；新增与编辑共用同一份表单。
        isReadOnlyState,
      });
    } catch (userEditorError) {
      if (isUserPageMountedRefData.current
        && userEditorGenerationCode === userEditorGenerationRefData.current) setUserActionErrorFn(userEditorError);
    } finally {
      if (isUserPageMountedRefData.current
        && userEditorGenerationCode === userEditorGenerationRefData.current) setUserPreparingEditorIdFn(null);
    }
  }, []);

  /** 关闭资料弹窗并递增代次；保存进行中不允许关闭，避免写入中的结果丢失。 */
  const closeUserEditorDialogFn = useCallback(() => {
    if (userMutationInFlightRefData.current) return;
    userEditorGenerationRefData.current++;
    setUserEditorDialogFn(null);
    setUserActionErrorFn(null);
  }, []);

  /**
   * 提交新增/编辑。写失败时保留弹窗和草稿供用户直接重试；
   * 写成功后刷新列表，并区分「写入成功」与「刷新失败」。
   *
   * @param userFieldsData - 完整可编辑资料
   * @param userPasswordText - 新增时提交的初始密码；编辑不传
   */
  const submitUserFormFn = useCallback(async (userFieldsData: UserWriteDef, userPasswordText?: string) => {
    if (!userEditorDialogData || userMutationInFlightRefData.current) return;
    userMutationInFlightRefData.current = true;
    setIsUserSavingFn(true);
    setUserActionErrorFn(null);
    try {
      if (userEditorDialogData.userId === null) {
        if (!userPasswordText) throw new Error('Missing initial password');
        await userApi.createUser({ ...userFieldsData, userPassword: userPasswordText });
      } else {
        await userApi.editUser(userEditorDialogData.userId, userFieldsData);
      }
    } catch (userSaveError) {
      if (isUserPageMountedRefData.current) {
        setUserActionErrorFn(userSaveError);
        setIsUserSavingFn(false);
      }
      userMutationInFlightRefData.current = false;
      return;
    }
    if (isUserPageMountedRefData.current) {
      setUserEditorDialogFn(null);
      setUserFilterResetVersionFn(userVersionCode => userVersionCode + 1);
      userFiltersRefData.current = [];
      const isUserRefreshedState = await fetchUserPageFn({
        ...createInitUserQuery(),
        filterList: withUserOrganizationFilterFn([], userOrganizationSelectionRefData.current),
      });
      if (isUserPageMountedRefData.current) {
        // userEditorDialogData 是本次调用闭包里的值，setState 不会改变它，可安全用于判定新增还是编辑。
        setUserActionFeedbackFn(isUserRefreshedState
          ? (userEditorDialogData.userId === null ? 'created' : 'updated')
          : 'savedRefreshFailed');
        setIsUserSavingFn(false);
      }
    }
    userMutationInFlightRefData.current = false;
  }, [userEditorDialogData, fetchUserPageFn]);

  /**
   * 打开删除确认框。
   * @param userRowData - 待删除用户行
   */
  const openUserDeletionFn = useCallback((userRowData: UserRowDef) => {
    setUserActionErrorFn(null);
    setUserDeleteDialogFn(userRowData);
  }, []);

  /** 关闭删除确认框；删除进行中不允许取消。 */
  const closeUserDeletionFn = useCallback(() => {
    if (userMutationInFlightRefData.current) return;
    setUserDeleteDialogFn(null);
    setUserActionErrorFn(null);
  }, []);

  /** 确认删除：成功后按最后一次查询原地刷新，末页删空时由 fetch 自动回退页码。 */
  const confirmUserDeletionFn = useCallback(async () => {
    if (!userDeleteDialogData || userMutationInFlightRefData.current) return;
    userMutationInFlightRefData.current = true;
    setIsUserDeletingFn(true);
    setUserActionErrorFn(null);
    try {
      await userApi.deleteUser(userDeleteDialogData.userId);
    } catch (userDeleteError) {
      if (isUserPageMountedRefData.current) {
        setUserActionErrorFn(userDeleteError);
        setIsUserDeletingFn(false);
      }
      userMutationInFlightRefData.current = false;
      return;
    }
    if (isUserPageMountedRefData.current) {
      setUserDeleteDialogFn(null);
      const isUserRefreshedState = await fetchUserPageFn(userQueryRefData.current);
      if (isUserPageMountedRefData.current) {
        setUserActionFeedbackFn(isUserRefreshedState ? 'deleted' : 'deletedRefreshFailed');
        setIsUserDeletingFn(false);
      }
    }
    userMutationInFlightRefData.current = false;
  }, [userDeleteDialogData, fetchUserPageFn]);

  /**
   * 打开启停确认框。
   * @param userRowData - 目标用户行
   */
  const openUserStatusDialogFn = useCallback((userRowData: UserRowDef) => {
    setUserActionErrorFn(null);
    setUserStatusDialogFn(userRowData);
  }, []);

  /** 关闭启停确认框；启停进行中不允许取消。 */
  const closeUserStatusDialogFn = useCallback(() => {
    if (userMutationInFlightRefData.current) return;
    setUserStatusDialogFn(null);
    setUserActionErrorFn(null);
  }, []);

  /**
   * 确认启停：只改账号状态，成功后原地刷新当前页。
   * 这里不复用完整编辑契约，避免覆盖其他资料字段。
   */
  const confirmUserStatusChangeFn = useCallback(async () => {
    if (!userStatusDialogData || userMutationInFlightRefData.current) return;
    // 目标状态取反：当前启用则停用，当前停用则启用。
    const userStatusNextCode = userStatusDialogData.userStatus === 1 ? 0 : 1;
    userMutationInFlightRefData.current = true;
    setIsUserChangingStatusFn(true);
    setUserActionErrorFn(null);
    try {
      await userApi.changeUserStatus(userStatusDialogData.userId, userStatusNextCode);
    } catch (userStatusError) {
      if (isUserPageMountedRefData.current) {
        setUserActionErrorFn(userStatusError);
        setIsUserChangingStatusFn(false);
      }
      userMutationInFlightRefData.current = false;
      return;
    }
    if (isUserPageMountedRefData.current) {
      setUserStatusDialogFn(null);
      const isUserRefreshedState = await fetchUserPageFn(userQueryRefData.current);
      if (isUserPageMountedRefData.current) {
        setUserActionFeedbackFn(isUserRefreshedState ? 'statusChanged' : 'savedRefreshFailed');
        setIsUserChangingStatusFn(false);
      }
    }
    userMutationInFlightRefData.current = false;
  }, [userStatusDialogData, fetchUserPageFn]);

  return {
    /** 当前页用户列表与分页统计 */
    userTableData,
    /** 筛选组件重置版本号 */
    userFilterResetVersionCode,
    /** 列表查询进行中 */
    isUserFetchingState,
    /** 查询失败原因，供页面展示重试入口 */
    userQueryErrorData,
    /** 保存/删除失败原因，由对应弹窗内部展示 */
    userActionErrorData,
    /** 写操作结果码：新增/编辑/删除成功，或写入成功但列表刷新失败 */
    userActionFeedbackCode,
    /** 资料弹窗上下文；null 表示未打开 */
    userEditorDialogData,
    /** 删除弹窗上下文（待删除用户行）；null 表示未打开 */
    userDeleteDialogData,
    /** 启停弹窗上下文（待启停用户行）；null 表示未打开 */
    userStatusDialogData,
    /** 正在拉取详情的用户主键；用于只冻结该行的操作 */
    userPreparingEditorIdState,
    /** 保存进行中 */
    isUserSavingState,
    /** 删除进行中 */
    isUserDeletingState,
    /** 启停进行中 */
    isUserChangingStatusState,
    /** 按提交的筛选条件查询第一页 */
    queryUserTableFn,
    /** 组织树选择通知：回到第 1 页重新查询 */
    changeUserOrganizationSelectionFn,
    /** 用最后一次实际发出的查询重试 */
    retryUserQueryFn,
    /** 跳转到指定页 */
    changeUserTablePageFn,
    /** 打开资料弹窗；传目标为编辑，isReadOnlyState 为只读详情 */
    openUserEditorDialogFn,
    /** 关闭资料弹窗；保存进行中不允许关闭 */
    closeUserEditorDialogFn,
    /** 提交用户表单（新增/编辑）；失败保留草稿，成功后刷新列表 */
    submitUserFormFn,
    /** 打开删除确认框 */
    openUserDeletionFn,
    /** 关闭删除确认框；删除进行中不允许取消 */
    closeUserDeletionFn,
    /** 确认删除并原地刷新，末页删空时自动回退页码 */
    confirmUserDeletionFn,
    /** 打开启停确认框 */
    openUserStatusDialogFn,
    /** 关闭启停确认框；启停进行中不允许取消 */
    closeUserStatusDialogFn,
    /** 确认启停并原地刷新当前页 */
    confirmUserStatusChangeFn,
  };
}
