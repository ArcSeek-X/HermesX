/**
 * @file DictCategoryServiceImpl.java
 * @description Dictionary impl contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.service.impl;
import hermesx.system.dao.*;
import hermesx.system.entity.*;
import hermesx.system.dto.*;
import hermesx.system.vo.*;
import hermesx.system.service.IDictCategoryService;
import hermesx.system.enums.SystemResultCodeEnum;
import hermesx.system.exception.ManagementException;
import hermesx.system.security.CurrentUser;
import hermesx.system.utils.DictionaryRules;
import hermesx.common.dto.PageQueryDTO;
import hermesx.common.vo.ListPageVO;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;
import org.springframework.dao.DuplicateKeyException;
/** 字典Category用例，所有写入与关联检查处于同一事务；当前SQLite单连接串行写入。 */
@Service @Validated
public class DictCategoryServiceImpl implements IDictCategoryService {
    private final DictCategoryMapper mapper;
    private final DictTypeMapper types;
    private final CurrentUser currentUser;
    /** 注入本用例的数据访问与可信审计身份，不绕HTTP调用自身。 */
    public DictCategoryServiceImpl(DictCategoryMapper mapper,DictTypeMapper types,CurrentUser currentUser) {
        this.mapper=mapper;
        this.types=types;
        this.currentUser=currentUser;
    }
    /** 查找未删除记录，未命中不能伪装成功空对象。 */
    private DictCategoryEntity find(long id) { return mapper.find(id).orElseThrow(()->ManagementException.missing(SystemResultCodeEnum.DICT_CATEGORY_NOT_FOUND,"记录不存在或已删除")); }
    /** 持久化字段转响应，不暴露逻辑删除内部状态。 */
    private DictCategoryVO view(DictCategoryEntity row) { return new DictCategoryVO(row.id(),row.parentId(),row.dictCategoryName(),row.dictCategoryCode(),row.sort(),row.dictCategoryRemark(),row.enterpriseId(),row.organizationId(),row.createBy(),row.updateBy(),row.createTime(),row.updateTime(),List.of()); }
    @Override public DictCategoryVO get(long id) { currentUser.requireAdmin(); return view(find(id)); }
    /** 新增前规范文本，关联与唯一性在事务内完成。 */
    @Override @Transactional public DictCategoryVO create(DictCategoryWriteDTO input) {
        String operator=currentUser.requireAdmin(); var data=new DictCategoryWriteDTO(input.parentId(),input.dictCategoryName().trim(),DictionaryRules.withPrefix(DictionaryRules.CATEGORY_PREFIX,input.dictCategoryCode()),input.sort(),DictionaryRules.remark(input.dictCategoryRemark())); validate(0,data);
        try {
            
            return view(find(mapper.insert(data,operator)));
        } catch(DuplicateKeyException error) { throw ManagementException.conflict(SystemResultCodeEnum.DICT_CATEGORY_EXISTS,"编码或键值已存在"); }
    }
    /** 完整更新时禁止更改业务稳定标识，空备注显式写NULL。 */
    @Override @Transactional public DictCategoryVO update(long id,DictCategoryWriteDTO input) {
        String operator=currentUser.requireAdmin();var old=find(id);var data=new DictCategoryWriteDTO(input.parentId(),input.dictCategoryName().trim(),DictionaryRules.withPrefix(DictionaryRules.CATEGORY_PREFIX,input.dictCategoryCode()),input.sort(),DictionaryRules.remark(input.dictCategoryRemark()));
        if(!old.dictCategoryCode().equals(data.dictCategoryCode()))
            throw ManagementException.conflict(SystemResultCodeEnum.DICT_IDENTITY_IMMUTABLE,"编码、键值或所属分类不能修改");
        validate(id,data);
        
        mapper.update(id,data,operator);return view(find(id));
    }
    /** 根据parentId检查整棵候选树，移动后子树也不能超过16层。 */
    private void validate(long id,DictCategoryWriteDTO data) {
        Map<Long,Long> parents=new HashMap<>();for(var row:mapper.all()) parents.put(row.id(),row.parentId());
        long candidate=id==0?-1:id;parents.put(candidate,data.parentId());
        for(long node:parents.keySet()) {
            Set<Long> visited=new HashSet<>();long cursor=node;int depth=0;
            while(cursor!=0) {
                if(!visited.add(cursor) || !parents.containsKey(cursor)) throw ManagementException.invalid(SystemResultCodeEnum.INVALID_PARENT,"上级分组无效或存在循环");
                if(++depth>16) throw ManagementException.invalid(SystemResultCodeEnum.TREE_TOO_DEEP,"分组最多16层");
                cursor=parents.get(cursor);
            }
        }
    }
    /** 只允许删除没有下级和分类的分组。 */
    @Override @Transactional public void delete(long id) {
        String operator=currentUser.requireAdmin();find(id);
        if(mapper.all().stream().anyMatch(row->row.parentId()==id))
            throw ManagementException.conflict(SystemResultCodeEnum.DICT_CATEGORY_HAS_CHILDREN,"分组仍有下级节点");
        if(types.all().stream().anyMatch(row->row.categoryId()==id))
            throw ManagementException.conflict(SystemResultCodeEnum.DICT_CATEGORY_IN_USE,"分组仍有关联分类");
        mapper.delete(id,operator);
    }
    /** 先验证完整关系，排序及children都由服务端一次生成。 */
    @Override @Transactional(readOnly=true) public List<DictCategoryVO> tree() {
        currentUser.requireAdmin();var rows=mapper.all();
        for(var row:rows) validate(row.id(),new DictCategoryWriteDTO(row.parentId(),row.dictCategoryName(),row.dictCategoryCode(),row.sort(),row.dictCategoryRemark()));
        Map<Long,List<DictCategoryEntity>> children=new HashMap<>();for(var row:rows)children.computeIfAbsent(row.parentId(),key->new ArrayList<>()).add(row);
        return branch(0,children);
    }
    /** 关系已验证且深度有限，递归生成只读树响应。 */
    private List<DictCategoryVO> branch(long parent,Map<Long,List<DictCategoryEntity>> children) {
        return children.getOrDefault(parent,List.of()).stream().map(row->new DictCategoryVO(row.id(),row.parentId(),row.dictCategoryName(),row.dictCategoryCode(),row.sort(),row.dictCategoryRemark(),row.enterpriseId(),row.organizationId(),row.createBy(),row.updateBy(),row.createTime(),row.updateTime(),branch(row.id(),children))).toList();
    }
}
