package com.talent.platform.aiscreening.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.util.StreamUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
public class GeminiThoughtSignatureInterceptor implements ClientHttpRequestInterceptor {

    private static final String BYPASS_SIGNATURE = "skip_thought_signature_validator";
    private static final int MAX_CACHE_ENTRIES = 500;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, String> signatureCache = Collections.synchronizedMap(
            new LinkedHashMap<>(256, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, String> eldest) {
                    return size() > MAX_CACHE_ENTRIES;
                }
            });

    @Override
    public ClientHttpResponse intercept(HttpRequest request, byte[] body, ClientHttpRequestExecution execution)
            throws IOException {
        byte[] outgoingBody = injectSignaturesIntoRequest(body, request);
        ClientHttpResponse response = execution.execute(request, outgoingBody);
        captureSignaturesFromResponse(response);
        return response;
    }

    private byte[] injectSignaturesIntoRequest(byte[] body, HttpRequest request) {
        if (body == null || body.length == 0) {
            return body;
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            if (!(root instanceof ObjectNode rootObj) || !rootObj.has("messages") || !rootObj.get("messages").isArray()) {
                return body;
            }
            boolean modified = false;
            ArrayNode messages = (ArrayNode) rootObj.get("messages");
            for (JsonNode msg : messages) {
                if ("assistant".equals(msg.path("role").asText()) && msg.has("tool_calls") && msg.get("tool_calls").isArray()) {
                    for (JsonNode tc : msg.get("tool_calls")) {
                        if (tc instanceof ObjectNode tcObj && !tcObj.has("extra_content")) {
                            String id = tcObj.path("id").asText("");
                            String sig = !id.isEmpty() ? signatureCache.getOrDefault(id, BYPASS_SIGNATURE) : BYPASS_SIGNATURE;
                            ObjectNode googleNode = objectMapper.createObjectNode().put("thought_signature", sig);
                            ObjectNode extraNode = objectMapper.createObjectNode();
                            extraNode.set("google", googleNode);
                            tcObj.set("extra_content", extraNode);
                            modified = true;
                        }
                    }
                }
            }
            if (!modified) {
                return body;
            }
            request.getHeaders().remove(HttpHeaders.CONTENT_LENGTH);
            return objectMapper.writeValueAsBytes(rootObj);
        } catch (Exception e) {
            log.debug("[GeminiThoughtSig] Request inspection skipped: {}", e.getMessage());
            return body;
        }
    }

    private void captureSignaturesFromResponse(ClientHttpResponse response) {
        try {
            if (!response.getStatusCode().is2xxSuccessful()) {
                return;
            }
            byte[] respBytes = StreamUtils.copyToByteArray(response.getBody());
            if (respBytes.length == 0) {
                return;
            }
            JsonNode root = objectMapper.readTree(respBytes);
            JsonNode choices = root.path("choices");
            if (!choices.isArray()) {
                return;
            }
            for (JsonNode choice : choices) {
                JsonNode toolCalls = choice.path("message").path("tool_calls");
                if (!toolCalls.isArray()) {
                    continue;
                }
                for (JsonNode tc : toolCalls) {
                    String id = tc.path("id").asText("");
                    String sig = tc.path("extra_content").path("google").path("thought_signature").asText("");
                    if (!id.isEmpty() && !sig.isEmpty()) {
                        signatureCache.put(id, sig);
                    }
                }
            }
        } catch (Exception e) {
            log.debug("[GeminiThoughtSig] Response capture skipped: {}", new String(new byte[0], StandardCharsets.UTF_8) + e.getMessage());
        }
    }
}
