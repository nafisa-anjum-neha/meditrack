package com.meditrack.diagnostic;

import com.meditrack.common.PageResponse;
import com.meditrack.diagnostic.CenterDto.CenterAnalytics;
import com.meditrack.diagnostic.CenterDto.CenterProfileResponse;
import com.meditrack.diagnostic.CenterDto.CenterSummary;
import com.meditrack.diagnostic.CenterDto.CategoryDto;
import com.meditrack.diagnostic.CenterDto.CreateCategoryRequest;
import com.meditrack.diagnostic.CenterDto.CreateSlotsRequest;
import com.meditrack.diagnostic.CenterDto.CreateTestRequest;
import com.meditrack.diagnostic.CenterDto.TestBookingDto;
import com.meditrack.diagnostic.CenterDto.TestDto;
import com.meditrack.diagnostic.CenterDto.UpdateBookingStatusRequest;
import com.meditrack.diagnostic.CenterDto.UpdateCenterProfileRequest;
import com.meditrack.diagnostic.CenterDto.UpdateTestRequest;
import com.meditrack.slot.SlotDto;
import com.meditrack.slot.SlotStatus;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/centers")
@RequiredArgsConstructor
public class CenterController {

    private final CenterService centerService;

    // ---------------------------------------------------------------- browse

    @GetMapping
    public PageResponse<CenterSummary> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String city,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return centerService.list(search, city, page, size);
    }

    @GetMapping("/{id}")
    public CenterSummary detail(@PathVariable UUID id) {
        return centerService.detail(id);
    }

    @GetMapping("/{id}/tests")
    public List<TestDto> publicTests(
            @PathVariable UUID id,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String search) {
        return centerService.publicTests(id, categoryId, search);
    }

    // ---------------------------------------------------------------- own profile

    @GetMapping("/me")
    @PreAuthorize("hasRole('CENTER')")
    public CenterProfileResponse me() {
        return centerService.me();
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('CENTER')")
    public CenterProfileResponse updateMe(@Valid @RequestBody UpdateCenterProfileRequest request) {
        return centerService.updateMe(request);
    }

    // ---------------------------------------------------------------- categories

    @GetMapping("/me/categories")
    @PreAuthorize("hasRole('CENTER')")
    public List<CategoryDto> categories() {
        return centerService.categories();
    }

    @PostMapping("/me/categories")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<CategoryDto> createCategory(@Valid @RequestBody CreateCategoryRequest request) {
        return ResponseEntity.status(201).body(centerService.createCategory(request));
    }

    @DeleteMapping("/me/categories/{id}")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<Void> deleteCategory(@PathVariable UUID id) {
        centerService.deleteCategory(id);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- tests

    @GetMapping("/me/tests")
    @PreAuthorize("hasRole('CENTER')")
    public List<TestDto> myTests(
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String search) {
        return centerService.myTests(categoryId, search);
    }

    @PostMapping("/me/tests")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<TestDto> createTest(@Valid @RequestBody CreateTestRequest request) {
        return ResponseEntity.status(201).body(centerService.createTest(request));
    }

    @PutMapping("/me/tests/{id}")
    @PreAuthorize("hasRole('CENTER')")
    public TestDto updateTest(@PathVariable UUID id, @RequestBody UpdateTestRequest request) {
        return centerService.updateTest(id, request);
    }

    @DeleteMapping("/me/tests/{id}")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<Void> deleteTest(@PathVariable UUID id) {
        centerService.deleteTest(id);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- slots

    @GetMapping("/me/slots")
    @PreAuthorize("hasRole('CENTER')")
    public List<SlotDto> mySlots(
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) SlotStatus status) {
        return centerService.mySlots(date, status);
    }

    @PostMapping("/me/slots")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<List<SlotDto>> createSlots(@Valid @RequestBody CreateSlotsRequest request) {
        return ResponseEntity.status(201).body(centerService.createSlots(request));
    }

    @DeleteMapping("/me/slots/{id}")
    @PreAuthorize("hasRole('CENTER')")
    public ResponseEntity<Void> deleteSlot(@PathVariable UUID id) {
        centerService.deleteSlot(id);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- bookings

    @GetMapping("/me/bookings")
    @PreAuthorize("hasRole('CENTER')")
    public PageResponse<TestBookingDto> bookings(
            @RequestParam(required = false) TestBookingStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return centerService.bookings(status, page, size);
    }

    @PatchMapping("/me/bookings/{id}/status")
    @PreAuthorize("hasRole('CENTER')")
    public TestBookingDto updateBookingStatus(@PathVariable UUID id,
            @Valid @RequestBody UpdateBookingStatusRequest request) {
        return centerService.updateBookingStatus(id, request);
    }

    @PostMapping("/me/bookings/{id}/report")
    @PreAuthorize("hasRole('CENTER')")
    public TestBookingDto uploadReport(@PathVariable UUID id, @RequestParam("file") MultipartFile file) {
        return centerService.uploadReport(id, file);
    }

    // ---------------------------------------------------------------- analytics

    @GetMapping("/me/analytics")
    @PreAuthorize("hasRole('CENTER')")
    public CenterAnalytics analytics() {
        return centerService.analytics();
    }
}
