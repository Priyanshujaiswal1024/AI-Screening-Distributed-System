package com.talent.platform.aiscreening.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpResponse;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class FailoverChatModelTest {

    @Test
    void primarySucceeds_usesGeminiAndSkipsGroqFallback() {
        ChatModel gemini = mock(ChatModel.class);
        ChatModel groq = mock(ChatModel.class);

        when(gemini.call(any(Prompt.class)))
                .thenReturn(new ChatResponse(List.of(new Generation(new AssistantMessage("gemini-ok")))));

        FailoverChatModel failover = new FailoverChatModel(List.of(
                new FailoverChatModel.ProviderTarget("GEMINI", gemini, "gemini-3.5-flash-lite", 8192, 0.1),
                new FailoverChatModel.ProviderTarget("GROQ", groq, "llama-3.3-70b-versatile", 2048, 0.1)
        ), 60);

        ChatResponse resp = failover.call(new Prompt("screen resume"));

        assertThat(resp.getResult().getOutput().getText()).isEqualTo("gemini-ok");
        ArgumentCaptor<Prompt> captor = ArgumentCaptor.forClass(Prompt.class);
        verify(gemini, times(1)).call(captor.capture());
        assertThat(captor.getValue().getOptions().getModel()).isEqualTo("gemini-3.5-flash-lite");
        verify(groq, never()).call(any(Prompt.class));
    }

    @Test
    void primaryRateLimited_switchesToGroqAndEntersCooldown() {
        ChatModel gemini = mock(ChatModel.class);
        ChatModel groq = mock(ChatModel.class);

        when(gemini.call(any(Prompt.class)))
                .thenThrow(new RuntimeException("429 RESOURCE_EXHAUSTED"));
        when(groq.call(any(Prompt.class)))
                .thenReturn(new ChatResponse(List.of(new Generation(new AssistantMessage("groq-ok")))));

        FailoverChatModel failover = new FailoverChatModel(List.of(
                new FailoverChatModel.ProviderTarget("GEMINI", gemini, "gemini-3.5-flash-lite", 8192, 0.1),
                new FailoverChatModel.ProviderTarget("GROQ", groq, "llama-3.3-70b-versatile", 2048, 0.1)
        ), 60);

        OpenAiChatOptions initialOpts = new OpenAiChatOptions();
        initialOpts.setModel("gemini-3.5-flash-lite");

        ChatResponse first = failover.call(new Prompt("extract skills", initialOpts));
        ChatResponse second = failover.call(new Prompt("extract skills 2", initialOpts));

        assertThat(first.getResult().getOutput().getText()).isEqualTo("groq-ok");
        assertThat(second.getResult().getOutput().getText()).isEqualTo("groq-ok");

        verify(gemini, times(1)).call(any(Prompt.class));
        ArgumentCaptor<Prompt> groqCaptor = ArgumentCaptor.forClass(Prompt.class);
        verify(groq, times(2)).call(groqCaptor.capture());
        assertThat(groqCaptor.getAllValues().get(0).getOptions().getModel()).isEqualTo("llama-3.3-70b-versatile");
    }

    @Test
    void thoughtSignatureInterceptor_cachesAndInjectsSignatures() throws Exception {
        GeminiThoughtSignatureInterceptor interceptor = new GeminiThoughtSignatureInterceptor();
        ObjectMapper mapper = new ObjectMapper();

        String respJson = """
                {"choices":[{"message":{"role":"assistant","tool_calls":[{"id":"call_1","type":"function","function":{"name":"listJobs","arguments":"{}"},"extra_content":{"google":{"thought_signature":"sig_abc123"}}}]}}]}
                """;
        HttpRequest req1 = stubRequest();
        ClientHttpRequestExecution exec1 = (request, body) -> stubOkResponse(respJson);
        interceptor.intercept(req1, "{\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}".getBytes(StandardCharsets.UTF_8), exec1);

        AtomicReference<byte[]> capturedBody = new AtomicReference<>();
        String req2Json = """
                {"messages":[{"role":"assistant","tool_calls":[{"id":"call_1","type":"function","function":{"name":"listJobs","arguments":"{}"}},{"id":"call_unknown","type":"function","function":{"name":"other","arguments":"{}"}}]}]}
                """;
        HttpRequest req2 = stubRequest();
        req2.getHeaders().add(HttpHeaders.CONTENT_LENGTH, "123");
        ClientHttpRequestExecution exec2 = (request, body) -> {
            capturedBody.set(body);
            return stubOkResponse("{}");
        };
        interceptor.intercept(req2, req2Json.getBytes(StandardCharsets.UTF_8), exec2);

        JsonNode sent = mapper.readTree(capturedBody.get());
        assertThat(sent.path("messages").get(0).path("tool_calls").get(0)
                .path("extra_content").path("google").path("thought_signature").asText())
                .isEqualTo("sig_abc123");
        assertThat(sent.path("messages").get(0).path("tool_calls").get(1)
                .path("extra_content").path("google").path("thought_signature").asText())
                .isEqualTo("skip_thought_signature_validator");
        assertThat(req2.getHeaders().containsKey(HttpHeaders.CONTENT_LENGTH)).isFalse();
    }

    private HttpRequest stubRequest() {
        HttpHeaders headers = new HttpHeaders();
        return new HttpRequest() {
            @Override public HttpMethod getMethod() { return HttpMethod.POST; }
            @Override public URI getURI() { return URI.create("https://example.test/chat/completions"); }
            @Override public Map<String, Object> getAttributes() { return Map.of(); }
            @Override public HttpHeaders getHeaders() { return headers; }
        };
    }

    private ClientHttpResponse stubOkResponse(String json) {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        return new ClientHttpResponse() {
            @Override public HttpStatusCode getStatusCode() { return HttpStatus.OK; }
            @Override public String getStatusText() { return "OK"; }
            @Override public void close() {}
            @Override public InputStream getBody() { return new ByteArrayInputStream(bytes); }
            @Override public HttpHeaders getHeaders() { return new HttpHeaders(); }
        };
    }
}
