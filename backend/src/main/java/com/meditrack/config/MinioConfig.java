package com.meditrack.config;

import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Slf4j
@Configuration
public class MinioConfig {

    @Bean
    public MinioClient minioClient(AppProperties properties) {
        MinioClient client = MinioClient.builder()
                .endpoint(properties.storage().endpoint())
                .credentials(properties.storage().accessKey(), properties.storage().secretKey())
                .build();
        ensureBucket(client, properties.storage().bucket());
        return client;
    }

    /**
     * Creates the records bucket if missing (private by default). Fails soft:
     * if the object store is unreachable at boot (e.g. in tests), startup
     * continues and uploads will surface the connection error instead.
     */
    private void ensureBucket(MinioClient client, String bucket) {
        try {
            if (!client.bucketExists(BucketExistsArgs.builder().bucket(bucket).build())) {
                client.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                log.info("Created object-storage bucket '{}'", bucket);
            }
        } catch (Exception ex) {
            log.warn("Could not ensure bucket '{}' at startup ({}). "
                    + "File operations will fail until the object store is reachable.", bucket, ex.toString());
        }
    }
}
