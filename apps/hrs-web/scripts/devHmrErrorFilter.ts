/**
 * @file devHmrErrorFilter.ts
 * @description 开发期错误过滤插件：屏蔽工具链/沙箱基础设施错误，避免其以整页 overlay 盖住页面。
 *
 * 背景：本地 dev server 可能运行在开发工具的运行沙箱里（如 CodeBuddy 的 broker IPC）。
 * 沙箱会话失效后，任何一次文件变更都可能让 Vite 在请求/HMR 链路里收到沙箱自身抛出的错误
 * （例如 `execution attempt 不存在或已关闭`）。Vite 会把这个错误当作
 * `Internal server error` 通过 WebSocket 的 `type: "error"` 推给浏览器，弹出全屏 overlay，
 * 同时终端刷一大段与项目无关的堆栈；实际代码并没有编译错误。
 *
 * 处理策略：只在 `vite serve` 生效。
 * - 包住 `server.environments.client.hot.send`，丢弃命中工具链特征且不是项目编译错误的 error 载荷；
 * - 包装 logger.error，把同一条错误降为一行 warn，避免终端反复刷堆栈。
 * 真实编译错误（语法、类型、模块解析、插件报错）不含这些特征，仍照常输出和弹层，不隐藏真问题。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import type { Plugin, ViteDevServer } from 'vite';

/** 已知的工具链/沙箱基础设施错误特征；命中才过滤，避免屏蔽真实编译错误。 */
const INFRASTRUCTURE_ERROR_PATTERNS: RegExp[] = [
  /sandbox-center-runtime-kit/i,
  /broker-ipc-client/i,
  /execution attempt\b/,
  /agent-harness-darwin/i,
];

/** 命中时替代原始堆栈的提示文案。 */
const FILTERED_ERROR_NOTICE = '[dev] 已忽略沙箱/工具链基础设施错误，未推送 browser overlay';

/**
 * 判断文本是否来自工具链/沙箱基础设施而非项目代码。
 * @param errorTextData - 错误消息与堆栈拼接后的文本
 * @returns 命中沙箱特征时返回 true
 */
function isInfrastructureErrorTextFn(errorTextData: string): boolean {
  return INFRASTRUCTURE_ERROR_PATTERNS.some(infrastructureErrorPattern => infrastructureErrorPattern.test(errorTextData));
}

/**
 * 判断 HMR 载荷是否为需要丢弃的基础设施错误。
 * @param payloadData - Vite 推给浏览器的载荷
 * @returns 需要丢弃时返回 true
 */
function isInfrastructureErrorPayloadFn(payloadData: unknown): boolean {
  if (!payloadData || typeof payloadData !== 'object') return false;
  const hmrPayloadData = payloadData as { type?: unknown; err?: unknown };
  if (hmrPayloadData.type !== 'error') return false;
  const errorData = (hmrPayloadData.err ?? {}) as { message?: unknown; stack?: unknown };
  const errorTextData = [errorData.message, errorData.stack]
    .filter((errorPartData): errorPartData is string => typeof errorPartData === 'string')
    .join('\n');
  return isInfrastructureErrorTextFn(errorTextData);
}

/**
 * 设置开发期错误过滤；对 hot 通道与终端日志各包一层。
 * @param serverData - Vite dev server 实例
 */
function applyDevErrorFilterFn(serverData: ViteDevServer): void {
  const clientHotChannelData = serverData.environments.client.hot;
  if (clientHotChannelData?.send) {
    const originalHotSendFn = clientHotChannelData.send.bind(clientHotChannelData);
    clientHotChannelData.send = ((...sendArgsData: Parameters<typeof originalHotSendFn>) => {
      if (isInfrastructureErrorPayloadFn(sendArgsData[0])) return;
      originalHotSendFn(...sendArgsData);
    }) as typeof clientHotChannelData.send;
  }

  // 兜底：client.hot 在部分版本里不是 ws 本身，仍有路径直接读 ws.send，需要单独拦一层。
  if (serverData.ws?.send && (serverData.ws as unknown) !== clientHotChannelData) {
    const originalWsSendFn = serverData.ws.send.bind(serverData.ws);
    serverData.ws.send = ((...sendArgsData: Parameters<typeof originalWsSendFn>) => {
      if (isInfrastructureErrorPayloadFn(sendArgsData[0])) return;
      originalWsSendFn(...sendArgsData);
    }) as typeof serverData.ws.send;
  }

  const serverLoggerData = serverData.config?.logger;
  if (!serverLoggerData?.error) return;
  const originalLoggerErrorFn = serverLoggerData.error.bind(serverLoggerData);
  serverLoggerData.error = ((messageData: string, optionsData?: Parameters<typeof originalLoggerErrorFn>[1]) => {
    if (isInfrastructureErrorTextFn(String(messageData))) {
      serverLoggerData.warn(FILTERED_ERROR_NOTICE);
      return;
    }
    originalLoggerErrorFn(messageData, optionsData);
  }) as typeof serverLoggerData.error;
}

/**
 * 创建开发期错误过滤插件；仅 serve 生效，生产构建不参与。
 * @returns Vite 插件实例
 */
export function createDevHmrErrorFilterPlugin(): Plugin {
  return {
    name: 'hrs-dev-error-filter',
    apply: 'serve',
    configureServer(serverData) {
      applyDevErrorFilterFn(serverData);
    },
  };
}
