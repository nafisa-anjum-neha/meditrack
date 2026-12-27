package com.meditrack.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** Registers {@link AppProperties} with Spring Boot's configuration-property binding. */
@Configuration
@EnableConfigurationProperties(AppProperties.class)
public class EnableAppProperties {
}
