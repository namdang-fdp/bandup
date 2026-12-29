package com.bandup;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.exception.ErrorCode;
import com.bandup.common.response.ApiResponse;
import com.bandup.common.security.SecurityConfiguration;
import com.bandup.database.PostgresTestBase;

import jakarta.validation.constraints.Min;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Pattern;

import io.swagger.v3.oas.annotations.Hidden;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.tags.Tag;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "springdoc.api-docs.enabled=true"})
class ApiContractTest {

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
    }

    private static final String PASSWORD = UUID.randomUUID().toString();

    @Value("${local.server.port}")
    int port;

    @Autowired ObjectMapper mapper;

    JsonNode get(String path, String user, int expected) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (user != null)
            builder.header(
                    "Authorization",
                    "Basic "
                            + Base64.getEncoder()
                                    .encodeToString((user + ":" + PASSWORD).getBytes()));
        var response =
                HttpClient.newHttpClient()
                        .send(builder.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(path + " " + response.body()).isEqualTo(expected);
        assertThat(response.headers().firstValue("Content-Type").orElse(""))
                .startsWith("application/json");
        assertThat(response.body()).doesNotContain("private answer", "Exception", "stackTrace");
        return mapper.readTree(response.body());
    }

    JsonNode failure(String path, String user, int status, String code) throws Exception {
        var body = get(path, user, status);
        assertThat(body.path("success").isBoolean()).isTrue();
        assertThat(body.path("success").asBoolean()).isFalse();
        assertThat(body.has("data")).isFalse();
        assertThat(body.at("/error/code").asString()).isEqualTo(code);
        assertThat(body.at("/error/message").asString()).isNotBlank();
        return body.path("error");
    }

    @Test
    void securityContract() throws Exception {
        String route = "/api/v1/contract";
        assertThat(failure(route, null, 401, "UNAUTHORIZED").has("details")).isFalse();
        failure(route, "guest", 403, "FORBIDDEN");
        failure("/api/v1/unlisted", "reader", 403, "FORBIDDEN");
        assertThat(get(route, "reader", 200))
                .isEqualTo(
                        mapper.readTree(
                                """
                                {"success":true,"data":{"displayName":"Demo"}}
                                """));
    }

    @Test
    void errorsAndVersion() throws Exception {
        String base = "/api/v1/errors/";
        assertThat(failure(base + "1", "reader", 409, "CONFLICT").at("/details/field").asString())
                .isEqualTo("sample");
        failure(base + "0", "reader", 500, "INTERNAL_ERROR");
        failure(base + "bad", "reader", 400, "INVALID_REQUEST");
        failure(base + "-1", "reader", 400, "INVALID_REQUEST");
        failure("/api/v2/contract", "reader", 404, "NOT_FOUND");
        failure("/api/contract", "reader", 404, "NOT_FOUND");
    }

    @Test
    void openApi() throws Exception {
        var op = get("/v3/api-docs", null, 200).at("/paths/~1api~1v1~1contract/get");
        assertThat(op.at("/tags/0").asString()).isEqualTo("Contract");
        assertThat(op.at("/security/0").has("fixture")).isTrue();
        for (String key : List.of("summary", "description"))
            assertThat(op.path(key).asString()).isNotBlank();
        for (int status : new int[] {200, 401, 403})
            assertThat(
                            op.at("/responses/" + status + "/content/application~1json/schema")
                                    .isObject())
                    .as(op.toString())
                    .isTrue();
    }

    /** One collection with a folder per module, so every request shares the sign-in cookies. */
    @Test
    void brunoMatchesOpenApi() throws Exception {
        var request =
                Pattern.compile(
                        "^(get|post|put|patch|delete) \\{\\s+url: http://localhost:3000(/api/v1/[^\\s?]+)",
                        Pattern.MULTILINE);
        var bruno = new TreeSet<String>();
        try (var files = Files.walk(Path.of("../bruno"))) {
            for (var file : files.filter(f -> f.toString().endsWith(".bru")).toList()) {
                var match = request.matcher(Files.readString(file));
                if (match.find())
                    bruno.add(
                            match.group(1)
                                    + " "
                                    + match.group(2).replace("{{", "{").replace("}}", "}"));
            }
        }
        var documented = new TreeSet<String>();
        for (var path : get("/v3/api-docs", null, 200).path("paths").properties()) {
            if (path.getKey().startsWith("/api/v1/contract")) continue;
            path.getValue()
                    .propertyNames()
                    .forEach(method -> documented.add(method + " " + path.getKey()));
        }
        assertThat(documented).hasSizeGreaterThan(1).isEqualTo(bruno);
    }

    @TestConfiguration(proxyBeanMethods = false)
    @Import(SampleController.class)
    static class TestSecurity {
        @Bean
        InMemoryUserDetailsManager accounts() {
            return new InMemoryUserDetailsManager(
                    User.withUsername("reader")
                            .password("{noop}" + PASSWORD)
                            .roles("READER")
                            .build(),
                    User.withUsername("guest")
                            .password("{noop}" + PASSWORD)
                            .roles("GUEST")
                            .build());
        }

        @Bean
        @Order(1)
        SecurityFilterChain contract(HttpSecurity http, SecurityConfiguration security)
                throws Exception {
            return security.errors(http.securityMatcher("/api/**", "/v3/api-docs"))
                    .httpBasic(basic ->
                            basic.authenticationEntryPoint((req, res, e) ->
                                    security.write(res, CommonError.UNAUTHORIZED, null)))
                    .authorizeHttpRequests(auth ->
                            auth.requestMatchers(HttpMethod.GET, "/v3/api-docs")
                                    .permitAll()
                                    .requestMatchers(
                                            HttpMethod.GET,
                                            "/api/v1/contract",
                                            "/api/v1/errors/*",
                                            "/api/v2/contract",
                                            "/api/contract")
                                    .authenticated()
                                    .anyRequest()
                                    .denyAll())
                    .build();
        }
    }

    @TestComponent
    @RestController
    @RequestMapping(
            path = ApiConfiguration.V1,
            version = ApiConfiguration.VERSION,
            produces = "application/json")
    @Tag(name = "Contract")
    @SecurityScheme(name = "fixture", type = SecuritySchemeType.HTTP, scheme = "basic")
    @RequiredArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
    static class SampleController {
        SampleMapper sampleMapper;

        @GetMapping("/contract")
        @PreAuthorize("hasRole('READER')")
        @Operation(
                summary = "Read sample",
                description = "Maps a synthetic record for the contract test.",
                security = @SecurityRequirement(name = "fixture"))
        @ApiResponses({
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "200",
                    description = "Sample",
                    useReturnTypeSchema = true),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "401",
                    description = "Anonymous",
                    content = @Content(schema = @Schema(implementation = ApiResponse.class))),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "403",
                    description = "Missing role",
                    content = @Content(schema = @Schema(implementation = ApiResponse.class)))
        })
        public ApiResponse<ContractView> read() {
            return ApiResponse.ok(sampleMapper.map(new Source("Demo")));
        }

        @Hidden
        @GetMapping("/errors/{id}")
        public void errors(@PathVariable @Min(0) int id) {
            if (id == 1) throw new ApiException(FixtureError.CONFLICT, Map.of("field", "sample"));
            throw new IllegalStateException("private answer");
        }

        enum FixtureError implements ErrorCode {
            CONFLICT;

            public HttpStatus status() {
                return HttpStatus.CONFLICT;
            }

            public String message() {
                return "Conflict";
            }
        }
    }

    record Source(String name) {}

    record ContractView(String displayName) {}

    @Mapper(componentModel = "spring")
    interface SampleMapper {
        @Mapping(target = "displayName", source = "name")
        ContractView map(Source source);
    }

    @AfterAll
    static void runBrunoIfRequested(@Value("${local.server.port}") int port) throws Exception {
        if (!Boolean.getBoolean("bruno")) return;
        var command =
                new ProcessBuilder("bru", "run", "--env-var", "baseUrl=http://127.0.0.1:" + port)
                        .directory(new File("bruno"))
                        .redirectErrorStream(true);
        command.environment().put("CONTRACT_PASSWORD", PASSWORD);
        var process = command.start();
        process.getInputStream().transferTo(System.out);
        assertThat(process.waitFor()).as("Bruno CLI exit code").isZero();
    }
}
