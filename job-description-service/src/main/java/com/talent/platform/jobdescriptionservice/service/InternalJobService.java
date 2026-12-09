package com.talent.platform.jobdescriptionservice.service;

import com.talent.platform.jobdescriptionservice.dto.JobDetailsDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class InternalJobService {

    private final JdbcTemplate jdbcTemplate;

    public JobDetailsDto getJobDetails(UUID jobId) {
        String title;
        try {
            title = jdbcTemplate.queryForObject(
                    "SELECT title FROM job_descriptions WHERE id = ?",
                    String.class, jobId);
        } catch (Exception e) {
            log.warn("[InternalJobService] Job not found: {}", jobId);
            return new JobDetailsDto(jobId, "Unknown Position", List.of());
        }

        List<String> skills = jdbcTemplate.queryForList(
                "SELECT skill FROM job_skills WHERE job_description_id = ? ORDER BY skill",
                String.class, jobId);

        log.info("[InternalJobService] jobId={} title='{}' skills={}", jobId, title, skills.size());
        return new JobDetailsDto(jobId, title, skills);
    }

    public float[] getJobEmbedding(UUID jobId) {
        try {
            List<String> rows = jdbcTemplate.queryForList(
                    "SELECT embedding::text FROM vector_store WHERE metadata->>'jobId' = ? AND metadata->>'source' = 'job-description' LIMIT 1",
                    String.class, jobId.toString());
            if (rows.isEmpty() || rows.get(0) == null) {
                return null;
            }
            return parsePgVector(rows.get(0));
        } catch (Exception e) {
            log.warn("[InternalJobService] Failed to fetch embedding for jobId={}: {}", jobId, e.getMessage());
            return null;
        }
    }

    private float[] parsePgVector(String raw) {
        String trimmed = raw.trim();
        if (trimmed.startsWith("[")) trimmed = trimmed.substring(1);
        if (trimmed.endsWith("]")) trimmed = trimmed.substring(0, trimmed.length() - 1);
        if (trimmed.isBlank()) return null;
        String[] parts = trimmed.split(",");
        float[] vec = new float[parts.length];
        for (int i = 0; i < parts.length; i++) {
            vec[i] = Float.parseFloat(parts[i].trim());
        }
        return vec;
    }
}
