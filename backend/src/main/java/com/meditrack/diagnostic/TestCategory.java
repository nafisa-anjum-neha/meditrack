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
@Table(name = "test_categories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TestCategory extends BaseEntity {

    @Column(name = "center_id", nullable = false)
    private UUID centerId;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "text")
    private String description;
}
