/**
 * @file JsonViewer.tsx
 * @description JSON 查看器基础组件：格式化 + 正则语法高亮 + 一键复制，支持 xs/sm/md/lg/xl 五档字号。
 * 默认空数据展示占位，可选展示 null；不依赖高亮库，token 按类型上色；国际化文案取自 useUiLanguage。
 * @author Lensgcx (GaoCangxiong)
 */

import React, { useState } from 'react';
import { HrsButton } from '../HrsButton';
import { useUiLanguage } from '../../../contexts/UiLanguageContext';
import { cn } from '../../../utils/cn';

/** JSON 查看器字号档位。 */
export type JsonViewerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** 各档位对应的内容区字号类名，默认 sm 对应 text-sm。 */
const SIZE_TEXT_CLASSES: Record<JsonViewerSize, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-md',
  lg: 'text-lg',
  xl: 'text-xl',
};

/** JsonViewer 组件的 Props 定义 */
interface JsonViewerProps {
  /** 待展示的 JSON 数据（对象 / 数组 / null / undefined） */
  data: Record<string, unknown> | unknown[] | null | undefined;
  /** 是否将顶层 null 按有效 JSON 展示，默认 false（显示暂无数据）。 */
  isNullVisibleState?: boolean;
  /** 数组单行显示，超出内容区宽度时可横向滚动。 */
  inlineArrays?: boolean;
  /** 内容区最大高度（CSS 长度），默认 '400px' */
  maxHeight?: string;
  /** 字号档位，默认 'sm' */
  size?: JsonViewerSize;
  /** 透传的额外类名 */
  className?: string;
}

/** 压缩数组内部的缩进，保留字符串内容和数组外的对象缩进。 */
function formatInlineArrays(json: string): string {
  let arrayDepth = 0;
  return json.replace(/"(?:\\.|[^"\\])*"|\[|\]|,|\n */g, token => {
    if (token === '[') arrayDepth++;
    if (token === ']') arrayDepth--;
    if (arrayDepth > 0 && token === ',') return ', ';
    if (arrayDepth > 0 && token.startsWith('\n')) return '';
    return token;
  });
}

/** JSON token 正则：匹配字符串 / 数字 / true / false / null */
const JSON_TOKEN_PATTERN = /"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|true|false|null/g;

/** 根据 token 与行内剩余内容，返回对应的高亮颜色类名 */
function getTokenClassName(token: string, remainingLine: string): string {
  if (token.startsWith('"')) {
    // 字符串：若其后紧跟冒号则视为「键名」，否则视为「字符串值」
    return /^\s*:/.test(remainingLine) ? 'text-cyan-400' : 'text-emerald-400';
  }
  if (token === 'true' || token === 'false' || token === 'null') {
    return 'text-purple-400';
  }
  return 'text-amber-400';
}

/** 对单行 JSON 做语法高亮切分，返回带颜色的片段节点数组 */
function renderHighlightedLine(line: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const matcher = new RegExp(JSON_TOKEN_PATTERN);
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }

    const token = match[0];
    const nextIndex = match.index + token.length;
    parts.push(
      <span key={`${match.index}-${token}`} className={getTokenClassName(token, line.slice(nextIndex))}>
        {token}
      </span>,
    );
    lastIndex = nextIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

/**
 * JSON 查看器组件：格式化 + 语法高亮 + 一键复制。
 *
 * @param props - 组件属性，见 JsonViewerProps
 * @returns 带复制按钮与高亮的 JSON 展示区；空数据时返回占位
 */
export const JsonViewer: React.FC<JsonViewerProps> = ({
  data,
  isNullVisibleState = false,
  inlineArrays = false,
  maxHeight = '400px',
  size = 'sm',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const { t } = useUiLanguage();

  if (data === undefined || (data === null && !isNullVisibleState)) {
    return (
      <div className="text-gray-500 italic py-4 text-center">{t('common.noData')}</div>
    );
  }

  const prettyJson = JSON.stringify(data, null, 2);
  const jsonString = inlineArrays ? formatInlineArrays(prettyJson) : prettyJson;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const highlightJson = (json: string): React.ReactNode => {
    return json.split('\n').map((line, index) => (
      <div key={index} className="leading-relaxed">
        {renderHighlightedLine(line)}
      </div>
    ));
  };

  return (
    <div className={cn('relative', inlineArrays && 'min-w-0', className)}>
      {/* 复制按钮：绝对定位在右上角，复制后切换文案 */}
      <HrsButton
        variant="ghost"
        size="xs"
        onClick={handleCopy}
        className="absolute top-2 right-2 z-10 !bg-slate-700 !text-gray-300 hover:!bg-slate-600"
      >
        {copied ? t('common.copied') : t('common.copy')}
      </HrsButton>

      {/* JSON 内容：深色底 + 等宽字体 + 受限高度滚动 */}
      <div
        className={cn(
          'bg-slate-900/80 rounded-lg p-4 overflow-auto custom-scrollbar border border-slate-700/50 font-mono text-gray-300',
          SIZE_TEXT_CLASSES[size],
        )}
        style={{ maxHeight }}
      >
        <pre className={inlineArrays ? 'whitespace-pre pr-12' : 'whitespace-pre-wrap break-words'}>
          {highlightJson(jsonString)}
        </pre>
      </div>
    </div>
  );
};
