package com.meditrack.diagnostic;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestCategoryRepository extends JpaRepository<TestCategory, UUID> {

    List<TestCategory> findByCenterIdOrderByNameAsc(UUID centerId);

    boolean existsByCenterIdAndNameIgnoreCase(UUID centerId, String name);

    long countByCenterId(UUID centerId);

    long countByCenterIdAndNameIgnoreCase(UUID centerId, String name);
}
