package com.bandup;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.database.PostgresTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.endpoint.web.WebEndpointsSupplier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class HealthEndpointTest {

    @Value("${local.server.port}")
    int port;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("BANDUP_DB_URL", PostgresTestBase.POSTGRES::getJdbcUrl);
        registry.add("BANDUP_DB_USER", PostgresTestBase.POSTGRES::getUsername);
        registry.add("BANDUP_DB_PASSWORD", PostgresTestBase.POSTGRES::getPassword);
    }

    private HttpResponse<String> get(String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void health_isUp() throws Exception {
        var response = get("/actuator/health");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"UP\"");
    }

    @Test
    void health_hasNoDetails() throws Exception {
        assertThat(get("/actuator/health").body()).doesNotContain("components");
    }

    @Test
    void otherActuatorEndpoints_areNotExposed(@Autowired WebEndpointsSupplier web)
            throws Exception {
        assertThat(web.getEndpoints())
                .extracting(e -> e.getEndpointId().toString())
                .containsExactly("health");
        for (var path :
                List.of(
                        "/actuator/env",
                        "/actuator/beans",
                        "/api/v1/contract",
                        "/v3/api-docs",
                        "/unknown")) {
            var response = get(path);
            assertThat(response.statusCode()).isEqualTo(401);
            assertThat(response.body()).contains("UNAUTHORIZED");
        }
    }
}
