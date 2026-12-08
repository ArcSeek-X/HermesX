/**
 * @file DictOptionsVO.java
 * @description Dictionary vo contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.vo;
import java.util.List;
/** 区分停用分类、空选项与不存在的分类。 */
public record DictOptionsVO(String dictTypeCode,String dictTypeName,Integer status,List<DictOptionVO> options) {}
