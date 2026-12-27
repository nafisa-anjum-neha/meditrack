package com.meditrack.record;

import com.meditrack.config.AppProperties;
import com.meditrack.common.ApiException;
import io.minio.BucketExistsArgs;
import io.minio.GetPresignedObjectUrlArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.http.Method;
import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * MinIO object-storage facade: private bucket, server-side puts and
 * short-lived presigned GET URLs for secure document retrieval.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageService {

    public record PresignedUrl(String url, Instant expiresAt) {}

    private final MinioClient minioClient;
    private final AppProperties properties;

    public String upload(String objectKey, InputStream data, long size, String contentType) {
        try {
            minioClient.putObject(PutObjectArgs.builder()
                    .bucket(properties.storage().bucket())
                    .object(objectKey)
                    .stream(data, size, -1)
                    .contentType(contentType)
                    .build());
            return objectKey;
        } catch (Exception ex) {
            log.error("MinIO upload failed for {}", objectKey, ex);
            throw ApiException.badRequest("File storage is unavailable, please try again");
        }
    }

    public PresignedUrl presignGet(String objectKey) {
        try {
            Instant expiry = Instant.now().plus(properties.storage().presignTtlMinutes(), java.time.temporal.ChronoUnit.MINUTES);
            String url = minioClient.getPresignedObjectUrl(GetPresignedObjectUrlArgs.builder()
                    .method(Method.GET)
                    .bucket(properties.storage().bucket())
                    .object(objectKey)
                    .expiry((int) properties.storage().presignTtlMinutes() * 60)
                    .build());
            return new PresignedUrl(url, expiry);
        } catch (Exception ex) {
            log.error("MinIO presign failed for {}", objectKey, ex);
            throw ApiException.badRequest("Could not prepare the download link, please try again");
        }
    }

    public void delete(String objectKey) {
        try {
            minioClient.removeObject(RemoveObjectArgs.builder()
                    .bucket(properties.storage().bucket())
                    .object(objectKey)
                    .build());
        } catch (Exception ex) {
            log.warn("MinIO delete failed for {}: {}", objectKey, ex.getMessage());
        }
    }

    /** Creates the private bucket on startup when MinIO is reachable. */
    public void ensureBucket() {
        try {
            boolean exists = minioClient.bucketExists(BucketExistsArgs.builder()
                    .bucket(properties.storage().bucket())
                    .build());
            if (!exists) {
                minioClient.makeBucket(MakeBucketArgs.builder()
                        .bucket(properties.storage().bucket())
                        .build());
                log.info("Created MinIO bucket {}", properties.storage().bucket());
            }
        } catch (Exception ex) {
            log.warn("MinIO not reachable at startup (will retry on use): {}", ex.getMessage());
        }
    }
}
