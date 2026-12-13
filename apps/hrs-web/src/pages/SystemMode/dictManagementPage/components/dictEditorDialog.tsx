/**
 * @file dictEditorDialog.tsx
 * @description 分类与字典值表单，仅编辑可写字段；稳定编码只读，关闭脏草稿需确认。
 * @author Lensgcx (GaoCangxiong)
 */
import { dictionaryErrorMessageFn } from "@/utils/dictMsgMapper";
import { useRef, useState } from "react";
import { dictionaryApi } from "@/api/system/dictionary";
import {
  Modal,
  ConfirmDialog,
  DictCategoryTreeSelect,
  HrsButton,
  HrsInput,
  HrsSelect,
  HrsNumberField,
  Switch,
  HrsTextArea,
} from "@components";
import { useUiLanguage } from "@/contexts/UiLanguageContext";
import type {
  DictEditorDef,
  DictFormDef,
} from "@/types/systemDictionary";
import type { DictCategoryDef } from "@components/common/DictCategoryTree/dictCategoryTree.types";
import type { UiTextKey } from "@/i18n/uiText";
/** 编辑器入参，状态与提交由业务Hook管理。 */
interface DictEditorProps {
  /** 初始字段，不包含审计数据。 */ dictEditorData: DictEditorDef & { kind: "type" | "data" };
  /** 完整候选树。 */ dictCategoriesData: DictCategoryDef[];
  /** 写入期间禁止关闭。 */ isDictWritingState: boolean;
  /** 提交失败保留草稿。 */ dictErrorData: unknown;
  /** 完整字段提交。 */ submitDictFormFn: (dictFieldsData: DictFormDef) => void;
  /** 请求关闭编辑器。 */ closeDictEditorFn: () => void;
}
/** 表单字段到固定三语键的映射。 */
const DICT_LABEL_KEYS: Record<string, UiTextKey> = {
  categoryId: "dictManagement.category",
  dictTypeName: "dictManagement.column.name",
  dictLabel: "dictManagement.column.name",
  dictTypeCode: "dictManagement.column.code",
  dictValue: "dictManagement.column.value",
  sort: "dictManagement.column.sort",
  status: "dictManagement.column.status",
  isDefault: "dictManagement.column.default",
  dictTag: "dictManagement.tag",
  dictTypeRemark: "dictManagement.column.remark",
  dictRemark: "dictManagement.column.remark",
};
/** 稳定编码缺少业务前缀时补齐，已带前缀时保持原值。 */
function withCodePrefixFn(prefix: string, value: string): string {
  const dictTrimmedCode = value.trim();
  return dictTrimmedCode.startsWith(prefix) ? dictTrimmedCode : `${prefix}${dictTrimmedCode}`;
}
/** 渲染分类和字典值的可写字段，由管理页提交。 */
export function DictEditorDialog(dictPropsData: DictEditorProps) {
  const { t } = useUiLanguage();
  const [dictDraftData, setDictDraftFn] = useState(
    dictPropsData.dictEditorData.fields,
  );
  const [isDictDiscardingState, setDictDiscardingFn] = useState(false);
  const dictKindCode = dictPropsData.dictEditorData.kind;
  const isDictEditingState = dictPropsData.dictEditorData.id !== null;
  /** 用户手改过编码后不再被名称生成覆盖，避免误改自定义编码。 */
  const isDictCodeTouchedRefData = useRef(false);

  /**
   * 按名称生成编码：仅新增态且用户未手改编码时生效，失败静默保留用户当前值。
   * @param dictName - 名称字段输入值
   */
  async function generateDictCodeFn(dictName: string) {
    if (dictKindCode !== "type" || isDictEditingState || isDictCodeTouchedRefData.current) return;
    const dictNameMsg = dictName.trim();
    if (!dictNameMsg) return;
    try {
      const dictTranslationCode = await dictionaryApi.draftCodeFn("type", dictNameMsg);
      setDictDraftFn((dictOldData) => ({
        ...dictOldData,
        dictTypeCode: withCodePrefixFn("dt_", dictTranslationCode),
      }));
    } catch {
      // 翻译失败不阻塞表单：用户仍可手工填写编码。
    }
  }
  /** 提交前统一补齐稳定编码前缀，不依赖服务端兜底。 */
  function querySubmitFieldsFn(): DictFormDef {
    if (dictKindCode !== "type") return dictDraftData;
    const dictCodeValueData = dictDraftData.dictTypeCode;
    if (typeof dictCodeValueData !== "string" || !dictCodeValueData.trim()) return dictDraftData;
    return { ...dictDraftData, dictTypeCode: withCodePrefixFn("dt_", dictCodeValueData) };
  }
  /** 只在草稿改变时拦截关闭。 */
  function closeDictDraftFn() {
    if (
      JSON.stringify(dictDraftData) !==
      JSON.stringify(dictPropsData.dictEditorData.fields)
    )
      setDictDiscardingFn(true);
    else dictPropsData.closeDictEditorFn();
  }
  return (
    <>
      <Modal
        isOpen={!isDictDiscardingState}
        onClose={closeDictDraftFn}
        isDismissable={!dictPropsData.isDictWritingState}
        hideCloseButton={dictPropsData.isDictWritingState}
      >
        <Modal.Header>
          <Modal.Heading>
            {t(
              isDictEditingState ? "dictManagement.edit" : "dictManagement.add",
            )}
            {t(`dictManagement.${dictKindCode}`)}
          </Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <form
            id="dictionary-editor"
            className="space-y-4"
            onSubmit={(dictEventData) => {
              dictEventData.preventDefault();
              dictPropsData.submitDictFormFn(querySubmitFieldsFn());
            }}
          >
            {dictPropsData.dictErrorData != null && (
              <p role="alert" className="text-sm text-danger">
                {dictionaryErrorMessageFn(dictPropsData.dictErrorData, t)}
              </p>
            )}
            <fieldset
              disabled={dictPropsData.isDictWritingState}
              className="space-y-4"
            >
              {Object.entries(dictDraftData).map(
                ([dictFieldCode, dictFieldValueData]) => {
                  if (dictFieldCode === "dictTypeId") return null;
                  const dictLabelMsg = t(DICT_LABEL_KEYS[dictFieldCode]);
                  const changeDictFieldFn = (
                    dictValueData: string | number | boolean | null,
                  ) =>
                    setDictDraftFn((dictOldData) => ({
                      ...dictOldData,
                      [dictFieldCode]: dictValueData,
                      ...(dictFieldCode === "status" && dictValueData === false
                        ? { status: 0, isDefault: false }
                        : {}),
                    }));
                  if (dictFieldCode === "categoryId")
                    return (
                      <DictCategoryTreeSelect
                        key={dictFieldCode}
                        treeOption={dictPropsData.dictCategoriesData}
                        value={typeof dictFieldValueData === "number" ? [dictFieldValueData] : []}
                        label={dictLabelMsg}
                        isDisabled={dictPropsData.isDictWritingState}
                        onChange={categoryIds => changeDictFieldFn(categoryIds[0] ?? null)}
                      />
                    );
                  if (
                    dictFieldCode === "status" ||
                    dictFieldCode === "isDefault"
                  )
                    return (
                      <Switch
                        key={dictFieldCode}
                        label={dictLabelMsg}
                        checked={Boolean(dictFieldValueData)}
                        disabled={dictPropsData.isDictWritingState}
                        onChange={(isDictEnabledState) =>
                          setDictDraftFn((dictOldData) => ({
                            ...dictOldData,
                            [dictFieldCode]:
                              dictFieldCode === "status"
                                ? Number(isDictEnabledState)
                                : isDictEnabledState,
                            ...(dictFieldCode === "status" &&
                            !isDictEnabledState &&
                            dictKindCode === "data"
                              ? { isDefault: false }
                              : {}),
                          }))
                        }
                      />
                    );
                  if (dictFieldCode === "sort")
                    return (
                      <HrsNumberField
                        key={dictFieldCode}
                        label={dictLabelMsg}
                        value={Number(dictFieldValueData)}
                        minValue={0}
                        maxValue={2147483647}
                        onChange={(dictSortCode) =>
                          changeDictFieldFn(dictSortCode)
                        }
                      />
                    );
                  if (dictFieldCode === "dictTag")
                    return (
                      <HrsSelect
                        key={dictFieldCode}
                        label={dictLabelMsg}
                        value={String(dictFieldValueData)}
                        options={[
                          "default",
                          "primary",
                          "success",
                          "warning",
                          "danger",
                        ].map((dictTagCode) => ({
                          value: dictTagCode,
                          label: dictTagCode,
                        }))}
                        onChange={(dictTagCode) =>
                          changeDictFieldFn(String(dictTagCode ?? "default"))
                        }
                      />
                    );
                  // 编码：新增时按名称自动生成，控件展示固定业务前缀；编辑时严格只读。
                  if (dictFieldCode === "dictTypeCode") {
                    const dictPrefixCode = "dt_";
                    return (
                      <label
                        key={dictFieldCode}
                        className="block space-y-1 text-sm"
                      >
                        {dictLabelMsg}
                        <HrsInput
                          aria-label={dictLabelMsg}
                          value={String(dictFieldValueData ?? "").startsWith(
                            dictPrefixCode,
                          )
                            ? String(dictFieldValueData).slice(
                                dictPrefixCode.length,
                              )
                            : String(dictFieldValueData ?? "")}
                          prefixNode={
                            <span className="text-xs text-muted-text">
                              {dictPrefixCode}
                            </span>
                          }
                          placeholder={dictPrefixCode}
                          required
                          maxLength={96}
                          readOnly={isDictEditingState}
                          pattern="[a-z][a-z0-9_]{0,95}"
                          onChange={(dictEventData) => {
                            isDictCodeTouchedRefData.current = true;
                            changeDictFieldFn(
                              `${dictPrefixCode}${dictEventData.target.value}`,
                            );
                          }}
                          onBlur={() => {
                            // 用户手填的值也统一补齐前缀，避免漏写导致提交失败。
                            if (
                              !String(dictDraftData[dictFieldCode] ?? "").startsWith(
                                dictPrefixCode,
                              )
                            )
                              changeDictFieldFn(
                                `${dictPrefixCode}${dictDraftData[dictFieldCode] ?? ""}`,
                              );
                          }}
                        />
                      </label>
                    );
                  }
                  if (dictFieldCode.endsWith("Remark"))
                    return (
                      <label key={dictFieldCode} className="block text-sm">
                        {dictLabelMsg}
                        <HrsTextArea
                          value={String(dictFieldValueData ?? "")}
                          maxLength={500}
                          onChange={(dictEventData) =>
                            changeDictFieldFn(
                              dictEventData.target.value || null,
                            )
                          }
                        />
                      </label>
                    );
                  return (
                    <label
                      key={dictFieldCode}
                      className="block space-y-1 text-sm"
                    >
                      {dictLabelMsg}
                      <HrsInput
                        aria-label={dictLabelMsg}
                        placeholder={dictLabelMsg}
                        value={String(dictFieldValueData ?? "")}
                        required
                        maxLength={100}
                        readOnly={
                          isDictEditingState &&
                          (dictFieldCode.endsWith("Code") ||
                            dictFieldCode === "dictValue")
                        }
                        pattern={
                          dictFieldCode.endsWith("Code")
                            ? "[a-z][a-z0-9_]{0,99}"
                            : undefined
                        }
                        onChange={(dictEventData) =>
                          changeDictFieldFn(dictEventData.target.value)
                        }
                        onBlur={(dictEventData) => {
                          if (dictFieldCode === "dictTypeName")
                            void generateDictCodeFn(dictEventData.target.value);
                        }}
                      />
                    </label>
                  );
                },
              )}
            </fieldset>
          </form>
        </Modal.Body>
        <Modal.Footer>
          <HrsButton
            variant="outline"
            isDisabled={dictPropsData.isDictWritingState}
            onClick={closeDictDraftFn}
          >
            {t("dictManagement.cancel")}
          </HrsButton>
          <HrsButton
            type="submit"
            form="dictionary-editor"
            isDisabled={dictPropsData.isDictWritingState}
            isLoading={dictPropsData.isDictWritingState}
          >
            {t("dictManagement.submit")}
          </HrsButton>
        </Modal.Footer>
      </Modal>
      <ConfirmDialog
        isOpen={isDictDiscardingState}
        title={t("dictManagement.discard")}
        message={t("dictManagement.discardMessage")}
        confirmText={t("dictManagement.discardConfirm")}
        cancelText={t("dictManagement.cancel")}
        isDanger
        onConfirm={() => {
          setDictDiscardingFn(false);
          dictPropsData.closeDictEditorFn();
        }}
        onCancel={() => setDictDiscardingFn(false)}
      />
    </>
  );
}
