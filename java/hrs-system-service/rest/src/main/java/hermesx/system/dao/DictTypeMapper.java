/**
 * @file DictTypeMapper.java
 * @description Dictionary dao contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dao;
import hermesx.system.entity.DictTypeEntity;
import hermesx.system.dto.DictTypeWriteDTO;
import org.apache.ibatis.annotations.*;
import java.util.*;
/** DictType数据访问，SQL由同名XML提供，不访问其他服务数据库。 */
@Mapper
public interface DictTypeMapper {
    /** 获取未删除记录。 */
    Optional<DictTypeEntity> find(@Param("id") long id);
    /** 获取未删除记录，分组树及关联校验使用。 */
    List<DictTypeEntity> all();
    /** 按完整编码精确查找未删除分类。 */
    List<DictTypeEntity> findByCodes(@Param("codes") List<String> codes);
    /** 数据库分配主键并返回，参与Spring事务。 */
    long insert(@Param("data") DictTypeWriteDTO data, @Param("operator") String operator);
    /** 按完整字段更新，空备注可被真正清空。 */
    int update(@Param("id") long id, @Param("data") DictTypeWriteDTO data, @Param("operator") String operator);
    /** 逻辑删除并维护审计。 */
    int delete(@Param("id") long id,@Param("operator") String operator);
    /** 白名单条件计数。 */
    long count(@Param("filters") Map<String,Object> filters);
    /** 数据库分页，不能在客户端二次切片。 */
    List<DictTypeEntity> page(@Param("filters") Map<String,Object> filters,@Param("offset") long offset,@Param("size") int size);
}
