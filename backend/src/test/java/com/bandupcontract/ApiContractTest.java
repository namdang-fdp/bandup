package com.bandupcontract;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Base64;
import java.util.List;

@SpringBootTest(
        classes = ContractTestApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "server.address=127.0.0.1",
            "CONTRACT_PASSWORD=test-only",
            "springdoc.api-docs.enabled=true"
        })
class ApiContractTest {
    @Value("${local.server.port}")
    int port;

    @Autowired ObjectMapper mapper;

    JsonNode get(String path, String user, int expected) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (user != null)
            builder.header(
                    "Authorization",
                    "Basic "
                            + Base64.getEncoder().encodeToString((user + ":test-only").getBytes()));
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
}
