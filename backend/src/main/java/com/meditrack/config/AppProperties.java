package com.meditrack.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized application configuration ({@code app.*} in application.yml).
 * Registered via {@link EnableAppProperties} so Spring Boot can apply
 * constructor binding to this record.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String frontendUrl,
        Jwt jwt,
        Storage storage,
        Email email,
        RateLimit rateLimit,
        Seed seed,
        Appointment appointment) {

    public record Jwt(String secret, long accessTtlMinutes, long refreshTtlDays) {}

    public record Storage(
            String endpoint,
            String accessKey,
            String secretKey,
            String bucket,
            long presignTtlMinutes,
            long maxFileSizeBytes) {}

    public record Email(boolean enabled, String from) {}

    public record RateLimit(boolean enabled) {}

    public record Seed(boolean enabled) {}

    public record Appointment(String timeZone) {}
}
