package com.meditrack.user;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    long countByRole(Role role);

    long countByRoleAndVerificationStatus(Role role, VerificationStatus status);

    long countByStatus(AccountStatus status);

    java.util.List<User> findByVerificationStatus(VerificationStatus status);

    long countByVerificationStatus(VerificationStatus status);

    @Query("""
            select u from User u
            where u.role <> com.meditrack.user.Role.PATIENT
              and u.role <> com.meditrack.user.Role.ADMIN
              and (:role is null or u.role = :role)
              and (:status is null or u.verificationStatus = :status)
            order by u.createdAt asc
            """)
    java.util.List<User> searchVerifications(@Param("role") Role role,
                                             @Param("status") VerificationStatus status);

    @Query("""
            select u from User u
            where (:search is null
                   or lower(u.email) like lower(concat('%', cast(:search as string), '%'))
                   or lower(u.firstName) like lower(concat('%', cast(:search as string), '%'))
                   or lower(u.lastName) like lower(concat('%', cast(:search as string), '%')))
              and (:status is null or u.status = :status)
              and (:role is null or u.role = :role)
            order by u.createdAt desc
            """)
    Page<User> adminSearch(@Param("search") String search,
                           @Param("status") AccountStatus status,
                           @Param("role") Role role,
                           Pageable pageable);
}
