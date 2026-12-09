package com.talent.platform.aiscreening.service;

import com.talent.platform.aiscreening.client.JobDescriptionClient;
import com.talent.platform.aiscreening.dto.ScreeningRequest;
import com.talent.platform.aiscreening.dto.ScreeningResult;
import com.talent.platform.aiscreening.model.ResumeChunk;
import com.talent.platform.aiscreening.repository.ResumeChunkRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OllamaScreeningServiceDbReuseTest {

    @Mock
    private ChatClient chatClient;

    @Mock
    private EmbeddingModel embeddingModel;

    @Mock
    private ResumeChunkRepository chunkRepository;

    @Mock
    private JdbcTemplate jdbcTemplate;

    @Mock
    private JobDescriptionClient jobDescriptionClient;

    @Test
    void screenResume_reusesStoredVectorsAndChunksWithoutCallingEmbeddingModel() {
        SkillNormalizerService normalizer = new SkillNormalizerService();
        OllamaScreeningService service = new OllamaScreeningService(
                chatClient, normalizer, embeddingModel, chunkRepository, jdbcTemplate, jobDescriptionClient);

        UUID resumeId = UUID.randomUUID();
        UUID jobId = UUID.randomUUID();

        when(chunkRepository.findByResumeIdOrderByChunkIndexAsc(resumeId)).thenReturn(List.of(
                ResumeChunk.builder().resumeId(resumeId).chunkIndex(0).content("Built Java Spring Boot microservices").build(),
                ResumeChunk.builder().resumeId(resumeId).chunkIndex(1).content("Deployed with Kafka and Docker").build()
        ));

        when(jobDescriptionClient.getJobEmbedding(jobId)).thenReturn(new float[]{1.0f, 0.0f, 0.0f});
        when(jdbcTemplate.queryForList(anyString(), eq(String.class), eq(resumeId.toString())))
                .thenReturn(List.of("[1.0, 0.0, 0.0]", "[0.0, 1.0, 0.0]"));

        ScreeningRequest req = new ScreeningRequest(resumeId, jobId, "Senior Java Backend Engineer", List.of("Java", "Kafka"));
        ScreeningResult result = service.screenResume(req);

        assertThat(result).isNotNull();
        // Mean vector of [1,0,0] and [0,1,0] is [0.5,0.5,0], normalized -> [1/sqrt(2), 1/sqrt(2), 0]; cos vs [1,0,0] = 0.707
        assertThat(result.getCosineSimilarity()).isEqualTo(0.707);
        verify(chunkRepository).findByResumeIdOrderByChunkIndexAsc(resumeId);
        verify(jobDescriptionClient).getJobEmbedding(jobId);
        verify(embeddingModel, never()).embed(anyString());
    }

    @Test
    void screenResume_fallsBackToEmbeddingModelWhenStoredVectorsMissing() {
        SkillNormalizerService normalizer = new SkillNormalizerService();
        OllamaScreeningService service = new OllamaScreeningService(
                chatClient, normalizer, embeddingModel, chunkRepository, jdbcTemplate, jobDescriptionClient);

        UUID resumeId = UUID.randomUUID();
        UUID jobId = UUID.randomUUID();

        when(chunkRepository.findByResumeIdOrderByChunkIndexAsc(resumeId)).thenReturn(List.of(
                ResumeChunk.builder().resumeId(resumeId).chunkIndex(0).content("Java Developer").build()
        ));
        when(jobDescriptionClient.getJobEmbedding(jobId)).thenReturn(null);
        when(jdbcTemplate.queryForList(anyString(), eq(String.class), eq(resumeId.toString())))
                .thenReturn(List.of());
        when(embeddingModel.embed(anyString())).thenReturn(new float[]{1.0f, 0.0f});

        ScreeningRequest req = new ScreeningRequest(resumeId, jobId, "Java Engineer", List.of("Java"));
        ScreeningResult result = service.screenResume(req);

        assertThat(result.getCosineSimilarity()).isEqualTo(1.0);
        verify(embeddingModel, times(2)).embed(anyString());
    }
}
