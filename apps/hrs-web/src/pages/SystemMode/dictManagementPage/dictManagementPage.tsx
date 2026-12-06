/**
 * @file dictManagementPage.tsx
 * @description 字典管理页面：顶部页头，下方左侧分组树、右侧筛选与分类表；字典值使用抽屉管理。
 * @author Lensgcx (GaoCangxiong)
 */
import { dictionaryErrorMessageFn } from "./config/dictMsgMapper";
import { useCallback, useMemo } from "react";
import { Dot, ListOrdered, Pencil, Trash2 } from "lucide-react";
import { AppPage } from "@components/layout/AppPage";
import { PageHeader } from "@components/layout/PageLayout/PageHeader";
import {
  HrsButton,
  AnimCard,
  HrsDrawer,
  Modal,
  Chip,
  showToast,
} from "@components";
import { Tooltip } from "@components/basic/Tooltip";
import { Table, type TableColumnDef } from "@components/basic/Table";
import { useUiLanguage } from "@/contexts/UiLanguageContext";
import { useDictManagement } from "@/hooks/useDictManagement";
import type {
  DictRowDef,
  DictTypeDef,
  DictDataDef,
} from "@/types/systemDictionary";
import { SearchConditions, type SearchConditionDef } from "@components/common/SearchConditions";
import { DictEditorDialog } from "./components/dictEditorDialog";
import { DictCategoryTree } from "./components/DictCategoryTree";

