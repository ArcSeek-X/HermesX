/**
 * @file IDictDataService.java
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
/** 字典Data用例契约。 */
public interface IDictDataService {
/** 新增并返回完整响应。 */
DictDataVO create(@Valid DictDataWriteDTO data);
/** 按主键获取详情。 */
DictDataVO get(long id);
/** 完整编辑，稳定标识不可更改。 */
DictDataVO update(long id,@Valid DictDataWriteDTO data);
/** 删除前校验关联并逻辑删除。 */
void delete(long id);
/** 按白名单条件分页。 */
ListPageVO<DictDataVO> query(PageQueryDTO query);
}
