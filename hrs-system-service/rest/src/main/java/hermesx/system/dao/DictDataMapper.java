/**
 * @file DictDataMapper.java
 * @description Dictionary dao contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dao;
import hermesx.system.entity.DictDataEntity;
import hermesx.system.dto.DictDataWriteDTO;
import org.apache.ibatis.annotations.*;
import java.util.*;
/** DictData数据访问，SQL由同名XML提供，不访问其他服务数据库。 */
@Mapper
public interface DictDataMapper {
    /** 获取未删除记录。 */
    Optional<DictDataEntity> find(@Param("id") long id);
    /** 获取这些分类下启用且未删除的选项，按 sort、id 排序。 */
    List<DictDataEntity> enabledForTypes(@Param("typeIds") List<Long> typeIds);
    boolean hasData(@Param("typeId") long typeId);
    /** 分类和选项都必须启用且未删除。 */
    boolean hasEnabledValue(@Param("code") String code,@Param("value") String value);
    /** 数据库分配主键并返回，参与Spring事务。 */
    long insert(@Param("data") DictDataWriteDTO data, @Param("operator") String operator);
    /** 按完整字段更新，空备注可被真正清空。 */
    int update(@Param("id") long id, @Param("data") DictDataWriteDTO data, @Param("operator") String operator);
    /** 逻辑删除并维护审计。 */
    int delete(@Param("id") long id,@Param("operator") String operator);
    /** 白名单条件计数。 */
    long count(@Param("filters") Map<String,Object> filters);
    /** 数据库分页，不能在客户端二次切片。 */
    List<DictDataEntity> page(@Param("filters") Map<String,Object> filters,@Param("offset") long offset,@Param("size") int size);
    /** 同一分类切换默认值时维护旧值审计。 */
    int clearDefault(@Param("typeId") long typeId,@Param("operator") String operator);
    /** 删除保护只检查已接入的组织性质/类型引用。 */
    long references(@Param("code") String code,@Param("value") String value);
}
