/**
 * @file DictCodeController.java
 * @description 字典编码生成的 HTTP 边界；业务规则由 Service 处理。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.controller;

import hermesx.common.rest.RestResult;
import hermesx.system.dto.DictCodeDraftDTO;
import hermesx.system.service.IDictCodeService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/** 编码翻译接口：输入中文名，返回不带业务前缀的下划线编码。 */
@RestController
@RequestMapping("/api/system/dict-code")
public class DictCodeController {
    /** 编码生成用例。 */
    private final IDictCodeService service;

    /** 注入编码生成用例。 */
    public DictCodeController(IDictCodeService service) {
        this.service = service;
    }

    /**
     * 生成翻译编码。
     *
     * @param data 实体类型与中文名称
     * @return 不带 dc_/dt_ 前缀的下划线编码
     */
    @PostMapping("/get-translation-code")
    public RestResult<String> getTranslationCode(@Valid @RequestBody DictCodeDraftDTO data) {
        return RestResult.success(service.draftCode(data.kind(), data.name()));
    }
}
