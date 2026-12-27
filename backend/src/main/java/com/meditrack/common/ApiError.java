package com.meditrack.common;

import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;

public record ApiError(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        List<FieldViolation> details) {

    public record FieldViolation(String field, String message) {}

    public static ApiError of(HttpStatus status, String message, String path, List<FieldViolation> details) {
        return new ApiError(Instant.now(), status.value(), status.getReasonPhrase(), message, path, details);
    }
}
