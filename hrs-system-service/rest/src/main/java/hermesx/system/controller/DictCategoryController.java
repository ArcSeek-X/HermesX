/**
 * @file DictCategoryController.java
 * @description Dictionary controller contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.controller;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictCategoryService;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.rest.RestResult;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import java.net.URI;
import java.util.List;
/** 字典Category HTTP边界；业务规则与审计由Service处理。 */
@RestController @RequestMapping("/api/system/dict-category")
public class DictCategoryController {
    private final IDictCategoryService service;
    public DictCategoryController(IDictCategoryService service) { this.service=service; }
    /** 详情查询不走列表缓存。 */
    @GetMapping("/detail-dict-category/{id}") public RestResult<DictCategoryVO> get(@PathVariable("id") long id) { return RestResult.success(service.get(id)); }
    /** 新增201仍保留common响应外壳。 */
    @PostMapping("/add-dict-category") public ResponseEntity<RestResult<DictCategoryVO>> create(@Valid @RequestBody DictCategoryWriteDTO data) {
        var created=service.create(data); return ResponseEntity.created(URI.create("/api/system/dict-category/detail-dict-category/"+created.id())).body(RestResult.success(created));
    }
    /** 编辑主键仅放请求体。 */
    @PostMapping("/edit-dict-category") public RestResult<DictCategoryVO> update(@Valid @RequestBody DictCategoryEditDTO data) { return RestResult.success(service.update(data.id(),data.fields())); }
    /** 删除成功200/true，不返回空体。 */
    @PostMapping("/delete-dict-category") public RestResult<Boolean> delete(@Valid @RequestBody DictCategoryDeleteDTO data) { service.delete(data.id()); return RestResult.success(true); }
    /** 完整分组树，展开不触发额外请求。 */
    @GetMapping("/get-dict-category-tree") public RestResult<List<DictCategoryVO>> tree() { return RestResult.success(service.tree()); }
}
