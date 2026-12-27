package com.meditrack.record;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicalRecordVersionRepository extends JpaRepository<MedicalRecordVersion, UUID> {

    List<MedicalRecordVersion> findByRecordIdOrderByVersionDesc(UUID recordId);
}
