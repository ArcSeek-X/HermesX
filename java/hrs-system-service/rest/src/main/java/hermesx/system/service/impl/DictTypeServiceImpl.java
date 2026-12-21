/**
 * @file DictTypeServiceImpl.java
 * @description Dictionary impl contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service.impl;
import hermesx.system.dao.*;
import hermesx.system.entity.*;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictTypeService;
import hermesx.system.enums.SystemResultCodeEnum;
import hermesx.system.exception.ManagementException;
import hermesx.system.security.CurrentUser;
import hermesx.system.utils.DictionaryRules;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;
import org.springframework.dao.DuplicateKeyException;
/** 字典Type用例，所有写入与关联检查处于同一事务；当前SQLite单连接串行写入。 */
@Service @Validated
public class DictTypeServiceImpl implements IDictTypeService {
    private final DictTypeMapper mapper;
    private final DictCategoryMapper categories;
    private final DictDataMapper values;
    private final CurrentUser currentUser;
    /** 注入本用例的数据访问与可信审计身份，不绕HTTP调用自身。 */
    public DictTypeServiceImpl(DictTypeMapper mapper,DictCategoryMapper categories,DictDataMapper values,CurrentUser currentUser) {
        this.mapper=mapper;
        this.categories=categories;
        this.values=values;
        this.currentUser=currentUser;
    }
    /** 查找未删除记录，未命中不能伪装成功空对象。 */
    private DictTypeEntity find(long id) { return mapper.find(id).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_TYPE_NOT_FOUND,"记录不存在或已删除")); }
    /** 持久化字段转响应，不暴露逻辑删除内部状态。 */
    private DictTypeVO view(DictTypeEntity row) { return new DictTypeVO(row.id(),row.categoryId(),row.dictTypeName(),row.dictTypeCode(),row.status(),row.dictTypeRemark(),row.enterpriseId(),row.organizationId(),row.createBy(),row.updateBy(),row.createTime(),row.updateTime()); }
    @Override public DictTypeVO get(long id) { currentUser.requireAdmin(); return view(find(id)); }
    /** 新增前规范文本，关联与唯一性在事务内完成。 */
    @Override @Transactional public DictTypeVO create(DictTypeWriteDTO input) {
        String operator=currentUser.requireAdmin(); var data=new DictTypeWriteDTO(input.categoryId(),input.dictTypeName().trim(),DictionaryRules.withPrefix(DictionaryRules.TYPE_PREFIX,input.dictTypeCode()),input.status(),DictionaryRules.remark(input.dictTypeRemark())); validate(0,data);
        try {
            
            return view(find(mapper.insert(data,operator)));
        } catch(DuplicateKeyException error) { throw ManagementException.conflict(SystemResultCodeEnum.DICT_TYPE_EXISTS,"编码或键值已存在"); }
    }
    /** 完整更新时禁止更改业务稳定标识，空备注显式写NULL。 */
    @Override @Transactional public DictTypeVO update(long id,DictTypeWriteDTO input) {
        String operator=currentUser.requireAdmin();var old=find(id);var data=new DictTypeWriteDTO(input.categoryId(),input.dictTypeName().trim(),DictionaryRules.withPrefix(DictionaryRules.TYPE_PREFIX,input.dictTypeCode()),input.status(),DictionaryRules.remark(input.dictTypeRemark()));
        if(!old.dictTypeCode().equals(data.dictTypeCode()))
            throw ManagementException.conflict(SystemResultCodeEnum.DICT_IDENTITY_IMMUTABLE,"编码、键值或所属分类不能修改");
        validate(id,data);
        
        mapper.update(id,data,operator);return view(find(id));
    }
    /** 分类必须归属一个有效分组，分组变化不影响分类编码或字典值。 */
    private void validate(long id,DictTypeWriteDTO data) {
        categories.find(data.categoryId()).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_CATEGORY_NOT_FOUND,"分组不存在"));
    }
    @Override @Transactional public void delete(long id) {
        String operator=currentUser.requireAdmin();var type=find(id);
        if(values.hasData(id)) throw ManagementException.conflict(SystemResultCodeEnum.DICT_TYPE_HAS_DATA,"分类仍有字典值");
        if(values.references(type.dictTypeCode(),null)>0) throw ManagementException.conflict(SystemResultCodeEnum.DICT_DATA_IN_USE,"分类仍有组织引用");
        mapper.delete(id,operator);
    }
    @Override @Transactional(readOnly=true) public DictOptionsVO options(String code) {
        currentUser.requireAdmin();
        var result = findOptions(List.of(code)).get(code);
        if (result == null) throw ManagementException.missing(SystemResultCodeEnum.DICT_TYPE_NOT_FOUND,"分类不存在");
        return result;
    }
    @Override @Transactional(readOnly=true) public List<DictOptionsVO> optionsBatch(DictOptionsBatchDTO request) {
        currentUser.requireAdmin();
        var found = findOptions(request.dictCodes());
        return request.dictCodes().stream().map(code -> {
            var options = found.get(code);
            return options == null ? new DictOptionsVO(code, null, DictOptionsVO.State.MISSING, List.of()) : options;
        }).toList();
    }
    private Map<String,DictOptionsVO> findOptions(List<String> codes) {
        final int chunkSize = 500; // 保持每条 SQL 的参数量低于 SQLite 绑定上限。
        var distinctCodes = codes.stream().distinct().toList();
        Map<String,DictOptionsVO> found = new HashMap<>();
        for (int start = 0; start < distinctCodes.size(); start += chunkSize) {
            var types = mapper.findByCodes(distinctCodes.subList(start,Math.min(start+chunkSize,distinctCodes.size())));
            var enabledTypeIds = types.stream().filter(type -> type.status()==1).map(DictTypeEntity::id).toList();
            Map<Long,List<DictOptionVO>> options = new HashMap<>();
            if (!enabledTypeIds.isEmpty()) {
                for (var row : values.enabledForTypes(enabledTypeIds)) {
                    options.computeIfAbsent(row.dictTypeId(),key -> new ArrayList<>())
                            .add(new DictOptionVO(row.dictLabel(),row.dictValue(),row.sort(),row.dictTag(),row.isDefault()));
                }
            }
            for (var type : types) {
                var enabledOptions = List.copyOf(options.getOrDefault(type.id(), List.of()));
                var state = type.status() == 0 ? DictOptionsVO.State.DISABLED
                        : enabledOptions.isEmpty() ? DictOptionsVO.State.EMPTY : DictOptionsVO.State.READY;
                found.put(type.dictTypeCode(), new DictOptionsVO(type.dictTypeCode(), type.dictTypeName(), state, enabledOptions));
            }
        }
        return found;
    }
    @Override @Transactional(readOnly=true) public ListPageVO<DictTypeVO> query(DictTypeQueryDTO query) {
        currentUser.requireAdmin();var filters=DictionaryRules.filters(query.pageQuery(),false);
        // 编码定位子树根节点；Mapper统一查询本组及所有后代，未知编码仍报错。
        if (!query.dictCategoryCode().isEmpty()) {
            var category = categories.findByCode(query.dictCategoryCode())
                    .orElseThrow(() -> ManagementException.missing(SystemResultCodeEnum.DICT_CATEGORY_NOT_FOUND,"分组不存在"));
            filters.put("categoryRootId", category.id());
        }
        long total=mapper.count(filters);long offset=(long)(query.pageNum()-1)*query.pageSize();
        return new ListPageVO<>(mapper.page(filters,offset,query.pageSize()).stream().map(this::view).toList(),total,(int)((total+query.pageSize()-1)/query.pageSize()),query.pageNum(),query.pageSize());
    }
}
