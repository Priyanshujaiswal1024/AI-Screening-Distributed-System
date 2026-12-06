package com.talent.platform.chat.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@Slf4j
public class DocumentJoinerService {

    public List<Document> join(List<List<Document>> retrievalResults) {
        log.info("[DocumentJoiner] Joining {} retrieval result sets", retrievalResults.size());

        Map<String, Double> rrfScores  = new LinkedHashMap<>();
        Map<String, Document> docById  = new LinkedHashMap<>();

        int k = 60;

        for (List<Document> results : retrievalResults) {
            for (int rank = 0; rank < results.size(); rank++) {
                Document doc = results.get(rank);
                String docId = getDocId(doc);
                docById.put(docId, doc);
                double rrfScore = 1.0 / (k + rank + 1);
                rrfScores.merge(docId, rrfScore, Double::sum);
            }
        }

        List<Map.Entry<String, Double>> sorted = new ArrayList<>(rrfScores.entrySet());
        sorted.sort(Map.Entry.<String, Double>comparingByValue().reversed());

        List<Document> joined = new ArrayList<>();
        for (Map.Entry<String, Double> entry : sorted) {
            Document doc = docById.get(entry.getKey());
            doc.getMetadata().put("rrfScore", entry.getValue());
            joined.add(doc);
            log.debug("[DocumentJoiner] docId={} rrfScore={:.4f} preview='{}'",
                    entry.getKey(),
                    entry.getValue(),
                    preview(doc.getText()));
        }

        log.info("[DocumentJoiner] Merged {} unique documents from {} result sets",
                joined.size(), retrievalResults.size());
        return joined;
    }

    private String getDocId(Document doc) {

        if (doc.getId() != null && !doc.getId().isBlank()) return doc.getId();
        return String.valueOf(doc.getText().hashCode());
    }

    private String preview(String text) {
        return text.substring(0, Math.min(80, text.length())).replace("\n", " ");
    }
}
