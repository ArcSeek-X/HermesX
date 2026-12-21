/**
 * @file DictCodeServiceImpl.java
 * @description 编码生成：英文驼峰由 common 提供，本层转下划线；业务前缀由调用方拼接。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service.impl;

import hermesx.common.utils.ZhToEnTranslation;
import hermesx.system.service.IDictCodeService;
import org.springframework.stereotype.Service;

/** 只负责业务层编码规则，翻译本身下沉到 common 基础能力。 */
@Service
public class DictCodeServiceImpl implements IDictCodeService {
    /** common 提供的中英转换能力。 */
    private final ZhToEnTranslation translation;

    /** 注入翻译能力。 */
    public DictCodeServiceImpl(ZhToEnTranslation translation) {
        this.translation = translation;
    }

    @Override
    public String draftCode(String kind, String name) {
        return toSnakeCase(translation.translationZhToEn(name));
    }

    /**
     * 驼峰转下划线：organizationProfile -> organization_profile。
     * 对已含下划线的输入保持幂等，避免重复拼接分隔符。
     *
     * @param camel 英文驼峰
     * @return 小写下划线形式
     */
    static String toSnakeCase(String camel) {
        if (camel == null || camel.isBlank()) return "";
        StringBuilder result = new StringBuilder();
        for (int index = 0; index < camel.length(); index++) {
            char current = camel.charAt(index);
            if (Character.isUpperCase(current) && index > 0) result.append('_');
            result.append(Character.toLowerCase(current));
        }
        return result.toString();
    }
}
