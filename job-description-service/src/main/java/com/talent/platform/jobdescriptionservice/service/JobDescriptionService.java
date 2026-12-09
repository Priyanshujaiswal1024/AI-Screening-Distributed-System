package com.talent.platform.jobdescriptionservice.service;

import com.talent.platform.jobdescriptionservice.dto.CreateJobRequest;
import com.talent.platform.jobdescriptionservice.model.JobDescription;
import com.talent.platform.jobdescriptionservice.repository.JobDescriptionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.document.Document;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class JobDescriptionService {

    private final JobDescriptionRepository repository;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final VectorStore vectorStore;
    private final EmbeddingModel embeddingModel;
    private final JdbcTemplate jdbcTemplate;

    @Transactional
    public JobDescription createJob(CreateJobRequest request) {
        JobDescription jd = JobDescription.builder()
                .recruiterId(request.getRecruiterId())
                .title(request.getTitle())
                .rawText(request.getRawText())
                .keySkills(request.getKeySkills())
                .minExperienceYears(request.getMinExperienceYears())
                .employmentType(request.getEmploymentType())
                .workMode(request.getWorkMode())
                .location(request.getLocation())
                .build();

        JobDescription saved = repository.save(jd);
        log.info("Job description created: id={} title={}", saved.getId(), saved.getTitle());

        indexJobEmbedding(saved);

        publishEvent("JOB_CREATED", saved.getId(), saved.getTitle(), saved.getRecruiterId());

        return saved;
    }

    public JobDescription getById(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Job not found: " + id));
    }

    public List<JobDescription> getByRecruiter(UUID recruiterId) {
        return repository.findByRecruiterId(recruiterId);
    }

    public List<JobDescription> getAllJobs() {
        return repository.findAll();
    }

    @Transactional
    public JobDescription updateJob(UUID id, CreateJobRequest request) {
        JobDescription existing = getById(id);
        existing.setTitle(request.getTitle());
        existing.setRawText(request.getRawText());
        existing.setKeySkills(request.getKeySkills());
        existing.setMinExperienceYears(request.getMinExperienceYears());
        existing.setEmploymentType(request.getEmploymentType());
        existing.setWorkMode(request.getWorkMode());
        existing.setLocation(request.getLocation());
        JobDescription updated = repository.save(existing);
        deleteJobEmbedding(updated.getId());
        indexJobEmbedding(updated);
        publishEvent("JOB_UPDATED", updated.getId(), updated.getTitle(), updated.getRecruiterId());
        return updated;
    }

    @Transactional
    public void deleteJob(UUID id) {
        if (repository.existsById(id)) {
            deleteJobEmbedding(id);
            repository.deleteById(id);
            publishEvent("JOB_DELETED", id, "", null);
        }
    }

    private void indexJobEmbedding(JobDescription jd) {
        try {
            String embeddingText = buildEmbeddingText(jd);
            if (embeddingText.isBlank()) {
                return;
            }
            Map<String, Object> metadata = new HashMap<>();
            metadata.put("jobId",          jd.getId().toString());
            metadata.put("recruiterId",    jd.getRecruiterId().toString());
            metadata.put("title",          jd.getTitle() != null ? jd.getTitle() : "");
            metadata.put("employmentType", jd.getEmploymentType() != null ? jd.getEmploymentType() : "");
            metadata.put("workMode",       jd.getWorkMode() != null ? jd.getWorkMode() : "");
            metadata.put("source",         "job-description");

            vectorStore.add(List.of(new Document(embeddingText, metadata)));
            log.info("JD embedded (rawText + skills) in pgvector: jobId={}", jd.getId());
        } catch (Exception e) {
            log.warn("Failed to embed JD {}: {}", jd.getId(), e.getMessage());
        }
    }

    private void deleteJobEmbedding(UUID jobId) {
        try {
            jdbcTemplate.update(
                    "DELETE FROM vector_store WHERE metadata->>'jobId' = ? AND metadata->>'source' = 'job-description'",
                    jobId.toString());
        } catch (Exception e) {
            log.warn("Failed to delete JD embedding {}: {}", jobId, e.getMessage());
        }
    }

    private String buildEmbeddingText(JobDescription jd) {
        StringBuilder sb = new StringBuilder();
        if (jd.getTitle() != null && !jd.getTitle().isBlank()) {
            sb.append(jd.getTitle()).append("\n");
        }
        if (jd.getRawText() != null && !jd.getRawText().isBlank()) {
            sb.append(jd.getRawText());
        }
        if (jd.getKeySkills() != null && !jd.getKeySkills().isEmpty()) {
            sb.append("\nRequired Skills: ").append(String.join(", ", jd.getKeySkills()));
        }
        return sb.toString().trim();
    }

    private void publishEvent(String type, UUID jobId, String title, UUID recruiterId) {
        try {
            Map<String, Object> event = new HashMap<>();
            event.put("eventType",   type);
            event.put("jobId",       jobId.toString());
            event.put("title",       title);
            if (recruiterId != null)
                event.put("recruiterId", recruiterId.toString());
            kafkaTemplate.send("job-events", jobId.toString(), event);
        } catch (Exception e) {
            log.warn("Failed to publish job event {}: {}", type, e.getMessage());
        }
    }
}
