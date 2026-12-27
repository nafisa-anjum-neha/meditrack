package com.meditrack.diagnostic;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DiagnosticTestRepository extends JpaRepository<DiagnosticTest, UUID> {

    @Query("""
            select t from DiagnosticTest t
            where t.centerId = :centerId
              and (:includeInactive = true or t.active = true)
              and (:categoryId is null or t.categoryId = :categoryId)
              and (:search is null
                   or lower(t.name) like lower(concat('%', cast(:search as string), '%'))
                   or lower(t.code) like lower(concat('%', cast(:search as string), '%')))
            order by t.name
            """)
    List<DiagnosticTest> search(
            @Param("centerId") UUID centerId,
            @Param("includeInactive") boolean includeInactive,
            @Param("categoryId") UUID categoryId,
            @Param("search") String search);

    long countByCenterId(UUID centerId);

    long countByCenterIdAndCategoryId(UUID centerId, UUID categoryId);

    @Query("select coalesce(sum(t.price), 0) from DiagnosticTest t where t.centerId = :centerId")
    BigDecimal sumPriceByCenterId(@Param("centerId") UUID centerId);
}
