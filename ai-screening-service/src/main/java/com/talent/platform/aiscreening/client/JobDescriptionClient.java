package com.talent.platform.aiscreening.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;
import java.util.UUID;

@FeignClient(
        name = "job-description-service",
        path = "/internal",
        configuration = FeignClientConfig.class
)
public interface JobDescriptionClient {

    @GetMapping("/jobs/{jobId}/details")
    JobDetailsDto getJobDetails(@PathVariable("jobId") UUID jobId);

    @GetMapping("/jobs/{jobId}/text")
    String getJobText(@PathVariable("jobId") UUID jobId);

    @GetMapping("/jobs/{jobId}/embedding")
    float[] getJobEmbedding(@PathVariable("jobId") UUID jobId);

    record JobDetailsDto(
            UUID jobId,
            String title,
            List<String> requiredSkills
    ) {}
}
