package com.talent.platform.chat.service;

import java.util.UUID;

public class ChatContextHolder {

    private static final ThreadLocal<UUID> currentJobId = new ThreadLocal<>();
    private static final ThreadLocal<UUID> currentResumeId = new ThreadLocal<>();
    private static final ThreadLocal<UUID> currentRecruiterId = new ThreadLocal<>();

    public static void set(UUID jobId, UUID resumeId) {
        set(jobId, resumeId, null);
    }

    public static void set(UUID jobId, UUID resumeId, UUID recruiterId) {
        currentJobId.set(jobId);
        currentResumeId.set(resumeId);
        currentRecruiterId.set(recruiterId);
    }

    public static UUID getJobId() {
        return currentJobId.get();
    }

    public static UUID getResumeId() {
        return currentResumeId.get();
    }

    public static UUID getRecruiterId() {
        return currentRecruiterId.get();
    }

    public static void clear() {
        currentJobId.remove();
        currentResumeId.remove();
        currentRecruiterId.remove();
    }
}
