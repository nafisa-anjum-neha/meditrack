package com.meditrack.diagnostic;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiagnosticCenterRepository extends JpaRepository<DiagnosticCenter, UUID> {

    Optional<DiagnosticCenter> findByUserId(UUID userId);
}
