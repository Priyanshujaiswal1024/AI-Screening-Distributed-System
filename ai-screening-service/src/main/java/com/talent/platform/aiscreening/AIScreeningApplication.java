package com.talent.platform.aiscreening;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class AIScreeningApplication {
    public static void main(String[] args) {
        SpringApplication.run(AIScreeningApplication.class, args);
    }
}
