package com.meditrack.diagnostic;

import com.meditrack.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "diagnostic_centers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DiagnosticCenter extends BaseEntity {

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "center_name", nullable = false)
    private String centerName;

    @Column(name = "license_number", nullable = false)
    private String licenseNumber;

    @Column(columnDefinition = "text")
    private String description;

    private String address;

    private String city;

    private String phone;
}
