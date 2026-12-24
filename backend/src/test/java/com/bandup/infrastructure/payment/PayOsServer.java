package com.bandup.infrastructure.payment;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import vn.payos.crypto.CryptoProviderImpl;

/** Stands in for payOS over real HTTP and signs like it does. payOS has no test environment. */
public final class PayOsServer {
    public static final String KEY = "fixture-checksum-key";
    private static final JsonMapper JSON = JsonMapper.shared();

    private final HttpServer server;

    /** Requests to create a link, in order. */
    public final List<JsonNode> created = new CopyOnWriteArrayList<>();

    /** Order code to payOS status and amount paid. An order missing here is unknown to payOS. */
    public final Map<Long, Object[]> links = new ConcurrentHashMap<>();

    public volatile int status = 200;
    public volatile long delayMillis;
    public volatile boolean badSignature;

    public PayOsServer() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/v2/payment-requests", this::answer);
        server.start();
    }

    public String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public void reset() {
        created.clear();
        links.clear();
        status = 200;
        delayMillis = 0;
        badSignature = false;
    }

    public void stop() {
        server.stop(0);
    }

    private void answer(HttpExchange ex) throws IOException {
        try (ex) {
            Thread.sleep(delayMillis);
            Map<String, Object> data = new LinkedHashMap<>();
            if (ex.getRequestMethod().equals("POST")) {
                var request = JSON.readTree(ex.getRequestBody().readAllBytes());
                created.add(request);
                long code = request.path("orderCode").asLong();
                if (status == 200) links.put(code, new Object[] {"PENDING", 0L});
                data.put("bin", "970422");
                data.put("accountNumber", "1");
                data.put("accountName", "BANDUP");
                data.put("amount", request.path("amount").asLong());
                data.put("description", request.path("description").asString());
                data.put("orderCode", code);
                data.put("currency", "VND");
                data.put("paymentLinkId", "link-" + code);
                data.put("status", "PENDING");
                data.put("checkoutUrl", "https://pay.payos.vn/web/link-" + code);
                data.put("qrCode", "qr");
            } else {
                String path = ex.getRequestURI().getPath();
                long code = Long.parseLong(path.substring(path.lastIndexOf('/') + 1));
                var link = links.get(code);
                if (link == null && status == 200) {
                    send(ex, 200, Map.of("code", "101", "desc", "Mã thanh toán không tồn tại"));
                    return;
                }
                if (link != null) {
                    data.put("id", "link-" + code);
                    data.put("orderCode", code);
                    data.put("amount", 99_000L);
                    data.put("amountPaid", link[1]);
                    data.put("amountRemaining", 0L);
                    data.put("status", link[0]);
                    data.put("createdAt", "2026-12-24T10:00:00+07:00");
                    data.put("transactions", List.of());
                }
            }
            if (status != 200) {
                send(ex, status, Map.of("code", "20", "desc", "secret-in-an-error"));
                return;
            }
            String signature = new CryptoProviderImpl().createSignatureFromObj(data, KEY);
            send(
                    ex,
                    200,
                    Map.of(
                            "code",
                            "00",
                            "desc",
                            "success",
                            "data",
                            data,
                            "signature",
                            badSignature ? "0".repeat(64) : signature));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static void send(HttpExchange ex, int status, Object body) throws IOException {
        byte[] bytes = JSON.writeValueAsString(body).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        ex.getResponseBody().write(bytes);
    }

    /** What payOS sends in a webhook for a transfer that worked. */
    public static Map<String, Object> transfer(long orderCode, long amount) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("orderCode", orderCode);
        data.put("amount", amount);
        data.put("description", "BANDUP");
        data.put("accountNumber", "12345678");
        data.put("reference", "TF" + orderCode);
        data.put("transactionDateTime", "2026-12-24 18:25:00");
        data.put("currency", "VND");
        data.put("paymentLinkId", "link-" + orderCode);
        data.put("code", "00");
        data.put("desc", "Thành công");
        data.put("counterAccountBankId", "");
        data.put("counterAccountBankName", "");
        data.put("counterAccountName", "NGUYEN VAN PAYER");
        data.put("counterAccountNumber", "9988776655");
        data.put("virtualAccountName", null);
        data.put("virtualAccountNumber", "");
        return data;
    }

    public static String webhook(Map<String, Object> data, String key) {
        return webhookWith(data, new CryptoProviderImpl().createSignatureFromObj(data, key));
    }

    public static String webhookWith(Map<String, Object> data, String signature) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("code", "00");
        body.put("desc", "success");
        body.put("success", true);
        body.put("data", data);
        if (signature != null) body.put("signature", signature);
        return JSON.writeValueAsString(body);
    }
}
