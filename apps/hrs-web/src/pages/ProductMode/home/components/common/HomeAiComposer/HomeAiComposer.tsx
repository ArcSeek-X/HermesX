/**
 * @file HomeAiComposer.tsx
 * @description 首页 AI 提示词输入栏：管理本地参数、参考附件与提交校验，并把非空提示词提交给首页编排。
 * @author Lensgcx (GaoCangxiong)
 */
import {
  forwardRef, useImperativeHandle, useRef, useState, type FormEvent, type Ref,
} from 'react';
import { AudioLines, ChevronDown, Image, Sparkles, X } from 'lucide-react';
import { HrsButton, InlineAlert } from '@components';
import { cn } from '@utils/cn';
import { homePromptOptionsData } from '../../../homeWorkspaceData';

/** 输入栏提交给首页的提示词数据。 */
export interface HomePromptSubmission {
  /** 去除首尾空白后的提示词 */
  promptMsg: string;
  /** 当前生成模式标识 */
  modeCode: number;
  /** 当前选中的时长选项 */
  durationMsg: string;
  /** 参考图片 Data URL；未上传图片时为空串 */
  referenceImageSrc: string;
}

/** 输入栏向首页暴露的命令式操作。 */
export interface HomeAiComposerHandle {
  /** 打开附件选择器；modeCode 为 3 时选择音频，其余选择图片 */
  openHomeAttachmentFn: (modeCode: number) => void;
}

interface HomeAttachmentData {
  /** 选择附件时的模式 */
  modeCode: number;
  /** 文件名或展示标签 */
  labelMsg: string;
  /** 图片预览 Data URL，音频为空 */
  imageSrc?: string;
}

export interface HomeAiComposerProps {
  /** 受控提示词文本，必填 */
  promptMsg: string;
  /** 当前生成模式标识，0 文本 / 1 图生视频 / 2 AI 头像 / 3 配音口型，必填 */
  homeModeCode: number;
  /** 回填后用于聚焦的 textarea ref，可选 */
  promptRef?: Ref<HTMLTextAreaElement>;
  /** 是否正在渲染，默认 false */
  isRenderingState?: boolean;
  /** 输入内容变化回调，必填 */
  changePromptFn: (promptMsg: string) => void;
  /** 提交非空输入与当前选项回调，必填 */
  submitHomePromptFn: (submissionData: HomePromptSubmission) => void;
}

