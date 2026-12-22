package com.bandup.common.config;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;

import io.swagger.v3.oas.models.media.Schema;

@Configuration
public class OpenApiConfiguration {
    /**
     * Responses always carry every field, so generated clients need not treat them as optional. A
     * field that can be null declares {@code @Schema(types = {"string", "null"})}.
     */
    @Bean
    OpenApiCustomizer requiredResponseFields() {
        return api -> {
            if (api.getComponents() == null || api.getComponents().getSchemas() == null) return;
            api.getComponents().getSchemas().forEach((name, schema) -> requireFields(name, schema));
        };
    }

    private static void requireFields(String name, Schema<?> schema) {
        // Requests follow their validation annotations; the envelope omits its null fields.
        if (name.endsWith("Request") || name.startsWith("Api")) return;
        if (schema.getProperties() == null) return;
        schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
    }
}
