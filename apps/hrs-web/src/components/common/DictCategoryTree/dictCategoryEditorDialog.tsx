import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { dictionaryApi } from '@/api/system/dictionary';
import { useUiLanguage } from '@/contexts/UiLanguageContext';
import { dictCategoryErrorMessageFn } from './dictCategoryMessages';
import { HrsButton } from '@components/basic/HrsButton';
import { HrsInput } from '@components/basic/HrsInput';
import { DictCategoryTreeSelect } from '../TreeSelect/DictCategoryTreeSelect';
import { HrsTextArea } from '@components/basic/HrsTextArea';
import { Modal } from '@components/basic/Modal';
import { HrsNumberField } from '@components/basic/NumberField';
import { ConfirmDialog } from '../ConfirmDialog';
import type { DictCategoryDef, DictCategoryEditorProps, DictCategoryFieldsDef } from './dictCategoryTree.types';

/** 排除当前分组及后代，避免将分组移动到自己的子树。 */
function filterDictParentCategories(categories: DictCategoryDef[], excludedId: number): DictCategoryDef[] {
  return categories.flatMap(category => category.id === excludedId ? [] : [{
    ...category,
    children: filterDictParentCategories(category.children, excludedId),
  }]);
}

const DICT_CATEGORY_PREFIX = 'dc_';

