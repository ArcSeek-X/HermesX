/**
 * @file IDictCategoryService.java
 * @description Dictionary service contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service;
import hermesx.system.vo.*;
import hermesx.system.dto.*;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.vo.ListPageVO;
import java.util.List;
import jakarta.validation.Valid;
/** 字典Category用例契约。 */
public interface IDictCategoryService {
/** 新增并返回完整响应。 */
DictCategoryVO create(@Valid DictCategoryWriteDTO data);
/** 按主键获取详情。 */
DictCategoryVO get(long id);
/** 完整编辑，稳定标识不可更改。 */
DictCategoryVO update(long id,@Valid DictCategoryWriteDTO data);
/** 删除前校验关联并逻辑删除。 */
void delete(long id);
/** 一次获取完整分组树。 */
List<DictCategoryVO> tree();
}
