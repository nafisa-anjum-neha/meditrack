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
                Role.ADMIN, VerificationStatus.APPROVED);

        User patient = createUser("patient@meditrack.local", "Patient@123", "Asha", "Patient",
                Role.PATIENT, null);
        patientProfileRepository.save(PatientProfile.builder()
                .userId(patient.getId())
                .dateOfBirth(LocalDate.of(1992, 4, 17))
                .gender(Gender.FEMALE)
                .bloodGroup("O+")
                .address("21 Marine Drive")
                .allergies("Penicillin")
                .medicalHistory("Asthma (controlled)")
                .emergencyContactName("Ravi Patient")
                .emergencyContactPhone("+91-90000-00002")
                .build());

        User doctor = createUser("doctor@meditrack.local", "Doctor@123", "Arjun", "Doctor",
                Role.DOCTOR, VerificationStatus.APPROVED);
        doctorProfileRepository.save(DoctorProfile.builder()
                .userId(doctor.getId())
                .specialization("Cardiology")
                .qualifications("MD, DM (Cardiology)")
                .experienceYears(12)
                .licenseNumber("MED-12345")
                .clinicName("City Heart Clinic")
                .address("14 Link Road")
                .city("Mumbai")
                .consultationFee(new BigDecimal("800.00"))
                .bio("Senior consultant cardiologist with 12 years of experience.")
                .build());

        User center = createUser("center@meditrack.local", "Center@123", "Metro", "Diagnostics",
                Role.CENTER, VerificationStatus.APPROVED);
        centerRepository.save(DiagnosticCenter.builder()
                .userId(center.getId())
                .centerName("Metro Diagnostics")
                .licenseNumber("LAB-67890")
                .description("NABL accredited multi-specialty diagnostic lab.")
                .address("3 Industrial Estate")
                .city("Mumbai")
                .phone("+91-90000-00004")
                .build());

        log.info("Seeded demo users: admin@meditrack.local, patient@meditrack.local, "
                + "doctor@meditrack.local, center@meditrack.local (passwords documented in README)");
    }

    private User createUser(String email, String password, String firstName, String lastName,
                            Role role, VerificationStatus verificationStatus) {
        return userRepository.save(User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .firstName(firstName)
                .lastName(lastName)
                .role(role)
                .status(AccountStatus.ACTIVE)
                .emailVerified(role == Role.PATIENT || role == Role.ADMIN)
                .verificationStatus(verificationStatus)
                .build());
    }
}
