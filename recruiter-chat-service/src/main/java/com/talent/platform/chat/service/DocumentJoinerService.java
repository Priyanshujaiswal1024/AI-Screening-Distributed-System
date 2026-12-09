package com.talent.platform.chat.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.ai.rag.Query;
import org.springframework.ai.rag.retrieval.join.DocumentJoiner;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Deduplicates, fuses, and slices ranked document lists from multiple expanded queries
 * using Reciprocal Rank Fusion (RRF, k = 60), breaking identical RRF ties by
 * pgvector cosine similarity score and returning at most TOP_K chunks.
 */
@Service
@Slf4j
public class DocumentJoinerService implements DocumentJoiner {

    private static final int RRF_K = 60;
    private static final int TOP_K = 5;

    @Override
    public List<Document> join(Map<Query, List<List<Document>>> documentsForQuery) {
        if (documentsForQuery == null || documentsForQuery.isEmpty()) {
            return List.of();
        }
        List<List<Document>> allResults = new ArrayList<>();
        for (List<List<Document>> perQueryLists : documentsForQuery.values()) {
            if (perQueryLists != null) {
                allResults.addAll(perQueryLists);
            }
        }
        return join(allResults);
    }

    public List<Document> join(List<List<Document>> retrievalResults) {
        if (retrievalResults == null || retrievalResults.isEmpty()) {
            return List.of();
        }
        log.info("[DocumentJoiner] Joining {} retrieval result sets via RRF (k={}, topK={})",
                retrievalResults.size(), RRF_K, TOP_K);

        Map<String, Double> rrfScores = new LinkedHashMap<>();
        Map<String, Document> docById = new LinkedHashMap<>();

        for (List<Document> results : retrievalResults) {
            if (results == null) continue;
            for (int rank = 0; rank < results.size(); rank++) {
                Document doc = results.get(rank);
                if (doc == null) continue;
                String docId = getDocId(doc);
                docById.merge(docId, doc, DocumentJoinerService::preferHigherScore);
                double rrfScore = 1.0 / (RRF_K + rank + 1);
                rrfScores.merge(docId, rrfScore, Double::sum);
            }
        }

        Comparator<Map.Entry<String, Double>> rrfThenSimilarity = Map.Entry
                .<String, Double>comparingByValue(Comparator.reverseOrder())
                .thenComparing(e -> docById.get(e.getKey()).getScore(),
                        Comparator.nullsLast(Comparator.reverseOrder()));

        List<Document> joined = rrfScores.entrySet().stream()
                .sorted(rrfThenSimilarity)
                .limit(TOP_K)
                .map(entry -> {
                    Document enriched = withRrfScore(docById.get(entry.getKey()), entry.getValue());
                    log.debug("[DocumentJoiner] docId={} rrfScore={} simScore={} preview='{}'",
                            entry.getKey(),
                            String.format("%.4f", entry.getValue()),
                            enriched.getScore(),
                            preview(enriched.getText()));
                    return enriched;
                })
                .toList();

        log.info("[DocumentJoiner] Selected top {} unique documents from {} candidates across {} result sets",
                joined.size(), rrfScores.size(), retrievalResults.size());
        return joined;
    }

    private static Document preferHigherScore(Document existing, Document candidate) {
        if (existing.getScore() == null) {
            return candidate.getScore() != null ? candidate : existing;
        }
        if (candidate.getScore() != null && candidate.getScore() > existing.getScore()) {
            return candidate;
        }
        return existing;
    }

    private static Document withRrfScore(Document doc, Double rrfScore) {
        try {
            doc.getMetadata().put("rrfScore", rrfScore);
            return doc;
        } catch (UnsupportedOperationException ex) {
            Map<String, Object> copyMeta = new HashMap<>(doc.getMetadata());
            copyMeta.put("rrfScore", rrfScore);
            return Document.builder()
                    .id(doc.getId())
                    .text(doc.getText())
                    .metadata(copyMeta)
                    .score(doc.getScore())
                    .build();
        }
    }

    private String getDocId(Document doc) {
        if (doc.getId() != null && !doc.getId().isBlank()) return doc.getId();
        String text = doc.getText() != null ? doc.getText() : "";
        return String.valueOf(text.hashCode());
    }

    private String preview(String text) {
        if (text == null) return "";
        return text.substring(0, Math.min(80, text.length())).replace("\n", " ");
    }
}
