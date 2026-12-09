/**
 * @file devHmrErrorFilter.test.ts
 * @description 验证开发期错误过滤插件：沙箱错误被拦截，真实编译错误照常推送。
 */

import { expect, it } from 'vitest';
import type { ViteDevServer } from 'vite';
import { createDevHmrErrorFilterPlugin } from '../devHmrErrorFilter';

/**
 * 构造最小化的 dev server 替身，只覆盖插件用到的 hot / ws / logger。
 * @returns 记录调用情况的替身对象与记录容器
 */
function createServerStubFn() {
  const sentPayloadsData: unknown[] = [];
  const loggedErrorsData: string[] = [];
  const loggedWarningsData: string[] = [];
  const serverStubData = {
    environments: {
      client: {
        hot: {
          send: (payloadData: unknown) => { sentPayloadsData.push(payloadData); },
        },
      },
    },
    ws: {
      send: (payloadData: unknown) => { sentPayloadsData.push(payloadData); },
    },
    config: {
      logger: {
        error: (messageData: string) => { loggedErrorsData.push(messageData); },
        warn: (messageData: string) => { loggedWarningsData.push(messageData); },
      },
    },
  };
  return { serverStubData, sentPayloadsData, loggedErrorsData, loggedWarningsData };
}

it('drops sandbox infrastructure errors from hot channel and log', () => {
  const { serverStubData, sentPayloadsData, loggedErrorsData, loggedWarningsData } = createServerStubFn();
  const devErrorFilterPluginData = createDevHmrErrorFilterPlugin();
  devErrorFilterPluginData.configureServer?.(serverStubData as unknown as ViteDevServer);

  serverStubData.environments.client.hot.send({
    type: 'error',
    err: {
      message: 'execution attempt 不存在或已关闭',
      stack: 'at validateBrokerHandshakeResponse (/Applications/CodeBuddy CN.app/.../sandbox-center-runtime-kit/shim/broker-ipc-client.cjs:264:15)',
    },
  });
  serverStubData.config.logger.error(
    'Internal server error: execution attempt 不存在或已关闭\n      at validateBrokerHandshakeResponse (/.../broker-ipc-client.cjs:264:15)',
  );

  expect(sentPayloadsData).toHaveLength(0);
  expect(loggedErrorsData).toHaveLength(0);
  expect(loggedWarningsData).toHaveLength(1);
});

it('keeps real compile errors untouched', () => {
  const { serverStubData, sentPayloadsData, loggedErrorsData } = createServerStubFn();
  const devErrorFilterPluginData = createDevHmrErrorFilterPlugin();
  devErrorFilterPluginData.configureServer?.(serverStubData as unknown as ViteDevServer);

  const compileErrorPayloadData = {
    type: 'error',
    err: { message: 'Failed to resolve import "@/missing"', stack: 'at ...' },
  };
  serverStubData.environments.client.hot.send(compileErrorPayloadData);
  serverStubData.config.logger.error('Internal server error: Failed to resolve import "@/missing"');

  expect(sentPayloadsData).toEqual([compileErrorPayloadData]);
  expect(loggedErrorsData).toHaveLength(1);
});

it('only applies during serve', () => {
  expect(createDevHmrErrorFilterPlugin().apply).toBe('serve');
});

it('does not double wrap when hot channel is the ws instance', () => {
  const sentPayloadsData: unknown[] = [];
  const sharedChannelData = {
    send: (payloadData: unknown) => { sentPayloadsData.push(payloadData); },
  };
  const serverStubData = {
    environments: { client: { hot: sharedChannelData } },
    ws: sharedChannelData,
    config: { logger: { error: () => {}, warn: () => {} } },
  };
  const devErrorFilterPluginData = createDevHmrErrorFilterPlugin();
  devErrorFilterPluginData.configureServer?.(serverStubData as unknown as ViteDevServer);

  // 包装后函数体只出现一次过滤判断，说明未被叠加两层。
  expect((sharedChannelData.send as unknown as () => void).toString().match(/isInfrastructureErrorPayloadFn/g)).toHaveLength(1);

  const realErrorPayloadData = { type: 'error', err: { message: 'Failed to resolve import "@/missing"' } };
  sharedChannelData.send(realErrorPayloadData);

  expect(sentPayloadsData).toEqual([realErrorPayloadData]);
});
