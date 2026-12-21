/**
 * @file ZhToEnTranslationTest.java
 * @description 中文转英文驼峰能力测试：无密钥时拼音兜底与驼峰整理规则。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.common.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** 翻译能力纯逻辑测试，不发真实网络请求。 */
class ZhToEnTranslationTest {
    /** 未配置密钥时走拼音兜底，输出英文驼峰。 */
    @Test
    void fallsBackToPinyinWhenCredentialsMissing() {
        var translation = new ZhToEnTranslation(new ZhToEnTranslation.Config(null, null));
        assertEquals("zuZhiDangAn", translation.translationZhToEn("组织档案"));
        assertEquals("xiaoXiFaSongZhuangTai", translation.translationZhToEn("消息发送状态"));
    }

    /** 百度响应解析只取 dst，遇到错误码返回 null。 */
    @Test
    void parsesBaiduResponse() {
        String response = "{\"from\":\"zh\",\"to\":\"en\",\"trans_result\":[{\"src\":\"组织档案\",\"dst\":\"Organization Profile\"}]}";
        assertEquals("Organization Profile", ZhToEnTranslation.parseTranslatedText(response));
        assertEquals("A B", ZhToEnTranslation.parseTranslatedText("{\"trans_result\":[{\"dst\":\"A\\u0020B\"}]}"));
        assertEquals(null, ZhToEnTranslation.parseTranslatedText("{\"error_code\":\"54001\"}"));
    }

    /** 驼峰整理：小写化首字母、分隔符转大写、过滤非法字符。 */
    @Test
    void formatsToCamelCase() {
        assertEquals("organizationProfile", ZhToEnTranslation.toCamelCase("Organization Profile"));
        assertEquals("noticeDeliveryStatus", ZhToEnTranslation.toCamelCase("NOTICE-DELIVERY STATUS"));
        assertEquals("natureOfOrganization", ZhToEnTranslation.toCamelCase("Nature of organization"));
        assertEquals("", ZhToEnTranslation.toCamelCase("!!!"));
    }
}
