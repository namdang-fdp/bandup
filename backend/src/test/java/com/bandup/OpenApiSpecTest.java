package com.bandup;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.database.PostgresTestBase;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/** The frontend generates its API types from backend/openapi.json, so the file must be current. */
@SpringBootTest(
        properties = {
            "springdoc.api-docs.enabled=true",
            "springdoc.writer-with-order-by-keys=true"
        })
class OpenApiSpecTest {
    private static final Path FILE = Path.of("openapi.json");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
    }

    @Autowired WebApplicationContext context;
    @Autowired ObjectMapper mapper;

    ObjectNode spec;

    @BeforeEach
    void generate() throws Exception {
        // Built without the security filters: the document stays private in the running app.
        var body =
                MockMvcBuilders.webAppContextSetup(context)
                        .build()
                        .perform(MockMvcRequestBuilders.get("/v3/api-docs"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString(StandardCharsets.UTF_8);
        spec = (ObjectNode) mapper.readTree(body);
        spec.remove("servers");
        // Only ApiContractTest declares a scheme, and springdoc finds it on the test classpath.
        ((ObjectNode) spec.path("components")).remove("securitySchemes");
    }

    @Test
    void matchesCommittedSpec() throws Exception {
        if (Boolean.getBoolean("openapi.write")) {
            Files.writeString(
                    FILE, mapper.writerWithDefaultPrettyPrinter().writeValueAsString(spec) + "\n");
        }
        assertThat(mapper.readTree(Files.readString(FILE)))
                .as("Run: sh mvnw test -Dtest=OpenApiSpecTest -Dopenapi.write=true")
                .isEqualTo(spec);
    }

    @Test
    void everyRouteDeclaresTheRateLimit() {
        for (var path : spec.path("paths").properties())
            for (var operation : path.getValue().properties())
                assertThat(operation.getValue().at("/responses/429").isObject())
                        .as(operation.getKey() + " " + path.getKey())
                        .isTrue();
    }

    @Test
    void describesResponses() {
        var profile = spec.at("/components/schemas/ProfileResponse");
        assertThat(profile.path("required").valueStream().map(JsonNode::asString))
                .containsExactlyInAnyOrderElementsOf(profile.path("properties").propertyNames());
        for (var field :
                new String[] {
                    "uiLocale",
                    "targetExam",
                    "targetLevel",
                    "examDate",
                    "avatarUrl",
                    "coverUrl",
                    "bio",
                    "handle",
                    "handleChangeableAt"
                })
            assertThat(profile.at("/properties/" + field + "/type").toString())
                    .as(field)
                    .contains("\"null\"");
        assertThat(profile.at("/properties/timezone/type").asString()).isEqualTo("string");
    }
}
