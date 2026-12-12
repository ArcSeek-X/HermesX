/**
 * @file DictCodeServiceTest.java
 * @description 编码翻译规则测试：驼峰转下划线，不依赖网络与数据库。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;

import hermesx.common.utils.ZhToEnTranslation;
import hermesx.system.service.impl.DictCodeServiceImpl;
import org.junit.jupiter.api.Test;

/** 业务层编码规则纯逻辑测试。 */
class DictCodeServiceTest {
    /** 翻译结果不带业务前缀，前缀由调用方拼接。 */
    @Test
    void returnsTranslationWithoutPrefix() {
        var service = new DictCodeServiceImpl(new ZhToEnTranslation(new ZhToEnTranslation.Config(null, null)));
        assertEquals("zu_zhi_dang_an", service.draftCode("category", "组织档案"));
        assertEquals("xiao_xi_fa_song_zhuang_tai", service.draftCode("type", "消息发送状态"));
    }

    /** 驼峰转下划线对输入保持幂等。 */
    @Test
    void convertsCamelToSnake() {
        assertEquals("organization_profile", DictCodeServiceImpl.toSnakeCase("organizationProfile"));
        assertEquals("notice_delivery_status", DictCodeServiceImpl.toSnakeCase("noticeDeliveryStatus"));
        assertEquals("already_snake", DictCodeServiceImpl.toSnakeCase("already_snake"));
    }
}
