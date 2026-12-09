package com.talent.platform.aiscreening.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InternalVectorsControllerTest {

    @Mock
    private VectorStore vectorStore;

    @Test
    void searchVectors_scopesByResumeIdAndMapsScoredChunks() {
        UUID resumeId = UUID.randomUUID();
        Document hit = Document.builder()
                .id("vec-1")
                .text("Built microservices on AWS EC2 and EKS")
                .metadata(Map.of("resumeId", resumeId.toString(), "chunkIndex", 2))
                .score(0.91)
                .build();

        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(hit));

        InternalVectorsController controller = new InternalVectorsController(vectorStore);
        var resp = controller.searchVectors(new InternalVectorsController.VectorSearchRequest(
                "AWS cloud projects", resumeId.toString(), "rec-1", "job-1", 5));

        assertThat(resp.getBody()).hasSize(1);
        var dto = resp.getBody().get(0);
        assertThat(dto.id()).isEqualTo("vec-1");
        assertThat(dto.resumeId()).isEqualTo(resumeId);
        assertThat(dto.chunkIndex()).isEqualTo(2);
        assertThat(dto.content()).contains("AWS EC2");
        assertThat(dto.similarityScore()).isEqualTo(0.91);

        ArgumentCaptor<SearchRequest> captor = ArgumentCaptor.forClass(SearchRequest.class);
        verify(vectorStore).similaritySearch(captor.capture());
        assertThat(captor.getValue().getTopK()).isEqualTo(5);
        assertThat(captor.getValue().getFilterExpression()).isNotNull();
    }

    @Test
    void searchVectors_scopesByRecruiterAndJobWhenResumeIdAbsent() {
        UUID resumeId = UUID.randomUUID();
        Document hit = Document.builder()
                .id("vec-2")
                .text("Spring Boot and Kafka experience")
                .metadata(Map.of("resumeId", resumeId.toString(), "chunkIndex", "1"))
                .score(0.84)
                .build();

        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(hit));

        InternalVectorsController controller = new InternalVectorsController(vectorStore);
        var resp = controller.searchVectors(new InternalVectorsController.VectorSearchRequest(
                "Kafka architecture", null, "rec-101", "job-555", 10));

        assertThat(resp.getBody()).hasSize(1);
        assertThat(resp.getBody().get(0).chunkIndex()).isEqualTo(1);

        ArgumentCaptor<SearchRequest> captor = ArgumentCaptor.forClass(SearchRequest.class);
        verify(vectorStore).similaritySearch(captor.capture());
        assertThat(captor.getValue().getFilterExpression()).isNotNull();
    }

    @Test
    void searchVectors_returnsEmptyListOnBlankQueryOrVectorStoreFailure() {
        InternalVectorsController controller = new InternalVectorsController(vectorStore);

        assertThat(controller.searchVectors(new InternalVectorsController.VectorSearchRequest(
                "   ", null, null, null, 5)).getBody()).isEmpty();
        verifyNoInteractions(vectorStore);

        when(vectorStore.similaritySearch(any(SearchRequest.class)))
                .thenThrow(new RuntimeException("pgvector offline"));

        assertThat(controller.searchVectors(new InternalVectorsController.VectorSearchRequest(
                "Java skills", "res-1", null, null, 5)).getBody()).isEmpty();
    }
}
