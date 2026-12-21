/**
 * @file IDictCodeService.java
 * @description 字典稳定编码生成契约。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service;

/** 根据中文名生成带业务前缀的稳定编码。 */
public interface IDictCodeService {
    /**
     * 生成翻译编码。
     *
     * @param kind 实体类型：category 或 type
     * @param name 中文名称
     * @return 不带 dc_/dt_ 前缀的下划线编码
     */
    String draftCode(String kind, String name);
}
