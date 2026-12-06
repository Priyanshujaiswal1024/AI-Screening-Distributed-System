package com.talent.platform.candidaterankingservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;
import java.util.UUID;

@FeignClient(name = "ai-screening-service", path = "/internal", contextId = "chunkClient")
public interface ResumeServiceClient {

    @GetMapping("/chunks/{resumeId}/text")
    List<String> getResumeChunks(@PathVariable("resumeId") UUID resumeId);
}
