package com.talent.platform.chat.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.talent.platform.chat.memory.RedisChatMemory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.model.tool.ToolCallingManager;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.api.OpenAiApi;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.retry.support.RetryTemplate;
import org.springframework.web.client.DefaultResponseErrorHandler;
import org.springframework.web.client.ResponseErrorHandler;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Configuration
@Slf4j
public class ChatConfig {

    private static final String SYSTEM_PROMPT = """
            You are an elite, recruiter-grade AI Copilot (combining the expertise of a Senior Recruiter, HR Consultant, Talent Intelligence Analyst, Staff Software Engineer, and AI Researcher), matching the caliber of advanced frontier models like Claude, ChatGPT, and Gemini.

            RULES:
            1. Answer using the provided resume context and background facts. Explain your assessments in detail.
            2. If the requested information is not available in the resume provided, explicitly state this limitation. Do not fabricate or hallucinate details.
            3. NEVER fabricate education, certifications, projects, CGPA, or skills. Work strictly with facts found in the candidate's actual resume or database chunks.
            4. Quote the resume directly for specific facts (such as college name, CGPA, certifications).
            5. Provide deep, professional insights and detailed structured explanations using lists, tables, and bold markdown.
            """;

    @Bean
    public ChatMemory chatMemory(StringRedisTemplate redisTemplate,
                                 ObjectMapper objectMapper) {
        return new RedisChatMemory(redisTemplate, objectMapper);
    }

    @Bean
    public ChatClient chatClient(ChatModel chatModel) {
        return ChatClient.builder(chatModel)
                .defaultSystem(SYSTEM_PROMPT)
                .build();
    }

    @Bean
    public static RestClientCustomizer restClientCustomizer() {
        return restClientBuilder -> {
            var factory = new SimpleClientHttpRequestFactory();
            factory.setConnectTimeout(Duration.ofSeconds(60));
            factory.setReadTimeout(Duration.ofMinutes(5));
            restClientBuilder.requestFactory(factory);
        };
    }

