/**
 * @file DictOptionVO.java
 * @description Dictionary vo contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.vo;
/** 业务选项不暴露审计与归属。 */
public record DictOptionVO(String dictLabel,String dictValue,Integer sort,String dictTag,Boolean isDefault) {}