/** 分组新增和编辑表单，由分组树控制挂载和保存。 */
export function DictCategoryEditorDialog({
  dictEditorData,
  dictCategoriesData,
  isDictWritingState,
  dictErrorData,
  submitDictFormFn,
  closeDictEditorFn,
}: DictCategoryEditorProps) {
  const { t } = useUiLanguage();
  const dictFormId = useId();
  const [dictDraftData, setDictDraftFn] = useState(dictEditorData.fields);
  const [isDictDiscardingState, setDictDiscardingFn] = useState(false);
  const isDictCodeTouchedRefData = useRef(false);
  const { id: dictCategoryId } = dictEditorData;
  const isDictEditingState = dictCategoryId !== null;
  const isParentLocked = !isDictEditingState && dictEditorData.fields.parentId > 0;
  const dictRootLabel = t('component.dictCategoryTree.editor.root');
  const dictParentCategories = useMemo(
    () => dictCategoryId === null ? dictCategoriesData : filterDictParentCategories(dictCategoriesData, dictCategoryId),
    [dictCategoriesData, dictCategoryId],
  );
  const dictCategoryCode = String(dictDraftData.dictCategoryCode ?? '');
  const dictCodeSuffix = dictCategoryCode.startsWith(DICT_CATEGORY_PREFIX)
    ? dictCategoryCode.slice(DICT_CATEGORY_PREFIX.length)
    : dictCategoryCode;
  const dictNameLabel = t('component.dictCategoryTree.editor.field.name');
  const dictCodeLabel = t('component.dictCategoryTree.editor.field.code');

  function changeDictFieldFn<K extends keyof DictCategoryFieldsDef>(dictFieldCode: K, dictValueData: DictCategoryFieldsDef[K]) {
    setDictDraftFn(dictPreviousData => ({ ...dictPreviousData, [dictFieldCode]: dictValueData }));
  }

  async function generateDictCodeFn(dictName: string) {
    const dictNameMsg = dictName.trim();
    if (isDictEditingState || isDictCodeTouchedRefData.current || !dictNameMsg) return;
    try {
      const dictCode = (await dictionaryApi.draftCodeFn('category', dictNameMsg)).trim();
      if (isDictCodeTouchedRefData.current) return;
      setDictDraftFn(dictPreviousData => String(dictPreviousData.dictCategoryName).trim() === dictNameMsg
        ? {
            ...dictPreviousData,
            dictCategoryCode: dictCode.startsWith(DICT_CATEGORY_PREFIX) ? dictCode : `${DICT_CATEGORY_PREFIX}${dictCode}`,
          }
        : dictPreviousData);
    } catch {
      // 编码生成失败时保留草稿，仍可手工填写。
    }
  }

  function submitDictDraftFn(dictEventData: FormEvent<HTMLFormElement>) {
    dictEventData.preventDefault();
    const dictSubmitSuffix = dictCodeSuffix.trim();
    submitDictFormFn(dictSubmitSuffix
      ? { ...dictDraftData, dictCategoryCode: `${DICT_CATEGORY_PREFIX}${dictSubmitSuffix}` }
      : dictDraftData);
  }

  function closeDictDraftFn() {
    if (JSON.stringify(dictDraftData) !== JSON.stringify(dictEditorData.fields)) {
      setDictDiscardingFn(true);
    } else {
      closeDictEditorFn();
    }
  }

  return (
    <>
      <Modal
        isOpen={!isDictDiscardingState}
        isDismissable={!isDictWritingState}
        hideCloseButton={isDictWritingState}
        onClose={closeDictDraftFn}
      >
        <Modal.Header>
          <Modal.Heading>
            {t(isDictEditingState ? 'component.dictCategoryTree.editor.edit' : 'component.dictCategoryTree.editor.create')}
          </Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <form
            className="space-y-4"
            id={dictFormId}
            onSubmit={submitDictDraftFn}
          >
            {dictErrorData != null && (
              <p className="text-sm text-danger" role="alert">
                {dictCategoryErrorMessageFn(dictErrorData, t)}
              </p>
            )}
            <fieldset className="space-y-4" disabled={isDictWritingState}>
              <DictCategoryTreeSelect
                value={dictDraftData.parentId === null ? [] : [dictDraftData.parentId]}
                treeOption={dictParentCategories}
                rootOptionLabel={dictRootLabel}
                label={t('component.dictCategoryTree.editor.parent')}
                isDisabled={isDictWritingState || isParentLocked}
                onChange={isParentLocked ? undefined : categoryIds => changeDictFieldFn('parentId', categoryIds[0] ?? null)}
              />
              <label className="block space-y-1 text-sm">
                {dictNameLabel}
                <HrsInput
                  value={dictDraftData.dictCategoryName}
                  placeholder={dictNameLabel}
                  required
                  maxLength={100}
                  aria-label={dictNameLabel}
                  onChange={dictEventData => changeDictFieldFn('dictCategoryName', dictEventData.target.value)}
                  onBlur={dictEventData => { void generateDictCodeFn(dictEventData.target.value); }}
                />
              </label>
              <label className="block space-y-1 text-sm">
                {dictCodeLabel}
                <HrsInput
                  value={dictCodeSuffix}
                  prefixNode={<span className="text-xs text-muted-text">{DICT_CATEGORY_PREFIX}</span>}
                  placeholder={DICT_CATEGORY_PREFIX}
                  readOnly={isDictEditingState}
                  required
                  maxLength={96}
                  pattern="[a-z][a-z0-9_]{0,95}"
                  aria-label={dictCodeLabel}
                  onChange={dictEventData => {
                    isDictCodeTouchedRefData.current = true;
                    changeDictFieldFn('dictCategoryCode', `${DICT_CATEGORY_PREFIX}${dictEventData.target.value}`);
                  }}
                />
              </label>
              <HrsNumberField
                value={dictDraftData.sort}
                label={t('component.dictCategoryTree.editor.field.sort')}
                minValue={0}
                maxValue={2147483647}
                onChange={dictSortCode => changeDictFieldFn('sort', dictSortCode)}
              />
              <label className="block text-sm">
                {t('component.dictCategoryTree.editor.field.remark')}
                <HrsTextArea
                  value={String(dictDraftData.dictCategoryRemark ?? '')}
                  maxLength={500}
                  onChange={dictEventData => changeDictFieldFn('dictCategoryRemark', dictEventData.target.value || null)}
                />
              </label>
            </fieldset>
          </form>
        </Modal.Body>
        <Modal.Footer>
          <HrsButton variant="outline" isDisabled={isDictWritingState} onClick={closeDictDraftFn}>
            {t('component.dictCategoryTree.cancel')}
          </HrsButton>
          <HrsButton type="submit" form={dictFormId} isDisabled={isDictWritingState} isLoading={isDictWritingState}>
            {t('component.dictCategoryTree.editor.submit')}
          </HrsButton>
        </Modal.Footer>
      </Modal>
      <ConfirmDialog
        title={t('component.dictCategoryTree.editor.discard')}
        message={t('component.dictCategoryTree.editor.discardMessage')}
        confirmText={t('component.dictCategoryTree.editor.discardConfirm')}
        cancelText={t('component.dictCategoryTree.cancel')}
        isOpen={isDictDiscardingState}
        isDanger
        onConfirm={() => {
          setDictDiscardingFn(false);
          closeDictEditorFn();
        }}
        onCancel={() => setDictDiscardingFn(false)}
      />
    </>
  );
}
