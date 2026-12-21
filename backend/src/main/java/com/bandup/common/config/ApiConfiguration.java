package com.bandup.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;

@Configuration
public class ApiConfiguration implements WebMvcConfigurer {
    public static final String V1 = "/api/v1";

    @Override
    public void configureApiVersioning(ApiVersionConfigurer config) {
        config.usePathSegment(1, path -> path.pathWithinApplication().value().startsWith("/api/"))
            .addSupportedVersions("1").setVersionRequired(false);
    }
}
