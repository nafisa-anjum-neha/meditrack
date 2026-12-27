package com.meditrack.security;

import com.meditrack.common.ApiError;
import com.meditrack.config.AppProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

/**
 * Redis fixed-window rate limiter applied to the sensitive authentication
 * endpoints. Fails open if Redis is unavailable so that a cache outage never
 * blocks legitimate logins.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int WINDOW_SECONDS = 60;
    private static final int AUTH_LIMIT = 5;
    private static final int REFRESH_LIMIT = 30;

    private final AppProperties properties;
    private final StringRedisTemplate redis;
    /** Self-contained Jackson 3 mapper (handles java.time; Boot 4 exposes no Jackson 2 ObjectMapper bean). */
    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!properties.rateLimit().enabled()) {
            return true;
        }
        String path = request.getRequestURI();
        if (!"POST".equals(request.getMethod())) {
            return true;
        }
        return !(path.startsWith("/api/auth/login")
                || path.startsWith("/api/auth/register")
                || path.startsWith("/api/auth/forgot-password")
                || path.startsWith("/api/auth/refresh"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String key = "ratelimit:" + request.getRequestURI() + ":" + request.getRemoteAddr();
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redis.expire(key, java.time.Duration.ofSeconds(WINDOW_SECONDS));
            }
            int limit = request.getRequestURI().contains("refresh") ? REFRESH_LIMIT : AUTH_LIMIT;
            if (count != null && count > limit) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(WINDOW_SECONDS));
                objectMapper.writeValue(response.getOutputStream(), ApiError.of(
                        HttpStatus.TOO_MANY_REQUESTS, "Too many requests, please try again later",
                        request.getRequestURI(), null));
                return;
            }
        } catch (Exception ex) {
            log.warn("Rate limiter unavailable, allowing request: {}", ex.getMessage());
        }
        chain.doFilter(request, response);
    }
}
