/**
 * @file DictOptionsVO.java
 * @description Dictionary vo contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.vo;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/** 字典分类的业务选项及查询结果。 */
public record DictOptionsVO(String dictTypeCode, String dictTypeName, State state, List<DictOptionVO> options) {
    public enum State {
        @JsonProperty("ready") READY,
        @JsonProperty("empty") EMPTY,
        @JsonProperty("disabled") DISABLED,
        @JsonProperty("missing") MISSING
    }
}
