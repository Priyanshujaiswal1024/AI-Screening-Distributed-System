package com.talent.platform.jobdescriptionservice.dto;

import java.util.List;
import java.util.UUID;

public record JobDetailsDto(UUID jobId, String title, List<String> requiredSkills) {}
