package com.talent.platform.aiscreening.messaging;

import java.util.UUID;

public record ResumeUploadedEvent(UUID resumeId, String fileUrl, UUID recruiterId) {}
