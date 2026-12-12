/**
 * @file DictDataServiceImpl.java
 * @description Dictionary impl contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service.impl;
import hermesx.system.dao.*;
import hermesx.system.entity.*;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictDataService;
import hermesx.system.enums.SystemResultCodeEnum;
import hermesx.system.exception.ManagementException;
import hermesx.system.security.CurrentUser;
import hermesx.system.utils.DictionaryRules;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.rest.ResultCodeEnum;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;
import org.springframework.dao.DuplicateKeyException;
/** 字典Data用例，所有写入与关联检查处于同一事务；当前SQLite单连接串行写入。 */
@Service @Validated
public class DictDataServiceImpl implements IDictDataService {
    private final DictDataMapper mapper;
    private final DictTypeMapper types;
    private final CurrentUser currentUser;
    /** 注入本用例的数据访问与可信审计身份，不绕HTTP调用自身。 */
    public DictDataServiceImpl(DictDataMapper mapper,DictTypeMapper types,CurrentUser currentUser) {
        this.mapper=mapper;
        this.types=types;
        this.currentUser=currentUser;
    }
    /** 查找未删除记录，未命中不能伪装成功空对象。 */
    private DictDataEntity find(long id) { return mapper.find(id).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_DATA_NOT_FOUND,"记录不存在或已删除")); }
    /** 持久化字段转响应，不暴露逻辑删除内部状态。 */
    private DictDataVO view(DictDataEntity row) { return new DictDataVO(row.id(),row.dictTypeId(),row.dictLabel(),row.dictValue(),row.sort(),row.status(),row.dictTag(),row.isDefault(),row.dictRemark(),row.enterpriseId(),row.organizationId(),row.createBy(),row.updateBy(),row.createTime(),row.updateTime()); }
    @Override public DictDataVO get(long id) { currentUser.requireAdmin(); return view(find(id)); }
    /** 新增前规范文本，关联与唯一性在事务内完成。 */
    @Override @Transactional public DictDataVO create(DictDataWriteDTO input) {
        String operator=currentUser.requireAdmin(); var data=new DictDataWriteDTO(input.dictTypeId(),input.dictLabel().trim(),input.dictValue().trim(),input.sort(),input.status(),input.dictTag().trim(),input.isDefault(),DictionaryRules.remark(input.dictRemark())); validate(0,data);
        try {
            if(data.isDefault()) mapper.clearDefault(data.dictTypeId(),operator);
            return view(find(mapper.insert(data,operator)));
        } catch(DuplicateKeyException error) { throw ManagementException.conflict(SystemResultCodeEnum.DICT_VALUE_EXISTS,"编码或键值已存在"); }
    }
    /** 完整更新时禁止更改业务稳定标识，空备注显式写NULL。 */
    @Override @Transactional public DictDataVO update(long id,DictDataWriteDTO input) {
        String operator=currentUser.requireAdmin();var old=find(id);var data=new DictDataWriteDTO(input.dictTypeId(),input.dictLabel().trim(),input.dictValue().trim(),input.sort(),input.status(),input.dictTag().trim(),input.isDefault(),DictionaryRules.remark(input.dictRemark()));
        if(!old.dictValue().equals(data.dictValue()) || !old.dictTypeId().equals(data.dictTypeId()))
            throw ManagementException.conflict(SystemResultCodeEnum.DICT_IDENTITY_IMMUTABLE,"编码、键值或所属分类不能修改");
        validate(id,data);
        if(data.isDefault()) mapper.clearDefault(data.dictTypeId(),operator);
        mapper.update(id,data,operator);return view(find(id));
    }
    /** 停用时必须清除默认状态，组织字典键值必须适配组织字段长度。 */
    private void validate(long id,DictDataWriteDTO data) {
        var type = types.find(data.dictTypeId())
                .orElseThrow(() -> ManagementException.missing(SystemResultCodeEnum.DICT_TYPE_NOT_FOUND,"分类不存在"));
        if(data.status()==0 && data.isDefault()) throw DictionaryRules.invalid();
        if (data.dictValue().length() > 32 && (DictionaryRules.ORGANIZATIONAL_NATURE_CODE.equals(type.dictTypeCode())
                || DictionaryRules.ORGANIZATION_TYPE_CODE.equals(type.dictTypeCode()))) {
            throw ManagementException.invalid(ResultCodeEnum.INVALID_REQUEST,"组织性质和组织类型的字典键值最多32字符");
        }
    }
    @Override @Transactional public void delete(long id) {
        String operator=currentUser.requireAdmin();var old=find(id);
        var type=types.find(old.dictTypeId()).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_TYPE_NOT_FOUND,"分类不存在"));
        if(mapper.references(type.dictTypeCode(),old.dictValue())>0) throw ManagementException.conflict(SystemResultCodeEnum.DICT_DATA_IN_USE,"字典值仍被组织使用");
        mapper.delete(id,operator);
    }
    @Override @Transactional(readOnly=true) public ListPageVO<DictDataVO> query(PageQueryDTO query) {
        currentUser.requireAdmin();var filters=DictionaryRules.filters(query,true);
        types.find((Long)filters.get("dictTypeId")).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_TYPE_NOT_FOUND,"分类不存在"));
        long total=mapper.count(filters);long offset=(long)(query.pageNum()-1)*query.pageSize();
        return new ListPageVO<>(mapper.page(filters,offset,query.pageSize()).stream().map(this::view).toList(),total,(int)((total+query.pageSize()-1)/query.pageSize()),query.pageNum(),query.pageSize());
    }
}
