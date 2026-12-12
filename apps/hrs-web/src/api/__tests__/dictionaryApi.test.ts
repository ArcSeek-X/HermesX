/**
 * @file dictionaryApi.test.ts
 * @description 字典HTTP契约，覆盖POST条件、业务码保留、缓存和非法响应，避免静默空数据。
 * @author Lensgcx (GaoCangxiong)
 */
import { beforeEach, expect, it, vi } from "vitest";
import apiClient from "@/api";
import { dictionaryApi } from "../system/dictionary";
vi.mock("@/api", () => ({ default: { request: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());
/** 请求契约：分页为POST，详情/选项为GET且跳过GET缓存。 */
it("posts filters and keeps business codes", async () => {
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: {
      resultCode: "200",
      resultMsg: "ok",
      resultData: { list: [], total: 0, pages: 0, pageNum: 1, pageSize: 20 },
    },
  });
  await dictionaryApi.queryPageFn("data", 1, [
    { fieldName: "dictTypeId", comparison: "EQUAL", fieldValue: 3 },
  ]);
  expect(apiClient.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: "post",
      url: "/api/system/dict-data/list-dict-data",
      data: {
        pageNum: 1,
        pageSize: 20,
        filterList: [
          { fieldName: "dictTypeId", comparison: "EQUAL", fieldValue: 3 },
        ],
      },
    }),
  );
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: {
      resultCode: "DICT_CATEGORY_IN_USE",
      resultMsg: "linked",
      resultData: null,
    },
  });
  await expect(dictionaryApi.deleteRowFn("category", 1)).rejects.toMatchObject({
    resultCode: "DICT_CATEGORY_IN_USE",
  });
});
/** 无效树不能替代成功空树。 */
it("rejects broken trees and invalid envelopes", async () => {
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: {
      resultCode: "200",
      resultMsg: "ok",
      resultData: [
        {
          id: 1,
          parentId: 0,
          dictCategoryName: "root",
          dictCategoryCode: "root",
          children: [
            {
              id: 1,
              parentId: 1,
              dictCategoryName: "loop",
              dictCategoryCode: "loop",
              children: [],
            },
          ],
        },
      ],
    },
  });
  await expect(dictionaryApi.queryCategoriesFn()).rejects.toMatchObject({
    resultCode: "INVALID_RESPONSE",
  });
  vi.mocked(apiClient.request).mockResolvedValueOnce({ data: { items: [] } });
  await expect(dictionaryApi.queryCategoriesFn()).rejects.toMatchObject({
    resultCode: "INVALID_RESPONSE",
  });
});
/** 业务选项单独使用GET，不与管理分页混用。 */
it("loads options without stale client cache", async () => {
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: {
      resultCode: "200",
      resultMsg: "ok",
      resultData: {
        dictTypeCode: "organization_nature",
        dictTypeName: "nature",
        status: 1,
        options: [],
      },
    },
  });
  await dictionaryApi.queryOptionsFn("organization_nature");
  expect(apiClient.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: "get",
      skipCache: true,
      handleErrorLocally: true,
      url: "/api/system/dict-type/get-dict-options/organization_nature",
    }),
  );
});

/** 分组编码属于分类分页的顶层字段；空值和省略均显式发送空编码。 */
it('posts group codes beside filterList and clears the scope for all groups', async () => {
  vi.mocked(apiClient.request).mockResolvedValue({ data: {
    resultCode: '200', resultMsg: '操作成功。',
    resultData: { list: [], total: 0, pages: 0, pageNum: 1, pageSize: 20 },
  } });
  for (const dictCategoryCode of ['organization', '', undefined]) {
    await dictionaryApi.queryPageFn('type', 1, [], dictCategoryCode);
    expect(apiClient.request).toHaveBeenLastCalledWith(expect.objectContaining({
      method: 'post', url: '/api/system/dict-type/list-dict-type', skipCache: true,
      data: { pageNum: 1, pageSize: 20, dictCategoryCode: dictCategoryCode ?? '', filterList: [] },
    }));
  }
});

/** 翻译编码按 kind+name 请求，返回不带业务前缀的字符串；空响应视为契约错误。 */
it("requests a translation code from the name", async () => {
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: {
      resultCode: "200",
      resultMsg: "ok",
      resultData: "organization_nature",
    },
  });
  await expect(
    dictionaryApi.draftCodeFn("type", "组织性质"),
  ).resolves.toBe("organization_nature");
  expect(apiClient.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: "post",
      skipCache: true,
      url: "/api/system/dict-code/get-translation-code",
      data: { kind: "type", name: "组织性质" },
    }),
  );
  vi.mocked(apiClient.request).mockResolvedValueOnce({
    data: { resultCode: "200", resultMsg: "ok", resultData: "" },
  });
  await expect(
    dictionaryApi.draftCodeFn("category", "组织档案"),
  ).rejects.toMatchObject({ resultCode: "INVALID_RESPONSE" });
});

/** 分组编码属于分类分页的顶层字段；空值和省略均显式发送空编码。 */
