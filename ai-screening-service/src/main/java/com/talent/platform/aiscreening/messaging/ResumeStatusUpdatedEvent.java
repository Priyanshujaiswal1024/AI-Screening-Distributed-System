package com.talent.platform.aiscreening.messaging;

import java.util.UUID;

public record ResumeStatusUpdatedEvent(
        UUID resumeId,
        String status
) {}
