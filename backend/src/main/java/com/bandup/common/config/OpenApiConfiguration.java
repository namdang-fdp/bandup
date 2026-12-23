package com.bandup.common.config;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;

import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;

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

    /** SessionFilter can refuse any request, so controllers do not repeat it. */
    @Bean
    OpenApiCustomizer rateLimitedResponses() {
        return api ->
                api.getPaths().values().stream()
                        .flatMap(path -> path.readOperations().stream())
                        .map(Operation::getResponses)
                        .filter(responses -> !responses.containsKey("429"))
                        .forEach(responses -> {
                            var refused =
                                    new ApiResponse()
                                            .description(
                                                    "RATE_LIMITED with details.retryAfterSeconds");
                            var unauthorized = responses.get("401");
                            if (unauthorized != null) refused.content(unauthorized.getContent());
                            responses.addApiResponse("429", refused);
                        });
    }

    private static void requireFields(String name, Schema<?> schema) {
        // Requests follow their validation annotations; the envelope omits its null fields.
        if (name.endsWith("Request") || name.startsWith("Api")) return;
        if (schema.getProperties() == null) return;
        schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
    }
}
