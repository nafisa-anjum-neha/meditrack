package com.meditrack.auth;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserTokenRepository extends JpaRepository<UserToken, UUID> {

    Optional<UserToken> findByTokenHash(String tokenHash);

    List<UserToken> findByFamilyIdAndRevokedAtIsNull(UUID familyId);

    List<UserToken> findByUserIdAndTokenTypeAndRevokedAtIsNull(UUID userId, TokenType tokenType);

    void deleteByUserIdAndTokenType(UUID userId, TokenType tokenType);
}