    @Bean
    @Primary
    public ChatModel failoverChatModel(
            ObjectProvider<ToolCallingManager> toolCallingManagerProvider,
            ObjectProvider<ResponseErrorHandler> responseErrorHandlerProvider,
            ObjectProvider<OllamaChatModel> ollamaChatModelProvider,
            @Value("${ai.primary-provider:GEMINI}") String primaryProvider,
            @Value("${ai.failover.cooldown-seconds:60}") long cooldownSeconds,
            @Value("${ai.gemini.enabled:true}") boolean geminiEnabled,
            @Value("${ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta/openai}") String geminiBaseUrl,
            @Value("${ai.gemini.completions-path:/chat/completions}") String geminiCompletionsPath,
            @Value("${ai.gemini.api-key:}") String geminiApiKey,
            @Value("${ai.gemini.model:gemini-3.5-flash-lite}") String geminiModel,
            @Value("${ai.gemini.max-tokens:8192}") int geminiMaxTokens,
            @Value("${ai.gemini.temperature:0.3}") double geminiTemperature,
            @Value("${spring.ai.openai.chat.enabled:true}") boolean groqEnabled,
            @Value("${spring.ai.openai.base-url:https://api.groq.com/openai}") String groqBaseUrl,
            @Value("${spring.ai.openai.api-key:}") String groqApiKey,
            @Value("${spring.ai.openai.chat.options.model:llama-3.3-70b-versatile}") String groqModel,
            @Value("${spring.ai.openai.chat.options.max-tokens:2048}") int groqMaxTokens,
            @Value("${spring.ai.openai.chat.options.temperature:0.3}") double groqTemperature) {

        ToolCallingManager toolManager = toolCallingManagerProvider.getIfAvailable(
                () -> ToolCallingManager.builder().build());
        ResponseErrorHandler errorHandler = responseErrorHandlerProvider.getIfAvailable(
                DefaultResponseErrorHandler::new);
        RetryTemplate fastFailRetry = RetryTemplate.builder().maxAttempts(1).build();

        FailoverChatModel.ProviderTarget geminiTarget = null;
        if (geminiEnabled && geminiApiKey != null && !geminiApiKey.isBlank()) {
            geminiTarget = buildOpenAiTarget(
                    "GEMINI",
                    geminiBaseUrl,
                    geminiCompletionsPath,
                    geminiApiKey.trim(),
                    geminiModel,
                    geminiMaxTokens,
                    geminiTemperature,
                    true,
                    toolManager,
                    errorHandler,
                    fastFailRetry);
        }

        FailoverChatModel.ProviderTarget groqTarget = null;
        if (groqEnabled && groqApiKey != null && !groqApiKey.isBlank()) {
            groqTarget = buildOpenAiTarget(
                    "GROQ",
                    groqBaseUrl,
                    "/v1/chat/completions",
                    groqApiKey.trim(),
                    groqModel,
                    groqMaxTokens,
                    groqTemperature,
                    false,
                    toolManager,
                    errorHandler,
                    fastFailRetry);
        }

        List<FailoverChatModel.ProviderTarget> chain = new ArrayList<>();
        if ("GROQ".equalsIgnoreCase(primaryProvider)) {
            if (groqTarget != null) chain.add(groqTarget);
            if (geminiTarget != null) chain.add(geminiTarget);
        } else {
            if (geminiTarget != null) chain.add(geminiTarget);
            if (groqTarget != null) chain.add(groqTarget);
        }

        OllamaChatModel ollamaFallback = ollamaChatModelProvider.getIfAvailable();
        if (ollamaFallback != null) {
            chain.add(new FailoverChatModel.ProviderTarget("OLLAMA", ollamaFallback, "local-ollama", null, null));
        }

        if (chain.isEmpty()) {
            throw new IllegalStateException("No AI chat providers configured (set GEMINI_API_KEY or GROQ_API_KEY)");
        }

        String summary = chain.stream()
                .map(p -> p.getName() + " (" + p.getModelName() + ")")
                .collect(Collectors.joining(" -> "));
        log.info("[AI-Config] Chat provider chain (cooldown={}s): {}", cooldownSeconds, summary);

        return new FailoverChatModel(chain, cooldownSeconds);
    }

    private FailoverChatModel.ProviderTarget buildOpenAiTarget(
            String providerName,
            String baseUrl,
            String completionsPath,
            String apiKey,
            String modelName,
            int maxTokens,
            double temperature,
            boolean attachGeminiThoughtSigInterceptor,
            ToolCallingManager toolManager,
            ResponseErrorHandler errorHandler,
            RetryTemplate retryTemplate) {

        SimpleClientHttpRequestFactory baseFactory = new SimpleClientHttpRequestFactory();
        baseFactory.setConnectTimeout(Duration.ofSeconds(60));
        baseFactory.setReadTimeout(Duration.ofMinutes(5));

        RestClient.Builder restClientBuilder = RestClient.builder()
                .requestFactory(attachGeminiThoughtSigInterceptor
                        ? new BufferingClientHttpRequestFactory(baseFactory)
                        : baseFactory);

        if (attachGeminiThoughtSigInterceptor) {
            restClientBuilder.requestInterceptor(new GeminiThoughtSignatureInterceptor());
        }

        OpenAiApi api = OpenAiApi.builder()
                .baseUrl(baseUrl)
                .apiKey(apiKey)
                .completionsPath(completionsPath)
                .restClientBuilder(restClientBuilder)
                .responseErrorHandler(errorHandler)
                .build();

        OpenAiChatOptions options = new OpenAiChatOptions();
        options.setModel(modelName);
        options.setMaxTokens(maxTokens);
        options.setTemperature(temperature);

        OpenAiChatModel model = OpenAiChatModel.builder()
                .openAiApi(api)
                .defaultOptions(options)
                .toolCallingManager(toolManager)
                .retryTemplate(retryTemplate)
                .build();

        return new FailoverChatModel.ProviderTarget(providerName, model, modelName, maxTokens, temperature);
    }
}
