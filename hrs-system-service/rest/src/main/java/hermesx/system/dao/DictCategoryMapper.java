/**
 * @file DictCategoryMapper.java
 * @description Dictionary dao contract for the system service.
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.system.dao;
import hermesx.system.entity.DictCategoryEntity;
import hermesx.system.dto.DictCategoryWriteDTO;
import org.apache.ibatis.annotations.*;
import java.util.*;
/** DictCategory数据访问，SQL由同名XML提供，不访问其他服务数据库。 */
@Mapper
public interface DictCategoryMapper {
    /** 获取未删除记录。 */
    Optional<DictCategoryEntity> find(@Param("id") long id);
    /** 获取未删除记录，分组树及关联校验使用。 */
    List<DictCategoryEntity> all();
    /** 按稳定业务编码读取未删除分组，供分类查询解析范围。 */
    Optional<DictCategoryEntity> findByCode(@Param("code") String code);
    /** 数据库分配主键并返回，参与Spring事务。 */
    long insert(@Param("data") DictCategoryWriteDTO data, @Param("operator") String operator);
    /** 按完整字段更新，空备注可被真正清空。 */
    int update(@Param("id") long id, @Param("data") DictCategoryWriteDTO data, @Param("operator") String operator);
    /** 逻辑删除并维护审计。 */
    int delete(@Param("id") long id,@Param("operator") String operator);
}
