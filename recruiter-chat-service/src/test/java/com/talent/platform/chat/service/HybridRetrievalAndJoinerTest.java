//package com.talent.platform.chat.service;
//
//import com.talent.platform.chat.client.AiScreeningServiceClient;
//import com.talent.platform.chat.client.ResumeServiceClient;
//import org.junit.jupiter.api.AfterEach;
//import org.junit.jupiter.api.Test;
//import org.junit.jupiter.api.extension.ExtendWith;
//import org.mockito.ArgumentCaptor;
//import org.mockito.Mock;
//import org.mockito.junit.jupiter.MockitoExtension;
//import org.springframework.ai.document.Document;
//import org.springframework.ai.rag.Query;
//
//import java.util.*;
//
//import static org.assertj.core.api.Assertions.assertThat;
//import static org.mockito.ArgumentMatchers.any;
//import static org.mockito.Mockito.*;
//
//@ExtendWith(MockitoExtension.class)
//class HybridRetrievalAndJoinerTest {
//
//    @Mock
//    private AiScreeningServiceClient aiScreeningServiceClient;
//
//    @Mock
//    private ResumeServiceClient resumeServiceClient;
//
//    @AfterEach
//    void cleanup() {
//        ChatContextHolder.clear();
//    }
//
//    @Test
//    void hybridRetrieval_callsAiScreeningVectorsApiWithTenantScopeAndSkipsFallbackWhenSufficient() {
//        UUID jobId = UUID.randomUUID();
//        UUID recruiterId = UUID.randomUUID();
//        UUID resumeId = UUID.randomUUID();
//        ChatContextHolder.set(jobId, resumeId, recruiterId);
//
//        when(aiScreeningServiceClient.searchVectors(any())).thenReturn(List.of(
//                new AiScreeningServiceClient.ScoredChunkDto("c-1", resumeId, 0, "Built AWS EKS cluster", 0.92),
//                new AiScreeningServiceClient.ScoredChunkDto("c-2", resumeId, 1, "B.Tech CSE Geeta University", 0.85)
//        ));
//
//        HybridRetrievalService retrieval = new HybridRetrievalService(aiScreeningServiceClient, resumeServiceClient);
//        List<Document> docs = retrieval.retrieve("AWS cloud and college projects", resumeId.toString());
//
//        assertThat(docs).hasSize(2);
//        assertThat(docs.get(0).getScore()).isEqualTo(0.92);
//        assertThat(docs.get(0).getMetadata().get("source")).isEqualTo("ai-screening-pgvector");
//
//        ArgumentCaptor<AiScreeningServiceClient.VectorSearchRequest> cap =
//                ArgumentCaptor.forClass(AiScreeningServiceClient.VectorSearchRequest.class);
//        verify(aiScreeningServiceClient).searchVectors(cap.capture());
//        assertThat(cap.getValue().resumeId()).isEqualTo(resumeId.toString());
//        assertThat(cap.getValue().recruiterId()).isEqualTo(recruiterId.toString());
//        assertThat(cap.getValue().jobId()).isEqualTo(jobId.toString());
//        assertThat(cap.getValue().topK()).isEqualTo(5);
//
//        verify(aiScreeningServiceClient, never()).getResumeChunks(anyString());
//    }
//
//    @Test
//    void hybridRetrieval_triggersScopedKeywordFallbackWhenRemoteVectorSearchReturnsTooFewHits() {
//        UUID jobId = UUID.randomUUID();
//        UUID recruiterId = UUID.randomUUID();
//        UUID scopedResumeId = UUID.randomUUID();
//        ChatContextHolder.set(jobId, null, recruiterId);
//
//        when(aiScreeningServiceClient.searchVectors(any())).thenReturn(List.of());
//        when(resumeServiceClient.searchCandidates("", recruiterId.toString(), jobId.toString()))
//                .thenReturn("[{\"resumeId\":\"" + scopedResumeId + "\"}]");
//        when(aiScreeningServiceClient.getResumeChunks(scopedResumeId.toString()))
//                .thenReturn(List.of(new AiScreeningServiceClient.ChunkDto(
//                        scopedResumeId, 0, "Spring Boot Kafka backend microservices architecture")));
//
//        HybridRetrievalService retrieval = new HybridRetrievalService(aiScreeningServiceClient, resumeServiceClient);
//        List<Document> docs = retrieval.retrieve("Spring Boot microservices", null);
//
//        assertThat(docs).hasSize(1);
//        assertThat(docs.get(0).getScore()).isNull();
//        verify(aiScreeningServiceClient, never()).getAllChunks();
//        verify(aiScreeningServiceClient).getResumeChunks(scopedResumeId.toString());
//    }
//
//    @Test
//    void documentJoiner_fusesMultiQueryResultsViaRrfAndSlicesTop5WithSimilarityTieBreak() {
//        Document c1Low  = Document.builder().id("c-1").text("AWS EC2 microservices").metadata(Map.of("k", "v")).score(0.84).build();
//        Document c1High = Document.builder().id("c-1").text("AWS EC2 microservices").score(0.92).build();
//        Document c2     = Document.builder().id("c-2").text("Geeta University B.Tech").score(0.88).build();
//        Document c3     = Document.builder().id("c-3").text("Annual Cricket fest").score(0.45).build();
//        Document c4     = Document.builder().id("c-4").text("Terraform cloud pipeline").score(0.81).build();
//        Document c5     = Document.builder().id("c-5").text("Docker Kubernetes setup").score(0.79).build();
//        Document c6     = Document.builder().id("c-6").text("Redis ZSET ranking").score(0.75).build();
//
//        Map<Query, List<List<Document>>> docsMap = new LinkedHashMap<>();
//        docsMap.put(new Query("q1"), List.of(List.of(c1Low, c2, c4)));
//        docsMap.put(new Query("q2"), List.of(List.of(c1High, c3, c5, c6)));
//
//        DocumentJoinerService joiner = new DocumentJoinerService();
//        List<Document> top5 = joiner.join(docsMap);
//
//        assertThat(top5).hasSize(5);
//        assertThat(top5.get(0).getId()).isEqualTo("c-1");
//        assertThat(top5.get(0).getScore()).isEqualTo(0.92);
//        assertThat(top5.get(0).getMetadata()).containsKey("rrfScore");
//
//        assertThat(top5).extracting(Document::getId).containsExactly("c-1", "c-2", "c-3", "c-4", "c-5");
//    }
//}
