package com.talent.platform.notificationservice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Service
@RequiredArgsConstructor
@Slf4j
public class IdempotencyService {

    private final StringRedisTemplate redisTemplate;
    private static final String REDIS_PREFIX = "processed:event:";

    public boolean checkAndMarkProcessed(String eventId) {
        String key = REDIS_PREFIX + eventId;

        Boolean wasSet = redisTemplate.opsForValue().setIfAbsent(key, "true", Duration.ofDays(7));

        if (Boolean.TRUE.equals(wasSet)) {
            log.info("[Idempotency] Successfully acquired idempotency lock for eventId={}", eventId);
            return false;
        } else {
            log.warn("[Idempotency] Event already processed or lock held for eventId={}", eventId);
            return true;
        }
    }
}
