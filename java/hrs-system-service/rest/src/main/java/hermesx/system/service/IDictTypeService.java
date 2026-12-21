/**
 * @file IDictTypeService.java
 * @description Dictionary service contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service;
import hermesx.system.vo.*;
import hermesx.system.dto.*;
import hermesx.common.vo.ListPageVO;
import java.util.List;
import jakarta.validation.Valid;
/** 字典Type用例契约。 */
public interface IDictTypeService {
/** 新增并返回完整响应。 */
DictTypeVO create(@Valid DictTypeWriteDTO data);
/** 按主键获取详情。 */
DictTypeVO get(long id);
/** 完整编辑，稳定标识不可更改。 */
DictTypeVO update(long id,@Valid DictTypeWriteDTO data);
/** 删除前校验关联并逻辑删除。 */
void delete(long id);
/** 按白名单条件分页。 */
ListPageVO<DictTypeVO> query(@Valid DictTypeQueryDTO query);
/** 仅返回启用分类下的启用值，含分类状态。 */
DictOptionsVO options(String code);
/** 按请求顺序返回分类状态和启用选项，保留缺失或重复编码对应的结果。 */
List<DictOptionsVO> optionsBatch(@Valid DictOptionsBatchDTO request);
}
