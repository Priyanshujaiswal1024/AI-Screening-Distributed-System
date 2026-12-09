package com.talent.platform.aiscreening.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.model.tool.ToolCallingChatOptions;
import org.springframework.ai.openai.OpenAiChatOptions;
import reactor.core.publisher.Flux;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

@Slf4j
public class FailoverChatModel implements ChatModel {

    public static final class ProviderTarget {
        private final String name;
        private final ChatModel chatModel;
        private final String modelName;
        private final Integer maxTokens;
        private final Double temperature;
        private final AtomicLong cooldownUntilMs = new AtomicLong(0L);

        public ProviderTarget(String name, ChatModel chatModel, String modelName, Integer maxTokens, Double temperature) {
            this.name = name;
            this.chatModel = chatModel;
            this.modelName = modelName;
            this.maxTokens = maxTokens;
            this.temperature = temperature;
        }

        public String getName() { return name; }
        public ChatModel getChatModel() { return chatModel; }
        public String getModelName() { return modelName; }
        public Integer getMaxTokens() { return maxTokens; }
        public Double getTemperature() { return temperature; }

        public boolean isInCooldown(long nowMs) {
            return cooldownUntilMs.get() > nowMs;
        }

        public void markCooldown(long durationMs) {
            if (durationMs > 0) {
                cooldownUntilMs.set(System.currentTimeMillis() + durationMs);
            }
        }

        public void clearCooldown() {
            cooldownUntilMs.set(0L);
        }
    }

    private final List<ProviderTarget> providers;
    private final long cooldownMillis;

    public FailoverChatModel(List<ProviderTarget> providers, long cooldownSeconds) {
        if (providers == null || providers.isEmpty()) {
            throw new IllegalArgumentException("At least one AI provider target is required");
        }
        this.providers = List.copyOf(providers);
        this.cooldownMillis = Math.max(0L, cooldownSeconds) * 1000L;
    }

    @Override
    public ChatResponse call(Prompt prompt) {
        List<ProviderTarget> order = executionOrder();
        RuntimeException lastError = null;

        for (int i = 0; i < order.size(); i++) {
            ProviderTarget target = order.get(i);
            Prompt adaptedPrompt = adaptPrompt(prompt, target);
            try {
                ChatResponse response = target.getChatModel().call(adaptedPrompt);
                target.clearCooldown();
                if (i > 0) {
                    log.info("[AI-Failover] Fallback provider [{}] ({}) succeeded.", target.getName(), target.getModelName());
                }
                return response;
            } catch (RuntimeException ex) {
                lastError = ex;
                if (shouldCooldown(ex)) {
                    target.markCooldown(cooldownMillis);
                    log.warn("[AI-Failover] Provider [{}] ({}) failed ({}); entering {}s cooldown and trying next provider.",
                            target.getName(), target.getModelName(), summarizeError(ex), cooldownMillis / 1000);
                } else {
                    log.warn("[AI-Failover] Provider [{}] ({}) failed ({}); trying next provider.",
                            target.getName(), target.getModelName(), summarizeError(ex));
                }
            }
        }
        throw lastError != null ? lastError : new IllegalStateException("All AI providers failed");
    }

    @Override
    public Flux<ChatResponse> stream(Prompt prompt) {
        List<ProviderTarget> order = executionOrder();
        return streamWithFallback(prompt, order, 0);
    }

    private Flux<ChatResponse> streamWithFallback(Prompt prompt, List<ProviderTarget> order, int index) {
        ProviderTarget target = order.get(index);
        Prompt adapted = adaptPrompt(prompt, target);
        Flux<ChatResponse> current = target.getChatModel().stream(adapted)
                .doOnComplete(target::clearCooldown);

        if (index + 1 >= order.size()) {
            return current;
        }
        return current.onErrorResume(ex -> {
            if (shouldCooldown(ex)) {
                target.markCooldown(cooldownMillis);
            }
            log.warn("[AI-Failover] Stream failed on [{}], failing over to [{}]: {}",
                    target.getName(), order.get(index + 1).getName(), summarizeError(ex));
            return streamWithFallback(prompt, order, index + 1);
        });
    }

    @Override
    public ChatOptions getDefaultOptions() {
        ProviderTarget primary = providers.get(0);
        OpenAiChatOptions opts = new OpenAiChatOptions();
        opts.setModel(primary.getModelName());
        if (primary.getMaxTokens() != null) {
            opts.setMaxTokens(primary.getMaxTokens());
        }
        if (primary.getTemperature() != null) {
            opts.setTemperature(primary.getTemperature());
        }
        return opts;
    }

    private List<ProviderTarget> executionOrder() {
        long now = System.currentTimeMillis();
        List<ProviderTarget> healthy = new ArrayList<>(providers.size());
        List<ProviderTarget> cooling = new ArrayList<>(providers.size());
        for (ProviderTarget p : providers) {
            if (p.isInCooldown(now)) {
                cooling.add(p);
            } else {
                healthy.add(p);
            }
        }
        List<ProviderTarget> order = new ArrayList<>(providers.size());
        order.addAll(healthy);
        order.addAll(cooling);
        return order;
    }

    private Prompt adaptPrompt(Prompt original, ProviderTarget target) {
        ChatOptions origOpts = original.getOptions();
        OpenAiChatOptions adapted = new OpenAiChatOptions();

        if (origOpts instanceof OpenAiChatOptions openAiOpts) {
            adapted = openAiOpts.copy();
        } else if (origOpts instanceof ToolCallingChatOptions toolOpts) {
            adapted.setTemperature(toolOpts.getTemperature());
            adapted.setTopP(toolOpts.getTopP());
            adapted.setStopSequences(toolOpts.getStopSequences());
            adapted.setToolCallbacks(toolOpts.getToolCallbacks());
            adapted.setToolNames(toolOpts.getToolNames());
            adapted.setInternalToolExecutionEnabled(toolOpts.isInternalToolExecutionEnabled());
            adapted.setToolContext(toolOpts.getToolContext());
        } else if (origOpts != null) {
            adapted.setTemperature(origOpts.getTemperature());
            adapted.setTopP(origOpts.getTopP());
            adapted.setStopSequences(origOpts.getStopSequences());
        }

        if (target.getModelName() != null && !target.getModelName().isBlank()) {
            adapted.setModel(target.getModelName());
        }
        if (target.getMaxTokens() != null) {
            adapted.setMaxTokens(target.getMaxTokens());
        }
        if (adapted.getTemperature() == null && target.getTemperature() != null) {
            adapted.setTemperature(target.getTemperature());
        }
        return new Prompt(original.getInstructions(), adapted);
    }

    private boolean shouldCooldown(Throwable ex) {
        String msg = ex.getMessage() != null ? ex.getMessage().toLowerCase(Locale.ROOT) : "";
        return msg.contains("429")
                || msg.contains("rate limit")
                || msg.contains("rate_limit")
                || msg.contains("quota")
                || msg.contains("resource_exhausted")
                || msg.contains("401")
                || msg.contains("403")
                || msg.contains("500")
                || msg.contains("502")
                || msg.contains("503")
                || msg.contains("504")
                || msg.contains("timed out")
                || msg.contains("timeout")
                || msg.contains("connection refused")
                || msg.contains("i/o error");
    }

    private String summarizeError(Throwable ex) {
        String msg = ex.getMessage();
        if (msg == null || msg.isBlank()) {
            return ex.getClass().getSimpleName();
        }
        return msg.length() > 160 ? msg.substring(0, 160) + "..." : msg;
    }
}
