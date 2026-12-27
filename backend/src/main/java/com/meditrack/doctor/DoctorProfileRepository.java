package com.meditrack.doctor;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DoctorProfileRepository extends JpaRepository<DoctorProfile, UUID> {

    Optional<DoctorProfile> findByUserId(UUID userId);

    @Query("""
            select new com.meditrack.doctor.DoctorSearchRow(d, u.firstName, u.lastName)
            from DoctorProfile d join User u on u.id = d.userId
            where u.status = com.meditrack.user.AccountStatus.ACTIVE
              and u.verificationStatus = com.meditrack.user.VerificationStatus.APPROVED
              and (:search is null
                   or lower(d.specialization) like lower(concat('%', cast(:search as string), '%'))
                   or lower(u.firstName) like lower(concat('%', cast(:search as string), '%'))
                   or lower(u.lastName) like lower(concat('%', cast(:search as string), '%'))
                   or lower(d.clinicName) like lower(concat('%', cast(:search as string), '%')))
              and (:specialization is null or lower(d.specialization) = lower(cast(:specialization as string)))
              and (:city is null or lower(d.city) = lower(cast(:city as string)))
            order by d.specialization, u.lastName
            """)
    Page<DoctorSearchRow> search(
            @Param("search") String search,
            @Param("specialization") String specialization,
            @Param("city") String city,
            Pageable pageable);

    @Query("""
            select distinct d.specialization
            from DoctorProfile d join User u on u.id = d.userId
            where u.status = com.meditrack.user.AccountStatus.ACTIVE
              and u.verificationStatus = com.meditrack.user.VerificationStatus.APPROVED
            order by d.specialization
            """)
    List<String> findApprovedSpecializations();
}
