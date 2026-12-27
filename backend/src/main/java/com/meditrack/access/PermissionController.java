package com.meditrack.access;

import com.meditrack.access.AccessDtos.PermissionDto;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/permissions")
@RequiredArgsConstructor
public class PermissionController {

    private final AccessService accessService;

    /** Permissions granted by the current patient. */
    @GetMapping
    @PreAuthorize("hasRole('PATIENT')")
    public List<PermissionDto> listMine() {
        return accessService.listOwnPermissions();
    }

    /** Permissions held by the current doctor (patients they can access). */
    @GetMapping("/held")
    @PreAuthorize("hasRole('DOCTOR')")
    public List<PermissionDto> listHeld() {
        return accessService.listDoctorPermissions();
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<Void> revoke(@PathVariable UUID id) {
        accessService.revoke(id);
        return ResponseEntity.noContent().build();
    }
}
