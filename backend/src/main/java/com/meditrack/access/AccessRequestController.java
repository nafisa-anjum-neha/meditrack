package com.meditrack.access;

import com.meditrack.access.AccessDtos.AccessRequestDto;
import com.meditrack.access.AccessDtos.CreateAccessRequestRequest;
import com.meditrack.access.AccessDtos.DecideAccessRequestRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/access-requests")
@RequiredArgsConstructor
public class AccessRequestController {

    private final AccessService accessService;

    @PostMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<AccessRequestDto> create(@Valid @RequestBody CreateAccessRequestRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(accessService.request(request));
    }

    @GetMapping
    public List<AccessRequestDto> list(@RequestParam(required = false) AccessRequestStatus status) {
        return accessService.listRequests(status);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('PATIENT')")
    public AccessRequestDto decide(@PathVariable UUID id, @Valid @RequestBody DecideAccessRequestRequest request) {
        return accessService.decide(id, request);
    }
}
