package com.meditrack.diagnostic;

import com.meditrack.common.PageResponse;
import com.meditrack.diagnostic.CenterDto.CreateTestBookingRequest;
import com.meditrack.diagnostic.CenterDto.TestBookingDto;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/test-bookings")
@RequiredArgsConstructor
public class TestBookingController {

    private final TestBookingService testBookingService;

    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<TestBookingDto> create(@Valid @RequestBody CreateTestBookingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(testBookingService.create(request));
    }

    @GetMapping
    public PageResponse<TestBookingDto> list(
            @RequestParam(required = false) TestBookingStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return testBookingService.list(status, page, size);
    }

    @GetMapping("/{id}")
    public TestBookingDto get(@PathVariable UUID id) {
        return testBookingService.get(id);
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasRole('PATIENT')")
    public TestBookingDto cancel(@PathVariable UUID id) {
        return testBookingService.cancel(id);
    }
}
