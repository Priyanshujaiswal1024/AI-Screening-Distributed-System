//package com.talent.platform.chat.config;
//
//import org.junit.jupiter.api.Test;
//import org.mockito.ArgumentCaptor;
//import org.springframework.ai.chat.messages.AssistantMessage;
//import org.springframework.ai.chat.model.ChatModel;
//import org.springframework.ai.chat.model.ChatResponse;
//import org.springframework.ai.chat.model.Generation;
//import org.springframework.ai.chat.prompt.Prompt;
//import org.springframework.ai.model.tool.ToolCallingChatOptions;
//
//import java.util.List;
//import java.util.Set;
//
//import static org.assertj.core.api.Assertions.assertThat;
//import static org.mockito.ArgumentMatchers.any;
//import static org.mockito.Mockito.*;
//
//class FailoverChatModelTest {
//
//    @Test
//    void toolCallingOptionsPreservedWhenFailingOverFromGeminiToGroq() {
//        ChatModel gemini = mock(ChatModel.class);
//        ChatModel groq = mock(ChatModel.class);
//
//        when(gemini.call(any(Prompt.class)))
//                .thenThrow(new RuntimeException("503 Service Unavailable"));
//        when(groq.call(any(Prompt.class)))
//                .thenReturn(new ChatResponse(List.of(new Generation(new AssistantMessage("tool-fallback-ok")))));
//
//        FailoverChatModel failover = new FailoverChatModel(List.of(
//                new FailoverChatModel.ProviderTarget("GEMINI", gemini, "gemini-3.5-flash-lite", 8192, 0.3),
//                new FailoverChatModel.ProviderTarget("GROQ", groq, "llama-3.3-70b-versatile", 2048, 0.3)
//        ), 60);
//
//        ToolCallingChatOptions toolOpts = ToolCallingChatOptions.builder()
//                .toolNames(Set.of("listAllCandidates", "topCandidates"))
//                .internalToolExecutionEnabled(true)
//                .build();
//
//        ChatResponse resp = failover.call(new Prompt("list candidates", toolOpts));
//
//        assertThat(resp.getResult().getOutput().getText()).isEqualTo("tool-fallback-ok");
//        ArgumentCaptor<Prompt> captor = ArgumentCaptor.forClass(Prompt.class);
//        verify(groq, times(1)).call(captor.capture());
//
//        ToolCallingChatOptions forwarded = (ToolCallingChatOptions) captor.getValue().getOptions();
//        assertThat(forwarded.getModel()).isEqualTo("llama-3.3-70b-versatile");
//        assertThat(forwarded.getToolNames()).containsExactlyInAnyOrder("listAllCandidates", "topCandidates");
//        assertThat(forwarded.isInternalToolExecutionEnabled()).isTrue();
//    }
//
//    @Test
//    void groqConfiguredAsPrimary_runsGroqFirstAndFallsBackToGemini() {
//        ChatModel groq = mock(ChatModel.class);
//        ChatModel gemini = mock(ChatModel.class);
//
//        when(groq.call(any(Prompt.class)))
//                .thenThrow(new RuntimeException("400 tool_use_failed"));
//        when(gemini.call(any(Prompt.class)))
//                .thenReturn(new ChatResponse(List.of(new Generation(new AssistantMessage("gemini-recovered")))));
//
//        FailoverChatModel failover = new FailoverChatModel(List.of(
//                new FailoverChatModel.ProviderTarget("GROQ", groq, "llama-3.3-70b-versatile", 2048, 0.3),
//                new FailoverChatModel.ProviderTarget("GEMINI", gemini, "gemini-3.5-flash-lite", 8192, 0.3)
//        ), 60);
//
//        ChatResponse resp = failover.call(new Prompt("compare candidates"));
//
//        assertThat(resp.getResult().getOutput().getText()).isEqualTo("gemini-recovered");
//        verify(groq, times(1)).call(any(Prompt.class));
//        verify(gemini, times(1)).call(any(Prompt.class));
//    }
//}
