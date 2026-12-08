/**
 * @file DictDataController.java
 * @description Dictionary controller contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.controller;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictDataService;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.rest.RestResult;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import java.net.URI;
import java.util.List;
/** 字典Data HTTP边界；业务规则与审计由Service处理。 */
@RestController @RequestMapping("/api/system/dict-data")
public class DictDataController {
    private final IDictDataService service;
    public DictDataController(IDictDataService service) { this.service=service; }
    /** 详情查询不走列表缓存。 */
    @GetMapping("/detail-dict-data/{id}") public RestResult<DictDataVO> get(@PathVariable("id") long id) { return RestResult.success(service.get(id)); }
    /** 新增201仍保留common响应外壳。 */
    @PostMapping("/add-dict-data") public ResponseEntity<RestResult<DictDataVO>> create(@Valid @RequestBody DictDataWriteDTO data) {
        var created=service.create(data); return ResponseEntity.created(URI.create("/api/system/dict-data/detail-dict-data/"+created.id())).body(RestResult.success(created));
    }
    /** 编辑主键仅放请求体。 */
    @PostMapping("/edit-dict-data") public RestResult<DictDataVO> update(@Valid @RequestBody DictDataEditDTO data) { return RestResult.success(service.update(data.id(),data.fields())); }
    /** 删除成功200/true，不返回空体。 */
    @PostMapping("/delete-dict-data") public RestResult<Boolean> delete(@Valid @RequestBody DictDataDeleteDTO data) { service.delete(data.id()); return RestResult.success(true); }
    /** common分页查询。 */
    @PostMapping("/list-dict-data") public RestResult<ListPageVO<DictDataVO>> query(@RequestBody PageQueryDTO query) { return RestResult.success(service.query(query)); }
}
