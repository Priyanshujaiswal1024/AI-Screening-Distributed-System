package com.talent.platform.aiscreening.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.Filter;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Internal semantic vector search API owned by ai-screening-service.
 * Exposes tenant- and resume-scoped pgvector cosine similarity queries over screening_db
 * so downstream services (e.g., recruiter-chat-service) never touch screening_db directly.
 */
@RestController
@RequestMapping("/internal/vectors")
@RequiredArgsConstructor
@Slf4j
public class InternalVectorsController {

    private static final int DEFAULT_TOP_K = 5;
    private static final int MAX_TOP_K = 50;

    private final VectorStore vectorStore;

    @PostMapping("/search")
    public ResponseEntity<List<ScoredChunkDto>> searchVectors(
            @RequestBody(required = false) VectorSearchRequest request) {
        if (request == null || request.queryText() == null || request.queryText().isBlank()) {
            return ResponseEntity.ok(List.of());
        }

        int effectiveTopK = (request.topK() != null && request.topK() > 0)
                ? Math.min(request.topK(), MAX_TOP_K)
                : DEFAULT_TOP_K;

        SearchRequest.Builder builder = SearchRequest.builder()
                .query(request.queryText())
                .topK(effectiveTopK);

        Filter.Expression filter = buildFilterExpression(
                request.resumeId(), request.recruiterId(), request.jobId());
        if (filter != null) {
            builder.filterExpression(filter);
        }

        try {
            List<Document> docs = vectorStore.similaritySearch(builder.build());
            if (docs == null || docs.isEmpty()) {
                return ResponseEntity.ok(List.of());
            }

            List<ScoredChunkDto> results = docs.stream()
                    .map(doc -> toScoredChunk(doc, request.resumeId()))
                    .toList();

            log.info("[InternalVectors] query='{}' resumeId={} recruiterId={} jobId={} -> {} scored chunks",
                    truncate(request.queryText(), 60),
                    request.resumeId(), request.recruiterId(), request.jobId(), results.size());
            return ResponseEntity.ok(results);
        } catch (Exception e) {
            log.warn("[InternalVectors] pgvector similaritySearch failed: {}", e.getMessage());
            return ResponseEntity.ok(List.of());
        }
    }

    private Filter.Expression buildFilterExpression(String resumeId, String recruiterId, String jobId) {
        var fb = new FilterExpressionBuilder();
        if (hasText(resumeId)) {
            return fb.eq("resumeId", resumeId.trim()).build();
        }
        if (hasText(recruiterId) && hasText(jobId)) {
            return fb.and(
                    fb.eq("recruiterId", recruiterId.trim()),
                    fb.eq("jobId", jobId.trim())).build();
        }
        if (hasText(recruiterId)) {
            return fb.eq("recruiterId", recruiterId.trim()).build();
        }
        if (hasText(jobId)) {
            return fb.eq("jobId", jobId.trim()).build();
        }
        return null;
    }

    private ScoredChunkDto toScoredChunk(Document doc, String fallbackResumeId) {
        Map<String, Object> meta = doc.getMetadata();
        UUID parsedResumeId = parseUuid(meta != null ? meta.get("resumeId") : null, fallbackResumeId);
        int chunkIndex = parseInt(meta != null ? meta.get("chunkIndex") : null, 0);
        String id = (doc.getId() != null && !doc.getId().isBlank())
                ? doc.getId()
                : ((parsedResumeId != null ? parsedResumeId.toString() : "unknown") + ":" + chunkIndex);
        String content = doc.getText() != null ? doc.getText() : "";
        return new ScoredChunkDto(id, parsedResumeId, chunkIndex, content, doc.getScore());
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static UUID parseUuid(Object candidate, String fallback) {
        for (Object raw : new Object[]{candidate, fallback}) {
            if (raw != null && !raw.toString().isBlank()) {
                try {
                    return UUID.fromString(raw.toString().trim());
                } catch (IllegalArgumentException ignored) { }
            }
        }
        return null;
    }

    private static int parseInt(Object raw, int defaultValue) {
        if (raw instanceof Number num) {
            return num.intValue();
        }
        if (raw != null) {
            try {
                return Integer.parseInt(raw.toString().trim());
            } catch (NumberFormatException ignored) { }
        }
        return defaultValue;
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max) + "...";
    }

    public record VectorSearchRequest(
            String queryText,
            String resumeId,
            String recruiterId,
            String jobId,
            Integer topK
    ) {}

    public record ScoredChunkDto(
            String id,
            UUID resumeId,
            int chunkIndex,
            String content,
            Double similarityScore
    ) {}
}
