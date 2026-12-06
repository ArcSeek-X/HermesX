/**
 * @file dictEditorDialog.tsx
 * @description 三类字典表单，仅编辑可写字段；稳定编码只读，关闭脏草稿需确认。
 * @author Lensgcx (GaoCangxiong)
 */
import { dictionaryErrorMessageFn } from "../config/dictMsgMapper";
import { useState } from "react";
import {
  Modal,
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
import type { DictCategoryDef } from "@/pages/SystemMode/dictManagementPage/components/DictCategoryTree/dictCategoryTree.types";
import type { UiTextKey } from "@/i18n/uiText";
/** 编辑器入参，状态与提交由业务Hook管理。 */
interface DictEditorProps {
  /** 初始字段，不包含审计数据。 */ dictEditorData: DictEditorDef;
  /** 完整候选树。 */ dictCategoriesData: DictCategoryDef[];
  /** 写入期间禁止关闭。 */ isDictWritingState: boolean;
  /** 提交失败保留草稿。 */ dictErrorData: unknown;
  /** 完整字段提交。 */ submitDictFormFn: (dictFieldsData: DictFormDef) => void;
  /** 请求关闭编辑器。 */ closeDictEditorFn: () => void;
}
/** 表单字段到固定三语键的映射。 */
const DICT_LABEL_KEYS: Record<string, UiTextKey> = {
  parentId: "dictManagement.parent",
  categoryId: "dictManagement.category",
  dictCategoryName: "dictManagement.name",
  dictTypeName: "dictManagement.name",
  dictLabel: "dictManagement.name",
  dictCategoryCode: "dictManagement.code",
  dictTypeCode: "dictManagement.code",
  dictValue: "dictManagement.value",
  sort: "dictManagement.sort",
  status: "dictManagement.status",
  isDefault: "dictManagement.default",
  dictTag: "dictManagement.tag",
  dictCategoryRemark: "dictManagement.remark",
  dictTypeRemark: "dictManagement.remark",
  dictRemark: "dictManagement.remark",
};
/** 平铺候选时排除当前分组及其后代。 */
function queryDictParentsFn(
  dictCategoriesData: DictCategoryDef[],
  dictExcludeCode: number | null,
  dictDepthCode = 0,
): { value: string; label: string }[] {
  return dictCategoriesData.flatMap((dictCategoryData) =>
    dictCategoryData.id === dictExcludeCode
      ? []
      : [
          {
            value: String(dictCategoryData.id),
            label: `${"　".repeat(dictDepthCode)}${dictCategoryData.dictCategoryName}`,
          },
          ...queryDictParentsFn(
            dictCategoryData.children,
            dictExcludeCode,
            dictDepthCode + 1,
          ),
        ],
  );
}
/** 渲染原生语义表单及项目控件，不从对话框发起请求。 */
export function DictEditorDialog(dictPropsData: DictEditorProps) {
  const { t } = useUiLanguage();
  const [dictDraftData, setDictDraftFn] = useState(
    dictPropsData.dictEditorData.fields,
  );
  const [isDictDiscardingState, setDictDiscardingFn] = useState(false);
  const dictKindCode = dictPropsData.dictEditorData.kind;
  const isDictEditingState = dictPropsData.dictEditorData.id !== null;
  const dictOptionsData = queryDictParentsFn(
    dictPropsData.dictCategoriesData,
    dictKindCode === "category" ? dictPropsData.dictEditorData.id : null,
  );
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
        isOpen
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
              dictPropsData.submitDictFormFn(dictDraftData);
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
                  if (
                    dictFieldCode === "parentId" ||
                    dictFieldCode === "categoryId"
                  )
                    return (
                      <HrsSelect
                        key={dictFieldCode}
                        label={dictLabelMsg}
                        value={String(dictFieldValueData)}
                        options={[
                          ...(dictFieldCode === "parentId"
                            ? [{ value: "0", label: t("dictManagement.root") }]
                            : []),
                          ...dictOptionsData,
                        ]}
                        onChange={(dictValueCode) =>
                          changeDictFieldFn(
                            dictValueCode ? Number(dictValueCode) : 0,
                          )
                        }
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
            isLoading={dictPropsData.isDictWritingState}
          >
            {t("dictManagement.submit")}
          </HrsButton>
        </Modal.Footer>
      </Modal>
      {isDictDiscardingState && (
        <Modal isOpen onClose={() => setDictDiscardingFn(false)}>
          <Modal.Header>
            <Modal.Heading>{t("dictManagement.discard")}</Modal.Heading>
          </Modal.Header>
          <Modal.Footer>
            <HrsButton
              variant="outline"
              onClick={() => setDictDiscardingFn(false)}
            >
              {t("dictManagement.cancel")}
            </HrsButton>
            <HrsButton onClick={dictPropsData.closeDictEditorFn}>
              {t("dictManagement.confirm")}
            </HrsButton>
          </Modal.Footer>
        </Modal>
      )}
    </>
  );
}
