/**
 * @file DictTypeController.java
 * @description Dictionary controller contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.controller;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictTypeService;
import hermesx.common.rest.RestResult;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import java.net.URI;
import java.util.List;
/** 字典Type HTTP边界；业务规则与审计由Service处理。 */
@RestController @RequestMapping("/api/system/dict-type")
public class DictTypeController {
    private final IDictTypeService service;
    public DictTypeController(IDictTypeService service) { this.service=service; }
    /** 详情查询不走列表缓存。 */
    @GetMapping("/detail-dict-type/{id}") public RestResult<DictTypeVO> get(@PathVariable("id") long id) { return RestResult.success(service.get(id)); }
    /** 新增201仍保留common响应外壳。 */
    @PostMapping("/add-dict-type") public ResponseEntity<RestResult<DictTypeVO>> create(@Valid @RequestBody DictTypeWriteDTO data) {
        var created=service.create(data); return ResponseEntity.created(URI.create("/api/system/dict-type/detail-dict-type/"+created.id())).body(RestResult.success(created));
    }
    /** 编辑主键仅放请求体。 */
    @PostMapping("/edit-dict-type") public RestResult<DictTypeVO> update(@Valid @RequestBody DictTypeEditDTO data) { return RestResult.success(service.update(data.id(),data.fields())); }
    /** 删除成功200/true，不返回空体。 */
    @PostMapping("/delete-dict-type") public RestResult<Boolean> delete(@Valid @RequestBody DictTypeDeleteDTO data) { service.delete(data.id()); return RestResult.success(true); }
    /** common分页查询。 */
    @PostMapping("/list-dict-type") public RestResult<ListPageVO<DictTypeVO>> query(@Valid @RequestBody DictTypeQueryDTO query) { return RestResult.success(service.query(query)); }
    /** 业务下拉按稳定分类编码获取有效值。 */
    @GetMapping("/get-dict-options/{dictTypeCode}") public RestResult<DictOptionsVO> options(@PathVariable("dictTypeCode") String code) { return RestResult.success(service.options(code)); }
    @PostMapping("/get-dict-options-batch")
    public RestResult<List<DictOptionsVO>> optionsBatch(@Valid @RequestBody DictOptionsBatchDTO request) {
        return RestResult.success(service.optionsBatch(request));
    }
}
