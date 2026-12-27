package com.meditrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.meditrack.config.AppProperties;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private final JwtService service = new JwtService(props("test-secret-key-that-is-long-enough-for-hs256"));

    private static AppProperties props(String secret) {
        return new AppProperties(
                "http://localhost:5173",
                new AppProperties.Jwt(secret, 15, 7),
                new AppProperties.Storage("http://localhost:9000", "k", "s", "b", 10, 1024),
                new AppProperties.Email(false, "from@test.dev"),
                new AppProperties.RateLimit(false),
                new AppProperties.Seed(false),
                new AppProperties.Appointment("UTC"));
    }

    private static User user() {
        User u = User.builder()
                .email("jwt@test.dev")
                .passwordHash("hash")
                .firstName("Jwt")
                .lastName("Test")
                .role(Role.DOCTOR)
                .status(AccountStatus.ACTIVE)
                .emailVerified(true)
                .build();
        u.setId(UUID.randomUUID());
        return u;
    }

    @Test
    void generatesAndParsesRoundTrip() {
        User u = user();
        String token = service.generateAccessToken(u);

        JwtService.JwtClaims claims = service.parse(token);
        assertThat(claims.userId()).isEqualTo(u.getId());
        assertThat(claims.email()).isEqualTo("jwt@test.dev");
        assertThat(claims.role()).isEqualTo(Role.DOCTOR);
        assertThat(claims.status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(claims.expiresAt()).isAfter(Instant.now());
    }

    @Test
    void rejectsTamperedToken() {
        String token = service.generateAccessToken(user());
        String tampered = token.substring(0, token.length() - 3) + "abc";
        assertThatThrownBy(() -> service.parse(tampered)).isInstanceOf(Exception.class);
    }

    @Test
    void rejectsTokenSignedWithDifferentSecret() {
        JwtService other = new JwtService(props("a-completely-different-secret-key-for-signing-1234"));
        String token = other.generateAccessToken(user());
        assertThatThrownBy(() -> service.parse(token)).isInstanceOf(Exception.class);
    }
}
