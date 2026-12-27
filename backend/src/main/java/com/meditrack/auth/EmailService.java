package com.meditrack.auth;

import com.meditrack.config.AppProperties;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/**
 * Sends transactional emails (verification, password reset, notifications).
 * Returns {@code true} when the message was handed to the SMTP server (or when
 * email is disabled), so callers can drive retry policy. Failures never break
 * the business transaction. In development mail is captured by Mailpit at
 * http://localhost:8025.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    private final AppProperties properties;

    public boolean sendVerificationEmail(String to, String firstName, String rawToken) {
        String link = properties.frontendUrl() + "/verify-email?token=" + rawToken;
        String html = layout("Verify your email",
                "<p>Hi " + escape(firstName) + ",</p>"
                        + "<p>Welcome to MediTrack. Confirm your email address to activate your account:</p>"
                        + "<p><a href=\"" + link + "\" style=\"background:#0d9488;color:#fff;padding:10px 18px;"
                        + "border-radius:8px;text-decoration:none;font-weight:600\">Verify my email</a></p>"
                        + "<p>Or copy this link: <br/>" + escape(link) + "</p>"
                        + "<p>This link expires in 24 hours.</p>");
        return send(to, "Confirm your MediTrack email", html);
    }

    public boolean sendPasswordResetEmail(String to, String firstName, String rawToken) {
        String link = properties.frontendUrl() + "/reset-password?token=" + rawToken;
        String html = layout("Reset your password",
                "<p>Hi " + escape(firstName) + ",</p>"
                        + "<p>We received a request to reset your MediTrack password.</p>"
                        + "<p><a href=\"" + link + "\" style=\"background:#0d9488;color:#fff;padding:10px 18px;"
                        + "border-radius:8px;text-decoration:none;font-weight:600\">Reset password</a></p>"
                        + "<p>Or copy this link: <br/>" + escape(link) + "</p>"
                        + "<p>If you didn't request this, you can safely ignore this email. The link expires in 1 hour.</p>");
        return send(to, "Reset your MediTrack password", html);
    }

    public boolean sendNotificationEmail(String to, String subject, String message) {
        String html = layout(subject, "<p>" + escape(message) + "</p><p>— The MediTrack team</p>");
        return send(to, subject, html);
    }

    private boolean send(String to, String subject, String html) {
        if (!properties.email().enabled()) {
            log.info("[email disabled] to={} subject={}", to, subject);
            return true;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(properties.email().from());
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Email sent to={} subject={}", to, subject);
            return true;
        } catch (Exception ex) {
            log.warn("Email delivery failed to={} subject={}: {}", to, subject, ex.getMessage());
            return false;
        }
    }

    private String layout(String title, String bodyHtml) {
        return """
                <div style="font-family:Segoe UI,Arial,sans-serif;background:#f8fafc;padding:32px">
                  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;
                              border-radius:12px;padding:32px">
                    <h2 style="color:#0f172a;margin-top:0">MediTrack</h2>
                    <h3 style="color:#0d9488;margin-bottom:16px">%s</h3>
                    <div style="color:#334155;font-size:15px;line-height:1.6">%s</div>
                    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
                    <p style="color:#94a3b8;font-size:12px">Healthcare coordination &amp; medical record management</p>
                  </div>
                </div>
                """.formatted(title, bodyHtml);
    }

    private String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