/** AI 提示词输入栏。 */
export const HomeAiComposer = forwardRef<HomeAiComposerHandle, HomeAiComposerProps>(
  function HomeAiComposer({
    promptMsg,
    homeModeCode,
    promptRef,
    isRenderingState = false,
    changePromptFn,
    submitHomePromptFn,
  }, ref) {
    const [homeOptionsData, setHomeOptionsFn] = useState(
      () => homePromptOptionsData.map(optionData => optionData.defaultValueMsg),
    );
    const [homeAttachmentData, setHomeAttachmentFn] = useState<HomeAttachmentData>();
    const [homeAttachmentErrorMsg, setHomeAttachmentErrorFn] = useState('');
    const attachmentInputRef = useRef<HTMLInputElement>(null);
    const attachedModeRef = useRef(0);
    const attachmentData = homeAttachmentData?.modeCode === homeModeCode ? homeAttachmentData : undefined;

    /** 文件仅用于浏览器内预览；以选择文件时的模式为准。 */
    function openHomeAttachmentFn(modeCode: number) {
      const attachmentInputData = attachmentInputRef.current;
      if (!attachmentInputData) return;
      attachedModeRef.current = modeCode;
      attachmentInputData.accept = modeCode === 3 ? 'audio/*' : 'image/png,image/jpeg,image/webp,image/gif,image/avif';
      attachmentInputData.click();
    }

    useImperativeHandle(ref, () => ({ openHomeAttachmentFn }));

    /** 将参考图读入本地预览，音频只记录文件名。 */
    function updateHomeAttachmentFn(fileData: File) {
      const modeCode = attachedModeRef.current;
      if (!fileData.type.startsWith(modeCode === 3 ? 'audio/' : 'image/') || fileData.size > 16 * 1024 * 1024) {
        setHomeAttachmentErrorFn('Choose a compatible file under 16 MB.');
        return;
      }
      setHomeAttachmentErrorFn('');
      if (modeCode === 3) {
        setHomeAttachmentFn({ modeCode, labelMsg: fileData.name });
        return;
      }
      const readerData = new FileReader();
      readerData.onload = () => {
        if (typeof readerData.result === 'string') {
          setHomeAttachmentFn({ modeCode, labelMsg: fileData.name, imageSrc: readerData.result });
        }
      };
      readerData.onerror = () => setHomeAttachmentErrorFn('Could not read the reference image.');
      readerData.readAsDataURL(fileData);
    }

    /** 校验非空输入后提交给首页。 */
    function submitComposerFn(eventData: FormEvent<HTMLFormElement>) {
      eventData.preventDefault();
      if (!promptMsg.trim() || isRenderingState) return;
      submitHomePromptFn({
        promptMsg: promptMsg.trim(),
        modeCode: homeModeCode,
        durationMsg: homeOptionsData[1],
        referenceImageSrc: attachmentData?.imageSrc ?? '',
      });
    }

    /** 切换单个参数选项。 */
    function changeOptionFn(optionIndex: number, optionValueMsg: string) {
      setHomeOptionsFn(previousData => previousData.map(
        (valueMsg, index) => index === optionIndex ? optionValueMsg : valueMsg,
      ));
    }

    return (
      <form
        className="flex flex-col gap-2.5 rounded-[23px] border border-[var(--studio-line)] bg-[var(--studio-input)] p-[clamp(14px,1.7cqw,25px)] shadow-[var(--studio-shadow)] focus-within:border-[var(--studio-accent)]"
        onSubmit={submitComposerFn}
      >
        <textarea
          ref={promptRef}
          className="min-h-[clamp(72px,9cqw,135px)] w-full resize-y bg-transparent text-[clamp(15px,1.65cqw,20px)] text-[var(--studio-ink)] outline-none placeholder:text-[var(--studio-muted)] group-data-[expanded=true]/workspace:min-h-[72px] group-data-[expanded=true]/workspace:text-[15px]"
          value={promptMsg}
          placeholder="Describe a scene, a mood, a camera move…"
          aria-label="Prompt"
          onChange={eventData => changePromptFn(eventData.target.value)}
          onKeyDown={eventData => {
            if (eventData.key === 'Enter' && !eventData.shiftKey && !eventData.nativeEvent.isComposing) {
              eventData.preventDefault();
              eventData.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <HrsButton
            type="button"
            variant="ghost"
            size="sm"
            className="relative h-[34px] min-h-[34px] w-[34px] rounded-[10px] border border-solid border-[var(--studio-line)] bg-[var(--studio-soft)] p-0 text-[var(--studio-ink)] shadow-[var(--studio-shadow)] hover:bg-[var(--studio-hover)]"
            aria-label={attachmentData ? 'Remove attachment' : 'Add reference'}
            onClick={() => attachmentData ? setHomeAttachmentFn(undefined) : openHomeAttachmentFn(homeModeCode)}
          >
            {attachmentData?.imageSrc ? (
              <img src={attachmentData.imageSrc} alt="" className="size-[26px] rounded-md object-cover" />
            ) : homeModeCode === 3 ? <AudioLines size={16} aria-hidden /> : <Image size={16} aria-hidden />}
            {attachmentData && (
              <X
                size={12}
                aria-hidden
                className="absolute -right-[5px] -top-[5px] rounded-full bg-[var(--studio-background)]"
              />
            )}
          </HrsButton>
          <input
            ref={attachmentInputRef}
            type="file"
            hidden
            onChange={eventData => {
              const fileData = eventData.currentTarget.files?.[0];
              if (fileData) updateHomeAttachmentFn(fileData);
              eventData.currentTarget.value = '';
            }}
          />
          {homePromptOptionsData.map((optionData, optionIndex) => {
            const isModelOptionState = optionIndex === 2;
            return (
              <label
                key={optionData.labelMsg}
                className="relative inline-flex min-h-[34px] items-center justify-center rounded-[10px] border border-[var(--studio-line)] bg-[var(--studio-soft)] text-xs font-semibold text-[var(--studio-ink)] shadow-[var(--studio-shadow)] transition-colors hover:bg-[var(--studio-hover)]"
              >
                {isModelOptionState && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-[10px] size-1.5 rounded-full bg-[#ff723d]"
                  />
                )}
                <select
                  className={cn(
                    'min-h-[34px] cursor-pointer appearance-none bg-transparent pr-6 text-inherit [&>option]:bg-[var(--studio-background)] [&>option]:text-[var(--studio-ink)]',
                    isModelOptionState ? 'pl-[22px]' : 'pl-[10px]',
                  )}
                  aria-label={optionData.labelMsg}
                  value={homeOptionsData[optionIndex]}
                  onChange={eventData => changeOptionFn(optionIndex, eventData.currentTarget.value)}
                >
                  {optionData.valuesData.map(optionMsg => <option key={optionMsg}>{optionMsg}</option>)}
                </select>
                <ChevronDown
                  size={12}
                  aria-hidden
                  className="pointer-events-none absolute right-[7px]"
                />
              </label>
            );
          })}
          <HrsButton
            type="submit"
            variant="ghost"
            size="sm"
            className="ml-auto min-h-[34px] rounded-[10px] border-0 bg-[var(--studio-button)] px-[15px] !font-semibold text-[var(--studio-on-button)] shadow-[0_2px_6px_#0003,inset_0_1px_#fff4] hover:bg-[var(--studio-button)] hover:brightness-110"
            isDisabled={!promptMsg.trim()}
            isLoading={isRenderingState}
            loadingText="Rendering…"
          >
            <Sparkles size={16} aria-hidden /> Generate
          </HrsButton>
        </div>
        {attachmentData && (
          <small className="[overflow-wrap:anywhere]">{attachmentData.labelMsg}</small>
        )}
        {homeAttachmentErrorMsg && (
          <InlineAlert variant="danger" message={homeAttachmentErrorMsg} />
        )}
      </form>
    );
  },
);
