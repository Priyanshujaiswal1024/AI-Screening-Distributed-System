package com.talent.platform.chat.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.talent.platform.chat.client.AiScreeningServiceClient;
import com.talent.platform.chat.client.ResumeServiceClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Multi-stage document retriever for recruiter chat.
 * Delegates semantic vector similarity queries to ai-screening-service (the owner of screening_db),
 * preserving strict Database-per-Service isolation and falling back to scoped keyword matching
 * if fewer than MIN_VECTOR_RESULTS chunks are returned.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class HybridRetrievalService {

    private final AiScreeningServiceClient aiScreeningServiceClient;
    private final ResumeServiceClient resumeServiceClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final int TOP_K = 10;
    private static final int RESUME_TOP_K = 5;
    private static final int MIN_VECTOR_RESULTS = 2;

    public List<Document> retrieve(String query, String resumeId) {
        log.info("[HybridRetrieval] resumeId={} query='{}'", resumeId, query);

        List<Document> vectorResults = vectorSearch(query, resumeId);
        log.info("[HybridRetrieval] ai-screening pgvector returned {} docs", vectorResults.size());

        if (vectorResults.size() >= MIN_VECTOR_RESULTS) {
            log.info("[HybridRetrieval] pgvector sufficient — skipping keyword fallback");
            return vectorResults;
        }

        log.warn("[HybridRetrieval] pgvector insufficient ({}) — running scoped keyword fallback", vectorResults.size());
        List<Document> keywordResults = keywordSearch(query, resumeId);
        log.info("[HybridRetrieval] Keyword fallback returned {} docs", keywordResults.size());

        return merge(vectorResults, keywordResults);
    }

    private List<Document> vectorSearch(String query, String resumeId) {
        try {
            int targetTopK = (resumeId != null && !resumeId.isBlank()) ? RESUME_TOP_K : TOP_K;
            UUID recruiterId = ChatContextHolder.getRecruiterId();
            UUID jobId = ChatContextHolder.getJobId();

            var request = new AiScreeningServiceClient.VectorSearchRequest(
                    query,
                    resumeId,
                    recruiterId != null ? recruiterId.toString() : null,
                    jobId != null ? jobId.toString() : null,
                    targetTopK
            );

            List<AiScreeningServiceClient.ScoredChunkDto> hits =
                    aiScreeningServiceClient.searchVectors(request);
            if (hits == null || hits.isEmpty()) {
                return new ArrayList<>();
            }

            List<Document> docs = new ArrayList<>(hits.size());
            for (AiScreeningServiceClient.ScoredChunkDto hit : hits) {
                Map<String, Object> meta = new HashMap<>();
                meta.put("resumeId", hit.resumeId() != null ? hit.resumeId().toString() : resumeId);
                meta.put("chunkIndex", hit.chunkIndex());
                meta.put("source", "ai-screening-pgvector");

                String docId = (hit.id() != null && !hit.id().isBlank())
                        ? hit.id()
                        : ((hit.resumeId() != null ? hit.resumeId() : resumeId) + ":" + hit.chunkIndex());

                docs.add(Document.builder()
                        .id(docId)
                        .text(hit.content() != null ? hit.content() : "")
                        .metadata(meta)
                        .score(hit.similarityScore())
                        .build());
            }
            return docs;
        } catch (Exception e) {
            log.error("[HybridRetrieval] Remote vector search failed: {}", e.getMessage());
            return new ArrayList<>();
        }
    }

    private List<Document> keywordSearch(String query, String resumeId) {
        try {
            List<AiScreeningServiceClient.ChunkDto> chunks = (resumeId != null && !resumeId.isBlank())
                    ? aiScreeningServiceClient.getResumeChunks(resumeId)
                    : fetchScopedChunks();

            if (chunks == null || chunks.isEmpty()) return new ArrayList<>();

            String[] words = query.toLowerCase().replaceAll("[^a-z0-9 ]", "").split("\\s+");
            List<String> keywords = Arrays.stream(words).filter(w -> w.length() > 3).toList();
            if (keywords.isEmpty()) return new ArrayList<>();

            List<Document> results = new ArrayList<>();
            for (AiScreeningServiceClient.ChunkDto chunk : chunks) {
                String lower = chunk.content().toLowerCase();
                if (keywords.stream().anyMatch(lower::contains)) {
                    Map<String, Object> meta = new HashMap<>();
                    String resStr = chunk.resumeId() != null ? chunk.resumeId().toString() : resumeId;
                    meta.put("resumeId", resStr);
                    meta.put("source", "keyword-fallback");
                    meta.put("chunkIndex", chunk.chunkIndex());
                    results.add(Document.builder()
                            .id((resStr != null ? resStr : "unknown") + ":" + chunk.chunkIndex())
                            .text(chunk.content())
                            .metadata(meta)
                            .build());
                    if (results.size() >= TOP_K) break;
                }
            }
            log.info("[HybridRetrieval] Keyword matched {} chunks", results.size());
            return results;
        } catch (Exception e) {
            log.error("[HybridRetrieval] Keyword fallback failed: {}", e.getMessage());
            return new ArrayList<>();
        }
    }

    private List<Document> merge(List<Document> primary, List<Document> fallback) {
        List<Document> merged = new ArrayList<>(primary);
        Set<String> seen = new HashSet<>();
        primary.forEach(d -> seen.add(dedupKey(d)));
        for (Document d : fallback) {
            String key = dedupKey(d);
            if (!seen.contains(key)) {
                merged.add(d);
                seen.add(key);
            }
        }
        return merged;
    }

    private String dedupKey(Document d) {
        String text = d.getText() != null ? d.getText() : "";
        return text.substring(0, Math.min(50, text.length()));
    }

    private List<AiScreeningServiceClient.ChunkDto> fetchScopedChunks() {
        UUID recruiterId = ChatContextHolder.getRecruiterId();
        UUID jobId = ChatContextHolder.getJobId();
        if (recruiterId == null && jobId == null) {
            return aiScreeningServiceClient.getAllChunks();
        }
        try {
            String recIdStr = recruiterId != null ? recruiterId.toString() : null;
            String jobIdStr = jobId != null ? jobId.toString() : null;
            String json = resumeServiceClient.searchCandidates("", recIdStr, jobIdStr);
            JsonNode arr = objectMapper.readTree(json);
            if (!arr.isArray()) {
                return List.of();
            }
            List<AiScreeningServiceClient.ChunkDto> scoped = new ArrayList<>();
            for (JsonNode node : arr) {
                String rid = node.path("resumeId").asText("");
                if (!rid.isBlank()) {
                    scoped.addAll(aiScreeningServiceClient.getResumeChunks(rid));
                }
            }
            return scoped;
        } catch (Exception e) {
            log.warn("[HybridRetrieval] Failed to fetch scoped chunks: {}", e.getMessage());
            return List.of();
        }
    }
}