/** 页面只组合基础组件；网络及业务状态在Hook中维护。 */
export default function DictManagementPage() {
  const { t } = useUiLanguage();
  /** 页面声明字段及控件，组件自动推导操作符并输出filterList。 */
  const dictSearchConditionsData = useMemo<SearchConditionDef[]>(() => [
    { fieldName: 'dictTypeName', fieldLabel: t('dictManagement.name'), placeholder: t('dictManagement.name'), formType: 'text', maxLength: 100 },
    { fieldName: 'dictTypeCode', fieldLabel: t('dictManagement.code'), placeholder: t('dictManagement.code'), formType: 'text', maxLength: 100 },
    { fieldName: 'status', fieldLabel: t('dictManagement.status'), placeholder: t('dictManagement.any'), formType: 'select', option: [
      { value: '', label: t('dictManagement.any') },
      { value: 1, label: t('dictManagement.enabled') },
      { value: 0, label: t('dictManagement.disabled') },
    ] },
  ], [t]);
  const notifyDictErrorFn = useCallback(
    (dictErrorData: unknown) => {
      showToast.danger({
        title: t("dictManagement.error"),
        description: dictionaryErrorMessageFn(dictErrorData, t),
      });
    },
    [t],
  );
  const notifyDictSuccessFn = useCallback(
    (isDictRefreshFailedState: boolean) => {
      showToast.success({
        title: t(
          isDictRefreshFailedState
            ? "dictManagement.refreshFailed"
            : "dictManagement.updated",
        ),
        description: "",
      });
    },
    [t],
  );
  const dictManagementHook = useDictManagement(
    notifyDictErrorFn,
    notifyDictSuccessFn,
  );
  /** 名称和操作栏共用入口，打开所属分类的字典值。 */
  function openDictDataDrawerFn(dictTypeData: DictTypeDef) {
    dictManagementHook.setDictCurrentTypeFn(dictTypeData);
  }

  /** 分类和值复用表格列工厂，列宽优先保证名称、编码可读。 */
  function queryDictColumnsFn(
    dictKindCode: "type" | "data",
  ): TableColumnDef<DictRowDef>[] {
    const dictColumnsData: TableColumnDef<DictRowDef>[] = [
      {
        key: dictKindCode === "type" ? "dictTypeName" : "dictLabel",
        title: t("dictManagement.name"),
        minWidth: dictKindCode === "type" ? 220 : 160,
        defaultWidth: dictKindCode === "type" ? "22%" : "25%",
        fixed: "left",
        render: (dictRowData) =>
          dictKindCode === "type" ? (
            <HrsButton
              className="max-w-full min-w-0 hover:text-primary"
              variant="ghost"
              isDisabled={dictManagementHook.isDictWritingState}
              onClick={() => openDictDataDrawerFn(dictRowData as DictTypeDef)}
            >
              <span className="truncate">
                {(dictRowData as DictTypeDef).dictTypeName}
              </span>
            </HrsButton>
          ) : (
            <Chip
              color={
                (
                  {
                    default: "default",
                    primary: "accent",
                    success: "success",
                    warning: "warning",
                    danger: "danger",
                  } as const
                )[(dictRowData as DictDataDef).dictTag]
              }
            >
              {(dictRowData as DictDataDef).dictLabel}
            </Chip>
          ),
      },
      {
        key: dictKindCode === "type" ? "dictTypeCode" : "dictValue",
        title: t(
          dictKindCode === "type"
            ? "dictManagement.code"
            : "dictManagement.value",
        ),
        minWidth: dictKindCode === "type" ? 220 : 170,
        defaultWidth: dictKindCode === "type" ? "22%" : "27%",
        render: (dictRowData) => {
          const dictCodeMsg = dictKindCode === "type"
            ? (dictRowData as DictTypeDef).dictTypeCode
            : (dictRowData as DictDataDef).dictValue;
          return (
            <span className="block min-w-0 w-full truncate">{dictCodeMsg}</span>
          );
        },
      },
      ...(dictKindCode === "data"
        ? [
            {
              key: "sort",
              title: t("dictManagement.sort"),
              minWidth: 70,
              defaultWidth: 70,
            },
            {
              key: "isDefault",
              title: t("dictManagement.default"),
              minWidth: 80,
              defaultWidth: 80,
              render: (dictRowData: DictRowDef) =>
                t(
                  (dictRowData as DictDataDef).isDefault
                    ? "dictManagement.yes"
                    : "dictManagement.no",
                ),
            },
          ]
        : []),
      {
        key: "status",
        title: t("dictManagement.status"),
        minWidth: 100,
        defaultWidth: dictKindCode === "type" ? "7%" : "12%",
        render: (dictRowData) => (
          <Chip size = 'sm' color={(dictRowData as DictTypeDef).status === 1 ? "success" : "danger"}>
            <Dot size={14} strokeWidth={6}
                className={
                  (dictRowData as DictTypeDef).status === 1
                    ? "text-success"
                    : "text-danger"
                }
            />
            {t((dictRowData as DictTypeDef).status === 1? "dictManagement.enabled": "dictManagement.disabled",)}
          </Chip>
        ),
      },
      ...(dictKindCode === "type"
        ? [
            {
              key: "dictTypeRemark",
              title: t("dictManagement.remark"),
              minWidth: 280,
              defaultWidth: "24%",
              render: (dictRowData: DictRowDef) => (
                <Tooltip
                  className="w-full min-w-0"
                  content={(dictRowData as DictTypeDef).dictTypeRemark ?? "—"}
                >
                  <span className="block min-w-0 w-full truncate">
                    {(dictRowData as DictTypeDef).dictTypeRemark || "—"}
                  </span>
                </Tooltip>
              ),
            },
            {
              key: "createTime",
              title: t("dictManagement.createdAt"),
              minWidth: 168,
              defaultWidth: "15%",
              cellClassName: "whitespace-nowrap",
            },
          ]
        : []),
      {
        key: "actions",
        title: t("dictManagement.actions"),
        fixed: "right",
        minWidth: dictKindCode === "type" ? 112 : 80,
        defaultWidth: dictKindCode === "type" ? "10%" : "12%",
        render: (dictRowData) => (
          <div className="flex items-center justify-center gap-1">
            {dictKindCode === "type" && (
              <HrsButton
                className="text-foreground-soft"
                size="xxs"
                variant="ghost"
                aria-label={t("dictManagement.viewData")}
                isDisabled={dictManagementHook.isDictWritingState}
                onClick={() => openDictDataDrawerFn(dictRowData as DictTypeDef)}
              >
                <ListOrdered size={14} aria-hidden="true" />
              </HrsButton>
            )}
            <HrsButton
              className="text-foreground-soft"
              size="xxs"
              variant="ghost"
              aria-label={t("dictManagement.edit")}
              isDisabled={dictManagementHook.isDictWritingState}
              onClick={() =>
                void dictManagementHook.openDictEditorFn(
                  dictKindCode,
                  dictRowData,
                )
              }
            >
              <Pencil size={14} aria-hidden="true" />
            </HrsButton>
            <HrsButton
              className="text-foreground-soft"
              size="xxs"
              variant="ghost"
              aria-label={t("dictManagement.delete")}
              isDisabled={dictManagementHook.isDictWritingState}
              onClick={() =>
                dictManagementHook.openDictDeletionFn({
                  kind: dictKindCode,
                  id: dictRowData.id,
                })
              }
            >
              <Trash2 size={14} aria-hidden="true" />
            </HrsButton>
          </div>
        ),
      },
    ];
    return dictColumnsData.map((dictColumnData) => ({
      ...dictColumnData,
      align: "center",
    }));
  }
  /** 页面根容器：占满可用高度，纵向排列页头与主体。 */
  return (
    <AppPage fill className="flex flex-col gap-4">
      {/** 页头：标题、说明与“新增分类”入口。 */}
      <PageHeader
        title={t("dictManagement.title")}
        description={t("dictManagement.description")}
        rightSlot={
          <div className="flex gap-2">
            <HrsButton
              isDisabled={
                dictManagementHook.isDictWritingState ||
                dictManagementHook.dictCategoriesData.length === 0
              }
              onClick={() => void dictManagementHook.openDictEditorFn("type")}
            >
              {t("dictManagement.add")}
              {t("dictManagement.type")}
            </HrsButton>
          </div>
        }
      />
      {/** 主体两栏：左侧分组树，右侧分类筛选与表格。 */}
      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(480px,1fr)] gap-4 overflow-x-auto">
        {/** 左侧卡片：承载独立的字典分组树。 */}
        <AnimCard className="min-h-0 min-w-0 flex-col p-3" aria-label={t("dictManagement.category")}  borderStyle="lightBorder">
          {/** 分组树：自行请求分组数据，负责分组增删改与选择通知。 */}
          <DictCategoryTree
            isDictDisabledState={dictManagementHook.isDictWritingState || dictManagementHook.isDictPreparingState || !!dictManagementHook.dictEditorData || !!dictManagementHook.dictDeletionData}
            onDictCategoryChangeFn={dictManagementHook.changeDictCategoryFn}
            onDictTreeChangeFn={dictManagementHook.updateDictTreeFn}
          />
        </AnimCard>
        {/** 右侧栏：上为筛选卡片，下为分类表格卡片。 */}
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          {/** 筛选卡片：统一包裹分类筛选表单。 */}
          <AnimCard className="min-w-0 shrink-0 !min-h-0 px-3 py-2" borderStyle="lightBorder" backStyle="gradientBackground">
            {/** 筛选表单：输入名称/编码/状态，提交为分类列表查询条件。 */}
            <SearchConditions
              conditionsData={dictSearchConditionsData}
              isDisabledState={dictManagementHook.isDictWritingState}
              onQueryFn={dictManagementHook.setDictTypeFiltersFn}
            />
          </AnimCard>
          {/** 分类表格卡片：当前分组下的分类列表。 */}
          <AnimCard
            aria-label={t("dictManagement.type")}
            aria-busy={dictManagementHook.dictFetchingData.type}
            className="min-h-0 min-w-0 flex-1 flex-col"
          >
            {/** 分类表格：点击名称打开右侧字典值抽屉，行内提供编辑与删除。 */}
            <Table
              renderEmptyState={
                dictManagementHook.dictQueryErrorData.type ? () => null : undefined
              }
              rows={dictManagementHook.dictTypePageData.list}
              columns={queryDictColumnsFn("type")}
              rowKey="id"
              fillHeight
              isLoading={dictManagementHook.dictFetchingData.type}
              pagination={{
                ...dictManagementHook.dictTypePageData,
                onPageChange: (dictPageCode) =>
                  !dictManagementHook.isDictWritingState &&
                  void dictManagementHook.queryDictPageFn("type", dictPageCode),
              }}
            />
          </AnimCard>
        </div>
      </div>
      {/** 字典值抽屉：选中分类后展示该分类下的字典值列表。 */}
      <HrsDrawer
        isOpen={dictManagementHook.dictCurrentTypeData !== null}
        title={dictManagementHook.dictCurrentTypeData?.dictTypeName}
        size="xxl"
        onClose={() => {
          if (
            !dictManagementHook.dictEditorData &&
            !dictManagementHook.isDictWritingState
          )
            dictManagementHook.setDictCurrentTypeFn(null);
        }}
      >
        <HrsDrawer.Body>
          <div className="flex min-h-0 flex-col gap-4">
            {/** 抽屉工具栏：新增当前分类下的字典值。 */}
            <div className="flex justify-end">
              <HrsButton
                isDisabled={dictManagementHook.isDictWritingState}
                onClick={() => void dictManagementHook.openDictEditorFn("data")}
              >
                {t("dictManagement.add")}
                {t("dictManagement.data")}
              </HrsButton>
            </div>
            {/** 字典值表格：展示当前分类的字典值，支持编辑与删除。 */}
            <Table
              renderEmptyState={
                dictManagementHook.dictQueryErrorData.data
                  ? () => null
                  : undefined
              }
              rows={dictManagementHook.dictDataPageData.list}
              columns={queryDictColumnsFn("data")}
              rowKey="id"
              isLoading={dictManagementHook.dictFetchingData.data}
              pagination={{
                ...dictManagementHook.dictDataPageData,
                onPageChange: (dictPageCode) =>
                  !dictManagementHook.isDictWritingState &&
                  void dictManagementHook.queryDictPageFn("data", dictPageCode),
              }}
            />
          </div>
        </HrsDrawer.Body>
      </HrsDrawer>
      {/** 新增/编辑弹窗：分类与字典值共用同一表单，按 kind 区分字段。 */}
      {dictManagementHook.dictEditorData && (
        <DictEditorDialog
          key={`${dictManagementHook.dictEditorData.kind}-${dictManagementHook.dictEditorData.id}`}
          dictEditorData={dictManagementHook.dictEditorData}
          dictCategoriesData={dictManagementHook.dictCategoriesData}
          isDictWritingState={dictManagementHook.isDictWritingState}
          dictErrorData={dictManagementHook.dictActionErrorData}
          submitDictFormFn={(dictFieldsData) =>
            void dictManagementHook.submitDictActionFn(dictFieldsData)
          }
          closeDictEditorFn={dictManagementHook.closeDictEditorFn}
        />
      )}
      {/** 删除确认弹窗：写入期间不可关闭，避免结果与弹窗状态不一致。 */}
      {dictManagementHook.dictDeletionData && (
        <Modal
          isOpen
          onClose={() => {
            if (!dictManagementHook.isDictWritingState)
              dictManagementHook.openDictDeletionFn(null);
          }}
          isDismissable={!dictManagementHook.isDictWritingState}
        >
          <Modal.Header>
            <Modal.Heading>{t("dictManagement.delete")}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {t("dictManagement.removeConfirm")}
            {dictManagementHook.dictActionErrorData != null && (
              <p role="alert" className="text-danger">
                {dictionaryErrorMessageFn(
                  dictManagementHook.dictActionErrorData,
                  t,
                )}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer>
            <HrsButton
              isDisabled={dictManagementHook.isDictWritingState}
              onClick={() => dictManagementHook.openDictDeletionFn(null)}
            >
              {t("dictManagement.cancel")}
            </HrsButton>
            <HrsButton
              variant="danger"
              isLoading={dictManagementHook.isDictWritingState}
              onClick={() => void dictManagementHook.submitDictActionFn()}
            >
              {t("dictManagement.delete")}
            </HrsButton>
          </Modal.Footer>
        </Modal>
      )}
    </AppPage>
  );
}
