/**
 * @file TranslationConfig.java
 * @description 翻译能力装配：百度密钥由环境变量提供，未配置时实体自动走拼音兜底。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.config;

import hermesx.common.utils.ZhToEnTranslation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** 装配基础翻译能力；密钥不写入源码或配置文件。 */
@Configuration
public class TranslationConfig {
    /** 构造翻译实例：密钥为空时仍然可用，只是直接走本地拼音。 */
    @Bean
    ZhToEnTranslation zhToEnTranslation(
            @Value("${hermesx.translation.baidu.app-id:}") String appId,
            @Value("${hermesx.translation.baidu.secret:}") String secret) {
        return new ZhToEnTranslation(new ZhToEnTranslation.Config(appId, secret));
    }
}
