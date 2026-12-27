package com.meditrack.config;

import com.meditrack.diagnostic.DiagnosticCenter;
import com.meditrack.diagnostic.DiagnosticCenterRepository;
import com.meditrack.doctor.DoctorProfile;
import com.meditrack.doctor.DoctorProfileRepository;
import com.meditrack.patient.Gender;
import com.meditrack.patient.PatientProfile;
import com.meditrack.patient.PatientProfileRepository;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds demo accounts on first boot when {@code app.seed.enabled=true}
 * (default in application.yml; disabled in tests).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final AppProperties properties;
    private final UserRepository userRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final DiagnosticCenterRepository centerRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        if (!properties.seed().enabled()) {
            return;
        }
        if (userRepository.existsByEmail("admin@meditrack.local")) {
            log.info("Seed data already present, skipping");
            return;
        }

        User admin = createUser("admin@meditrack.local", "Admin@123", "Platform", "Admin",
                Role.ADMIN, VerificationStatus.APPROVED, null);

        User patient = createUser("patient@meditrack.local", "Patient@123", "Ayesha", "Rahman",
                Role.PATIENT, null, "+8801712345678");
        patientProfileRepository.save(PatientProfile.builder()
                .userId(patient.getId())
                .dateOfBirth(LocalDate.of(1992, 4, 17))
                .gender(Gender.FEMALE)
                .bloodGroup("O+")
                .address("House 12, Road 5, Dhanmondi, Dhaka 1205")
                .allergies("Penicillin")
                .medicalHistory("Asthma (controlled)")
                .emergencyContactName("Tanvir Rahman")
                .emergencyContactPhone("+8801812345678")
                .build());

        User doctor = createUser("doctor@meditrack.local", "Doctor@123", "Arif", "Hossain",
                Role.DOCTOR, VerificationStatus.APPROVED, "+8801912345678");
        doctorProfileRepository.save(DoctorProfile.builder()
                .userId(doctor.getId())
                .specialization("Cardiology")
                .qualifications("MBBS, MD (Cardiology), BSMMU")
                .experienceYears(12)
                .licenseNumber("BMDC A-12345")
                .clinicName("City Heart Clinic, Uttara")
                .address("House 8, Road 13, Sector 6, Uttara, Dhaka")
                .city("Dhaka")
                .consultationFee(new BigDecimal("1500.00"))
                .bio("Senior consultant cardiologist with 12 years of experience in Dhaka.")
                .build());

        User center = createUser("center@meditrack.local", "Center@123", "Metro", "Diagnostics",
                Role.CENTER, VerificationStatus.APPROVED, "+8801700000004");
        centerRepository.save(DiagnosticCenter.builder()
                .userId(center.getId())
                .centerName("Metro Diagnostics")
                .licenseNumber("LAB-2024-67890")
                .description("Accredited multi-specialty diagnostic laboratory in Dhaka.")
                .address("Plot 3, Mirpur Road, Dhaka 1207")
                .city("Dhaka")
                .phone("+8801700000004")
                .build());

        log.info("Seeded demo users: admin@meditrack.local, patient@meditrack.local, "
                + "doctor@meditrack.local, center@meditrack.local (passwords documented in README)");
    }

    private User createUser(String email, String password, String firstName, String lastName,
                            Role role, VerificationStatus verificationStatus, String phone) {
        return userRepository.save(User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .firstName(firstName)
                .lastName(lastName)
                .phone(phone)
                .role(role)
                .status(AccountStatus.ACTIVE)
                .emailVerified(role == Role.PATIENT || role == Role.ADMIN)
                .verificationStatus(verificationStatus)
                .build());
    }
}
