package com.bandup.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ApiVersionConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ApiConfiguration implements WebMvcConfigurer {
    public static final String VERSION = "v1";
    public static final String V1 = "/api/" + VERSION;

    /** Between our own services only. Every proxy answers 404 here. */
    public static final String INTERNAL = "/internal/" + VERSION;

    @Override
    public void configureApiVersioning(ApiVersionConfigurer config) {
        config.usePathSegment(1, path -> path.pathWithinApplication().value().startsWith("/api/"))
                .addSupportedVersions(VERSION)
                .setVersionRequired(false);
    }
}
