package com.meditrack.diagnostic;

import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.diagnostic.CenterDto.CenterAnalytics;
import com.meditrack.diagnostic.CenterDto.CenterProfileResponse;
import com.meditrack.diagnostic.CenterDto.CenterSummary;
import com.meditrack.diagnostic.CenterDto.CategoryDto;
import com.meditrack.diagnostic.CenterDto.CreateCategoryRequest;
import com.meditrack.diagnostic.CenterDto.CreateSlotsRequest;
import com.meditrack.diagnostic.CenterDto.CreateTestRequest;
import com.meditrack.diagnostic.CenterDto.MonthPoint;
import com.meditrack.diagnostic.CenterDto.TestBookingDto;
import com.meditrack.diagnostic.CenterDto.TestDto;
import com.meditrack.diagnostic.CenterDto.TopTest;
import com.meditrack.diagnostic.CenterDto.UpdateBookingStatusRequest;
import com.meditrack.diagnostic.CenterDto.UpdateCenterProfileRequest;
import com.meditrack.diagnostic.CenterDto.UpdateTestRequest;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.slot.SlotDto;
import com.meditrack.slot.SlotOwnerType;
import com.meditrack.slot.SlotService;
import com.meditrack.slot.SlotStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class CenterService {

    private final DiagnosticCenterRepository centerRepository;
    private final TestCategoryRepository categoryRepository;
    private final DiagnosticTestRepository testRepository;
    private final TestBookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final SlotService slotService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ---------------------------------------------------------------- browse

    @Transactional(readOnly = true)
    public PageResponse<CenterSummary> list(String search, String city, int page, int size) {
        // Simple in-memory filter over approved centers (small directory).
        String s = search == null ? null : search.trim().toLowerCase();
        String c = city == null ? null : city.trim().toLowerCase();
        List<CenterSummary> all = centerRepository.findAll().stream()
                .filter(center -> isApproved(center.getUserId()))
                .map(this::toSummary)
                .filter(summary -> s == null
                        || summary.centerName().toLowerCase().contains(s)
                        || (summary.city() != null && summary.city().toLowerCase().contains(s))
                        || (summary.description() != null && summary.description().toLowerCase().contains(s)))
                .filter(summary -> c == null
                        || (summary.city() != null && summary.city().toLowerCase().equals(c)))
                .sorted(java.util.Comparator.comparing(CenterSummary::centerName))
                .toList();
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);
        int fromIndex = Math.min(safePage * safeSize, all.size());
        int toIndex = Math.min(fromIndex + safeSize, all.size());
        List<CenterSummary> slice = all.subList(fromIndex, toIndex);
        int totalPages = (int) Math.ceil(all.size() / (double) safeSize);
        return new PageResponse<>(slice, safePage, safeSize, all.size(), totalPages, toIndex >= all.size());
    }

    @Transactional(readOnly = true)
    public CenterSummary detail(UUID id) {
        DiagnosticCenter center = requireApproved(id);
        return toSummary(center);
    }

    @Transactional(readOnly = true)
    public List<TestDto> publicTests(UUID centerId, UUID categoryId, String search) {
        requireApproved(centerId);
        String s = search == null || search.isBlank() ? null : search.trim();
        return testRepository.search(centerId, false, categoryId, s).stream()
                .map(t -> toTestDto(t, centerId)).toList();
    }

    // ---------------------------------------------------------------- own profile

    @Transactional(readOnly = true)
    public CenterProfileResponse me() {
        return toProfileResponse(requireOwn());
    }

    @Transactional
    public CenterProfileResponse updateMe(UpdateCenterProfileRequest request) {
        DiagnosticCenter center = requireOwn();
        center.setCenterName(request.centerName().trim());
        center.setLicenseNumber(request.licenseNumber().trim());
        if (request.phone() != null) {
            center.setPhone(request.phone());
        }
        if (request.address() != null) {
            center.setAddress(request.address());
        }
        if (request.city() != null) {
            center.setCity(request.city());
        }
        if (request.description() != null) {
            center.setDescription(request.description());
        }
        auditService.record("CENTER.PROFILE_UPDATED", "DiagnosticCenter", center.getId().toString(), null);
        return toProfileResponse(center);
    }

    // ---------------------------------------------------------------- categories

    @Transactional(readOnly = true)
    public List<CategoryDto> categories() {
        return categoryRepository.findByCenterIdOrderByNameAsc(requireOwn().getId()).stream()
                .map(c -> new CategoryDto(c.getId(), c.getName(), c.getDescription()))
                .toList();
    }

    @Transactional
    public CategoryDto createCategory(CreateCategoryRequest request) {
        DiagnosticCenter center = requireOwn();
        if (categoryRepository.existsByCenterIdAndNameIgnoreCase(center.getId(), request.name().trim())) {
            throw ApiException.conflict("A category with this name already exists");
        }
        TestCategory category = TestCategory.builder()
                .centerId(center.getId())
                .name(request.name().trim())
                .description(request.description())
                .build();
        categoryRepository.save(category);
        auditService.record("CENTER.CATEGORY_CREATED", "TestCategory", category.getId().toString(), null);
        return new CategoryDto(category.getId(), category.getName(), category.getDescription());
    }

    @Transactional
    public void deleteCategory(UUID id) {
        DiagnosticCenter center = requireOwn();
        TestCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Category not found"));
        if (!category.getCenterId().equals(center.getId())) {
            throw ApiException.forbidden("This category belongs to another center");
        }
        if (testRepository.countByCenterIdAndCategoryId(center.getId(), id) > 0) {
            throw ApiException.conflict("Category still contains tests");
        }
        categoryRepository.delete(category);
    }

    // ---------------------------------------------------------------- tests

    @Transactional(readOnly = true)
    public List<TestDto> myTests(UUID categoryId, String search) {
        DiagnosticCenter center = requireOwn();
        String s = search == null || search.isBlank() ? null : search.trim();
        return testRepository.search(center.getId(), true, categoryId, s).stream()
                .map(t -> toTestDto(t, center.getId())).toList();
    }

    @Transactional
    public TestDto createTest(CreateTestRequest request) {
        DiagnosticCenter center = requireOwn();
        TestCategory category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> ApiException.notFound("Category not found"));
        if (!category.getCenterId().equals(center.getId())) {
            throw ApiException.forbidden("Category belongs to another center");
        }
        DiagnosticTest test = DiagnosticTest.builder()
                .centerId(center.getId())
                .categoryId(category.getId())
                .name(request.name().trim())
                .code(request.code())
                .price(request.price())
                .durationMinutes(request.durationMinutes())
                .preparationInstructions(request.preparationInstructions())
                .active(true)
                .build();
        testRepository.save(test);
        auditService.record("CENTER.TEST_CREATED", "DiagnosticTest", test.getId().toString(), test.getName());
        return toTestDto(test, center.getId());
    }

    @Transactional
    public TestDto updateTest(UUID id, UpdateTestRequest request) {
        DiagnosticCenter center = requireOwn();
        DiagnosticTest test = requireOwnTest(id, center.getId());
        if (request.categoryId() != null) {
            TestCategory category = categoryRepository.findById(request.categoryId())
                    .orElseThrow(() -> ApiException.notFound("Category not found"));
            if (!category.getCenterId().equals(center.getId())) {
                throw ApiException.forbidden("Category belongs to another center");
            }
            test.setCategoryId(category.getId());
        }
        if (request.name() != null) {
            test.setName(request.name().trim());
        }
        if (request.code() != null) {
            test.setCode(request.code());
        }
        if (request.price() != null) {
            test.setPrice(request.price());
        }
        if (request.durationMinutes() != null) {
            test.setDurationMinutes(request.durationMinutes());
        }
        if (request.preparationInstructions() != null) {
            test.setPreparationInstructions(request.preparationInstructions());
        }
        if (request.active() != null) {
            test.setActive(request.active());
        }
        return toTestDto(test, center.getId());
    }

    @Transactional
    public void deleteTest(UUID id) {
        DiagnosticCenter center = requireOwn();
        DiagnosticTest test = requireOwnTest(id, center.getId());
        if (bookingRepository.countByTestId(id) > 0) {
            // Bookings reference the test: deactivate instead of deleting.
            test.setActive(false);
            return;
        }
        testRepository.delete(test);
    }

    // ---------------------------------------------------------------- slots

    @Transactional(readOnly = true)
    public List<SlotDto> mySlots(java.time.LocalDate date, SlotStatus status) {
        DiagnosticCenter center = requireOwn();
        ZoneId zone = ZoneId.of("Asia/Dhaka");
        java.time.Instant from;
        java.time.Instant to;
        if (date != null) {
            from = date.atStartOfDay(zone).toInstant();
            to = date.plusDays(1).atStartOfDay(zone).toInstant();
        } else {
            from = java.time.Instant.now();
            to = from.plus(30, java.time.temporal.ChronoUnit.DAYS);
        }
        return slotService.listSlots(center.getUserId(), SlotOwnerType.CENTER, from, to, status);
    }

    @Transactional
    public List<SlotDto> createSlots(CreateSlotsRequest request) {
        DiagnosticCenter center = requireOwn();
        return slotService.createSlots(center.getUserId(), SlotOwnerType.CENTER, request.date(), request.startTime(),
                request.endTime(), request.slotMinutes());
    }

    @Transactional
    public void deleteSlot(UUID slotId) {
        slotService.deleteSlot(requireOwn().getUserId(), SlotOwnerType.CENTER, slotId);
    }

    // ---------------------------------------------------------------- bookings

    @Transactional(readOnly = true)
    public PageResponse<TestBookingDto> bookings(TestBookingStatus status, int page, int size) {
        DiagnosticCenter center = requireOwn();
        var result = bookingRepository.search(null, center.getId(), status,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        return PageResponse.from(result, b -> toBookingDto(b, names));
    }

    @Transactional
    public TestBookingDto updateBookingStatus(UUID id, UpdateBookingStatusRequest request) {
        DiagnosticCenter center = requireOwn();
        TestBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Booking not found"));
        if (!booking.getCenterId().equals(center.getId())) {
            throw ApiException.forbidden("This booking belongs to another center");
        }
        TestBookingStatus target = request.status();
        TestBookingStatus current = booking.getStatus();
        boolean validTransition = switch (current) {
            case BOOKED -> target == TestBookingStatus.SAMPLE_COLLECTED
                    || target == TestBookingStatus.REJECTED
                    || target == TestBookingStatus.CANCELLED;
            case SAMPLE_COLLECTED -> target == TestBookingStatus.REPORT_READY
                    || target == TestBookingStatus.REJECTED;
            case REPORT_READY -> target == TestBookingStatus.COMPLETED;
            default -> false;
        };
        if (!validTransition) {
            throw ApiException.conflict("Cannot move booking from " + current + " to " + target);
        }
        booking.setStatus(target);

        notificationService.notify(booking.getPatientId(), NotificationType.TEST_BOOKED,
                "Test booking update",
                "Your booking for " + testNameOf(booking) + " is now " + label(target) + ".",
                "/app/test-bookings");
        auditService.record("CENTER.BOOKING_STATUS", "TestBooking", id.toString(), target.name());
        return toBookingDto(booking, new HashMap<>());
    }

    @Transactional
    public TestBookingDto uploadReport(UUID id, MultipartFile file) {
        DiagnosticCenter center = requireOwn();
        TestBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Booking not found"));
        if (!booking.getCenterId().equals(center.getId())) {
            throw ApiException.forbidden("This booking belongs to another center");
        }
        if (booking.getStatus() == TestBookingStatus.CANCELLED
                || booking.getStatus() == TestBookingStatus.REJECTED) {
            throw ApiException.conflict("Booking is " + booking.getStatus());
        }
        ValidatedUpload upload = validateReport(file);
        String objectKey = "reports/" + center.getUserId() + "/" + UUID.randomUUID() + "." + upload.extension();
        try (java.io.InputStream in = file.getInputStream()) {
            reportStorage.upload(objectKey, in, upload.size(), upload.contentType());
        } catch (java.io.IOException ex) {
            throw ApiException.badRequest("Could not read the uploaded report");
        }
        booking.setReportObjectKey(objectKey);
        booking.setReportFileName(upload.name());
        booking.setReportContentType(upload.contentType());
        booking.setReportSize(upload.size());
        booking.setStatus(TestBookingStatus.REPORT_READY);

        notificationService.notify(booking.getPatientId(), NotificationType.REPORT_READY,
                "Your report is ready",
                "The report for " + testNameOf(booking) + " has been uploaded and is available in your records.",
                "/app/test-bookings");
        auditService.record("CENTER.REPORT_UPLOADED", "TestBooking", id.toString(), upload.name());
        return toBookingDto(booking, new HashMap<>());
    }

    // ---------------------------------------------------------------- analytics

    @Transactional(readOnly = true)
    public CenterAnalytics analytics() {
        DiagnosticCenter center = requireOwn();
        UUID centerId = center.getId();

        long totalBookings = bookingRepository.countByCenterId(centerId);
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (TestBookingStatus status : TestBookingStatus.values()) {
            byStatus.put(status.name(), bookingRepository.countByCenterIdAndStatus(centerId, status));
        }
        BigDecimal revenue = bookingRepository.revenueByCenterId(centerId);

        Map<UUID, DiagnosticTest> testsById = testRepository.search(centerId, true, null, null).stream()
                .collect(Collectors.toMap(DiagnosticTest::getId, t -> t, (a, b) -> a));

        ZoneId zone = ZoneId.of("Asia/Dhaka");
        YearMonth current = YearMonth.now(zone);
        Map<YearMonth, long[]> monthly = new LinkedHashMap<>(); // [bookings, revenue cents]
        for (int i = 5; i >= 0; i--) {
            monthly.put(current.minusMonths(i), new long[] {0, 0});
        }
        Map<UUID, Long> testCounts = new HashMap<>();
        for (TestBooking booking : bookingRepository.findAllActive()) {
            YearMonth month = YearMonth.from(booking.getCreatedAt().atZone(zone));
            long[] bucket = monthly.get(month);
            if (bucket != null) {
                bucket[0]++;
                DiagnosticTest test = testsById.get(booking.getTestId());
                if (test != null) {
                    bucket[1] += test.getPrice().multiply(BigDecimal.valueOf(100)).longValue();
                }
            }
            testCounts.merge(booking.getTestId(), 1L, Long::sum);
        }
        List<MonthPoint> monthSeries = monthly.entrySet().stream()
                .map(e -> new MonthPoint(e.getKey().toString(), e.getValue()[0],
                        BigDecimal.valueOf(e.getValue()[1]).divide(BigDecimal.valueOf(100))))
                .toList();

        List<TopTest> topTests = testCounts.entrySet().stream()
                .sorted(Map.Entry.<UUID, Long>comparingByValue().reversed())
                .limit(5)
                .map(e -> new TopTest(
                        testsById.containsKey(e.getKey()) ? testsById.get(e.getKey()).getName() : "Unknown test",
                        e.getValue()))
                .toList();

        return new CenterAnalytics(totalBookings, byStatus, revenue, monthSeries, topTests);
    }

    // ---------------------------------------------------------------- helpers

    private DiagnosticCenter requireOwn() {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.CENTER) {
            throw ApiException.forbidden("Only diagnostic center accounts can manage a center");
        }
        return centerRepository.findByUserId(caller.id())
                .orElseThrow(() -> ApiException.notFound("Center profile not found"));
    }

    private DiagnosticCenter requireApproved(UUID id) {
        DiagnosticCenter center = centerRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Center not found"));
        if (!isApproved(center.getUserId())) {
            throw ApiException.notFound("Center not found");
        }
        return center;
    }

    private boolean isApproved(UUID userId) {
        return userRepository.findById(userId)
                .filter(u -> u.getRole() == Role.CENTER)
                .filter(u -> u.getStatus() == com.meditrack.user.AccountStatus.ACTIVE)
                .map(u -> u.getVerificationStatus() == VerificationStatus.APPROVED)
                .orElse(false);
    }

    private DiagnosticTest requireOwnTest(UUID id, UUID centerId) {
        DiagnosticTest test = testRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Test not found"));
        if (!test.getCenterId().equals(centerId)) {
            throw ApiException.forbidden("This test belongs to another center");
        }
        return test;
    }

    private CenterSummary toSummary(DiagnosticCenter center) {
        return new CenterSummary(center.getId(), center.getCenterName(), center.getCity(), center.getAddress(),
                center.getPhone(), center.getDescription());
    }

    private CenterProfileResponse toProfileResponse(DiagnosticCenter center) {
        User user = userRepository.findById(center.getUserId()).orElseThrow();
        return new CenterProfileResponse(user.getId(), user.getEmail(), center.getCenterName(),
                center.getLicenseNumber(), user.getPhone(), center.getAddress(), center.getCity(),
                center.getDescription(), user.getVerificationStatus(), user.isEmailVerified());
    }

    private TestDto toTestDto(DiagnosticTest test, UUID centerId) {
        String categoryName = test.getCategoryId() == null ? null
                : categoryRepository.findById(test.getCategoryId()).map(TestCategory::getName).orElse(null);
        return new TestDto(test.getId(), centerId, test.getCategoryId(), categoryName, test.getName(),
                test.getCode(), test.getPrice(), test.getDurationMinutes(), test.getPreparationInstructions(),
                test.isActive());
    }

    private TestBookingDto toBookingDto(TestBooking b, Map<UUID, String> nameCache) {
        String patientName = nameCache.computeIfAbsent(b.getPatientId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown patient"));
        String centerName = centerRepository.findById(b.getCenterId())
                .map(DiagnosticCenter::getCenterName).orElse("Unknown center");
        DiagnosticTest test = testRepository.findById(b.getTestId()).orElse(null);
        String testName = test != null ? test.getName() : "Unknown test";
        BigDecimal price = test != null ? test.getPrice() : BigDecimal.ZERO;
        return new TestBookingDto(
                b.getId(), b.getPatientId(), patientName, b.getCenterId(), centerName, b.getTestId(), testName,
                price, b.getSlot().getId(), b.getSlot().getStartTime(), b.getSlot().getEndTime(),
                b.getStatus().name(), b.getNotes(), b.getReportObjectKey() != null, b.getCreatedAt());
    }

    private String label(TestBookingStatus status) {
        return status.name().toLowerCase().replace('_', ' ');
    }

    // ---- report validation + storage (kept local to avoid controller coupling)

    private record ValidatedUpload(String name, String extension, String contentType, long size) {}

    private ValidatedUpload validateReport(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("A report file is required");
        }
        if (file.getSize() > 25L * 1024 * 1024) {
            throw ApiException.badRequest("File exceeds the 25 MB limit");
        }
        String name = file.getOriginalFilename() == null ? "report" : file.getOriginalFilename();
        String ext = name.contains(".")
                ? name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT)
                : "";
        if (!List.of("pdf", "png", "jpg", "jpeg", "webp").contains(ext)) {
            throw ApiException.badRequest("Report must be a PDF or image file");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType();
        return new ValidatedUpload(name, ext, contentType, file.getSize());
    }

    private void storageUpload(String objectKey, java.io.InputStream in, long size, String contentType) {
        reportStorage.upload(objectKey, in, size, contentType);
    }

    private String testNameOf(TestBooking booking) {
        return testRepository.findById(booking.getTestId())
                .map(DiagnosticTest::getName)
                .orElse("this test");
    }

    private final com.meditrack.record.StorageService reportStorage;
}
