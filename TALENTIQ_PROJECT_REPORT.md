# TalentIQ: A Distributed Event-Driven AI Resume Screening & Talent Intelligence Platform

> **Project Title:** TalentIQ — Enterprise Microservices AI Resume Screening, Hybrid Ranking & Agentic RAG Copilot Platform  
> **Architecture:** 11 Spring Boot Microservices · Apache Kafka Event Mesh · Multi-Stage `pgvector` RAG · React 18 SPA · AWS EKS (Terraform & Kubernetes)  
> **Core Stack:** Java 21 LTS · Spring Boot `3.4.0` · Spring Cloud `2024.0.0` · Spring AI `1.0.0` · PostgreSQL 16 (`pgvector`) · Redis 7 · Groq Cloud / Ollama  
> **Workspace:** `c:\Users\HP\Downloads\AI_Screeming`  

---

## Table of Contents

1. [Abstract](#abstract)
2. [Nomenclature & List of Acronyms](#nomenclature--list-of-acronyms)
3. [Chapter 1: Introduction](#chapter-1-introduction)
4. [Chapter 2: Review of Past Work & Mathematical Formulation](#chapter-2-review-of-past-work--mathematical-formulation)
5. [Chapter 3: System Requirements & Enterprise Architecture](#chapter-3-system-requirements--enterprise-architecture)
   - [3.1 Hardware & Software Technology Stack](#31-hardware--software-technology-stack)
   - [3.2 Complete 11-Microservice Registry](#32-complete-11-microservice-registry)
   - [3.3 High-Level Microservices System Architecture (Figure 3.1)](#33-high-level-microservices-system-architecture)
   - [3.4 Database-per-Service & Vector Store Schema (Figure 3.2)](#34-database-per-service--vector-store-schema)
6. [Chapter 4: Design Patterns & Event-Driven Architecture](#chapter-4-design-patterns--event-driven-architecture)
   - [4.1 Enterprise Design Pattern Catalog](#41-enterprise-design-pattern-catalog)
   - [4.2 Transactional Outbox & AOP Idempotent Consumer (Figure 4.1)](#42-transactional-outbox--aop-idempotent-consumer)
   - [4.3 Saga Orchestrator & Compensation Pipeline (Figure 4.2)](#43-saga-orchestrator--compensation-pipeline)
   - [4.4 Apache Kafka Event Mesh & Topic Matrix (Figure 4.3)](#44-apache-kafka-event-mesh--topic-matrix)
   - [4.5 End-to-End Resume Ingestion, Screening & Ranking Flow (Figure 4.4)](#45-end-to-end-resume-ingestion-screening--ranking-flow)
7. [Chapter 5: AI Screening, Hybrid Scoring & Multi-Stage RAG Copilot](#chapter-5-ai-screening-hybrid-scoring--multi-stage-rag-copilot)
   - [5.1 AI Screening Pipeline (`ai-screening-service`)](#51-ai-screening-pipeline-ai-screening-service)
   - [5.2 AWS S3 Two-Tier Storage Architecture](#52-aws-s3-two-tier-storage-architecture)
   - [5.3 Hybrid Scoring & Resilience4j Fallback (`candidate-ranking-service`) (Figure 5.1)](#53-hybrid-scoring--resilience4j-fallback-candidate-ranking-service)
   - [5.4 Multi-Stage Agentic RAG Copilot (`recruiter-chat-service`) (Figure 5.2)](#54-multi-stage-agentic-rag-copilot-recruiter-chat-service)
8. [Chapter 6: Security, REST APIs & React 18 Frontend](#chapter-6-security-rest-apis--react-18-frontend)
   - [6.1 Dual-Stage Authentication & Gateway JWT Security Flow (Figure 6.1)](#61-dual-stage-authentication--gateway-jwt-security-flow)
   - [6.2 Detailed Microservice Responsibilities & Internal Architecture](#62-detailed-microservice-responsibilities--internal-architecture)
   - [6.3 Frontend React 18 SPA Architecture](#63-frontend-react-18-spa-architecture)
9. [Chapter 7: DevOps, Cloud Infrastructure & Observability](#chapter-7-devops-cloud-infrastructure--observability)
   - [7.1 Docker Compose & Kubernetes Orchestration](#71-docker-compose--kubernetes-orchestration)
   - [7.2 AWS EKS Terraform Infrastructure Topology (Figure 7.1)](#72-aws-eks-terraform-infrastructure-topology)
   - [7.3 Prometheus, Grafana & Alertmanager Observability Pipeline (Figure 7.2)](#73-prometheus-grafana--alertmanager-observability-pipeline)
10. [Chapter 8: Conclusions, Limitations & Future Scope](#chapter-8-conclusions-limitations--future-scope)
11. [Appendix-A: Service Ports, Databases & Healthcheck Probes](#appendix-a-service-ports-databases--healthcheck-probes)
12. [References](#references)

---

## Abstract

Enterprise talent acquisition teams face severe operational bottlenecks when screening high-volume candidate applications. Legacy Applicant Tracking Systems (ATS) rely on brittle keyword-matching heuristics and synchronous monolithic pipelines, resulting in high false-negative rates, thread-pool exhaustion during document parsing, unexplainable candidate scores, and an inability to query candidate pools conversationally.

**TalentIQ** resolves these challenges through a distributed, event-driven microservices platform built on **Java 21**, **Spring Boot 3.4.0**, **Spring Cloud 2024.0.0**, and **Spring AI 1.0.0**. The platform decomposes recruitment workflows across **11 specialized microservices** coordinated via **Netflix Eureka** service discovery, **Spring Cloud Gateway**, and an **Apache Kafka** asynchronous event mesh. Reliability and data consistency across service boundaries are guaranteed by the **Transactional Outbox pattern** (`FOR UPDATE SKIP LOCKED`), an **Orchestrated Saga** with automated timeout compensation (`SagaOrchestrator` and `SagaTimeoutScheduler`), **AOP-based Idempotent Consumers** (`@IdempotentConsumer`), and **Resilience4j** Circuit Breakers, Retries, and TimeLimiters.

For AI intelligence, `ai-screening-service` parses PDF/DOCX resumes with **Apache Tika**, splits text into sentence-aware overlapping chunks (`800` characters, `120`-character overlap), generates `768`-dimensional embeddings via **Ollama (`nomic-embed-text`)**, persists vectors in **PostgreSQL `pgvector`**, and evaluates candidates using **Groq Cloud (`llama-3.3-70b-versatile`)**. `candidate-ranking-service` computes a transparent **Hybrid Match Score** combining **50%** deterministic skill coverage, **30%** semantic vector cosine similarity, and **20%** AI confidence, caching real-time leaderboards in **Redis Sorted Sets (`ZSET`)**. Finally, `recruiter-chat-service` implements a production **Multi-Stage Agentic RAG Copilot** (`qwen/qwen3.8-27b`) featuring semantic query routing, query rewriting, multi-query expansion, hybrid vector/keyword retrieval, **Reciprocal Rank Fusion (RRF)**, cosine reranking, function/tool calling, and `RedisChatMemory`.

The platform is completed by a **React 18** SPA (featuring TanStack Query, Zustand, Recharts, and a Three.js 3D assistant), full **Prometheus/Grafana/Alertmanager** observability with 5 infrastructure exporters, **Kubernetes** manifests across isolated namespaces, and **Terraform** Infrastructure-as-Code provisioning an **AWS EKS** cluster in `eu-north-1`.

---

## Nomenclature & List of Acronyms

### Nomenclature

| Symbol | Definition / Meaning |
| :--- | :--- |
| $S_{\text{hybrid}}$ | Final hybrid candidate match score in $[0, 100]$ |
| $S_{\text{skill}}$ | Deterministic normalized skill coverage percentage (`matchedSkills / requiredSkills * 100`) |
| $\text{sim}_{\text{cos}}(\vec{u}, \vec{v})$ | Cosine similarity between 768-dimensional job description and resume embeddings |
| $C_{\text{AI}}$ | LLM-reported evaluation confidence score in $[0, 1]$ (default `0.85` if $\le 0$) |
| $\text{RRF}(d)$ | Reciprocal Rank Fusion score for document chunk $d$ across multi-query result lists ($k = 60$) |

### List of Acronyms

| Acronym | Full Expansion | Acronym | Full Expansion |
| :--- | :--- | :--- | :--- |
| **AOP** | Aspect-Oriented Programming | **LLM** | Large Language Model |
| **ATS** | Applicant Tracking System | **OIDC** | OpenID Connect |
| **AWS** | Amazon Web Services | **ORM** | Object-Relational Mapping |
| **CORS** | Cross-Origin Resource Sharing | **PVC** | Persistent Volume Claim |
| **DB** | Database | **RAG** | Retrieval-Augmented Generation |
| **ECR** | Elastic Container Registry | **RBAC** | Role-Based Access Control |
| **EKS** | Elastic Kubernetes Service | **RRF** | Reciprocal Rank Fusion |
| **HNSW** | Hierarchical Navigable Small World | **SPA** | Single Page Application |
| **IaC** | Infrastructure as Code | **VPC** | Virtual Private Cloud |
| **JWT** | JSON Web Token | **ZSET** | Redis Sorted Set |

---

## Chapter 1: Introduction

### 1.1 Background & Motivation

Modern technical recruitment routinely attracts hundreds to thousands of resumes per open requisition. Traditional Applicant Tracking Systems evaluate applicants through exact keyword string matching, which penalizes qualified candidates who use synonymous terminology (e.g., `"K8s"` vs. `"Kubernetes"`, `"Spring Boot"` vs. `"Spring Framework"`) while rewarding keyword-stuffed resumes. Conversely, naive LLM-wrapper applications pass entire raw resumes into synchronous HTTP calls, causing severe API latency, token-limit truncation, opaque black-box scores, and total system failure when LLM providers rate-limit or time out.

### 1.2 Problem Statement

Designing an enterprise-grade AI recruitment platform requires solving five distributed systems and AI engineering challenges simultaneously:

1. **Asynchronous High-Throughput Ingestion:** Decoupling bulk resume uploads (PDF/DOCX), cloud object storage (AWS S3), text extraction, and LLM inference from user-facing HTTP threads.
2. **Distributed Data Consistency Without 2PC:** Guaranteeing reliable event delivery and rollback compensation across independent microservice databases without blocking two-phase commit locks.
3. **Explainable Hybrid Scoring & Fault Tolerance:** Eliminating pure-LLM hallucination in candidate ranking by combining deterministic skill matching with vector cosine similarity, while degrading gracefully if the LLM service is unavailable.
4. **Precision Multi-Stage RAG:** Enabling recruiters to query across all resumes and job descriptions with low hallucination using query routing, multi-query expansion, hybrid retrieval, Reciprocal Rank Fusion, and reranking.
5. **Production Observability & Cloud-Native Deployment:** Providing end-to-end Prometheus metrics, alerting, container orchestration, and reproducible AWS EKS Terraform provisioning.

### 1.3 Objectives & Scope of the Project

- **Microservice Decomposition:** Implement 11 cohesive Spring Boot `3.4.0` services registered with Netflix Eureka (`8761`) and fronted by Spring Cloud Gateway (`8090`).
- **Event-Driven Reliability:** Use Apache Kafka (`7.5.0`) with Transactional Outbox polling, Saga orchestration, and AOP `@IdempotentConsumer` deduplication.
- **Dual-Tier AI & RAG:** Combine Groq Cloud (`llama-3.3-70b-versatile` for screening, `qwen/qwen3.8-27b` for chat) with local Ollama `nomic-embed-text` (`768`-dim) embeddings in PostgreSQL `pgvector`.
- **Full-Stack Delivery:** Deliver a React 18 SPA with 10 protected recruiter/candidate workflows, Docker Compose, Kubernetes manifests, Terraform AWS EKS IaC, and Grafana dashboards.

---

## Chapter 2: Review of Past Work & Mathematical Formulation

### 2.1 Limitations of Traditional ATS & Monolithic Screening

Monolithic recruitment tools tightly couple file upload handling, text parsing, email notifications, and scoring into a single runtime. Under bulk resume upload bursts, synchronous parsing and SMTP dispatch exhaust worker threads, while a failure in one downstream module cascades across the entire platform.

### 2.2 Event-Driven Microservices, Outbox & Saga Patterns

To achieve horizontal scalability and fault isolation, TalentIQ adopts a **Database-per-Service** architecture (`auth_db`, `user_db`, `job_db`, `resume_db`, `screening_db`, `ranking_db`, `interview_db`, `chat_db`) coupled via Apache Kafka. Dual-write anomalies (where a database commit succeeds but Kafka publishing fails) are eliminated via the **Transactional Outbox Pattern** using PostgreSQL `FOR UPDATE SKIP LOCKED`. Multi-step resume processing is coordinated by an **Orchestrated Saga** (`SagaOrchestrator` + `SagaTimeoutScheduler`) with compensating rollbacks.

### 2.3 Mathematical Formulation

#### 1. Hybrid Candidate Scoring Model (`RankingService.java`)

Every candidate resume evaluated for a job requisition receives a composite score combining deterministic skill coverage, semantic vector similarity, and AI confidence:

$$S_{\text{hybrid}} = \left(0.50 \times S_{\text{skill}}\right) + \left(0.30 \times \text{sim}_{\text{cos}} \times 100\right) + \left(0.20 \times C_{\text{AI}} \times 100\right)$$

- **$50\%$ Deterministic Skill Coverage ($S_{\text{skill}}$):** Exact ratio of normalized required job skills matched in the candidate's extracted skills (`SkillNormalizerService`).
- **$30\%$ Semantic Vector Similarity ($\text{sim}_{\text{cos}}$):** Cosine similarity between `nomic-embed-text` 768-dim embeddings of the job description and the resume sample (`0..5000` chars).
- **$20\%$ AI Confidence ($C_{\text{AI}}$):** Structured LLM evaluation confidence (`0.85` default if $\le 0$).
- **Circuit Breaker Fallback:** If `ai-screening-service` trips the Resilience4j Circuit Breaker, the score gracefully degrades to $S_{\text{hybrid}} = S_{\text{skill}}$ (`semanticScore = 0.0`, `confidenceScore = 0.0`, `aiScreened = false`).

#### 2. Reciprocal Rank Fusion (`DocumentJoinerService.java`)

During multi-query RAG retrieval, $N$ query variants produce ranked document lists $R_1, \dots, R_N$. `DocumentJoinerService` merges and deduplicates chunks using Reciprocal Rank Fusion with smoothing constant $k = 60$:

$$\text{RRF}(d) = \sum_{r \in R} \frac{1}{k + \text{rank}_r(d)}$$

---

## Chapter 3: System Requirements & Enterprise Architecture

### 3.1 Hardware & Software Technology Stack

#### Table 3.1: Minimum Hardware Requirements

| Environment | CPU | RAM | Storage |
| :--- | :--- | :--- | :--- |
| **Local Docker Compose** | 4+ vCPU / Core i5-i7 | 16 GB RAM (11 services + Kafka + pgvector + Prometheus) | 30 GB SSD |
| **AWS EKS Production** | `m7i-flex.large` Node Group (1–3 nodes) | 8 GB+ per node | EBS + AWS S3 (`talent-intelligence-resumes-2026`) |

#### Table 3.2: Comprehensive Technology Stack

| Category | Technology | Version | Role in TalentIQ |
| :--- | :--- | :--- | :--- |
| **Language & Core** | Java / Spring Boot | `21 LTS` / `3.4.0` | Microservice runtime & dependency injection |
| **Cloud & Discovery** | Spring Cloud / Eureka | `2024.0.0` | API Gateway (`WebFlux`), Service Discovery, OpenFeign |
| **AI Framework** | Spring AI | `1.0.0` | `ChatClient`, `VectorStore`, `EmbeddingModel`, Tool Calling |
| **LLM Providers** | Groq Cloud / Ollama | `llama-3.3-70b-versatile`, `qwen/qwen3.8-27b`, `nomic-embed-text` | Structured JSON screening, RAG chat, 768-dim embeddings |
| **Event Streaming** | Apache Kafka + Zookeeper | `7.5.0` (Confluent) | Asynchronous event mesh across 11 topics |
| **Databases** | PostgreSQL + `pgvector` | `ankane/pgvector:latest` | 8 isolated relational DBs + HNSW cosine vector indexes |
| **Cache & Memory** | Redis | `7-alpine` | OTP/pending user cache, ZSET leaderboards, Chat memory |
| **Object Storage** | AWS S3 SDK | `software.amazon.awssdk:s3` | Resume PDF/DOCX storage with local disk fallback |
| **Document Parsing** | Apache Tika | `tika-core` + `standard-package` | Multi-format PDF/DOCX text extraction |
| **Resilience** | Resilience4j | Spring Cloud CircuitBreaker | Circuit Breaker, Retry, TimeLimiter on Feign clients |
| **Frontend** | React + Vite + Tailwind | `18.3.1` / `6.0.5` / `3.4.17` | SPA, TanStack Query, Zustand, Recharts, Three.js 3D Robot |
| **Observability** | Prometheus, Grafana, Alertmanager | `v2.45` / `10.0` / `v0.25` | Metrics scraping, dashboards, Gmail SMTP alerts |
| **IaC & Orchestration** | Terraform + Kubernetes | AWS `eu-north-1` | VPC, EKS, ECR, IAM OIDC, multi-namespace K8s |

### 3.2 Complete 11-Microservice Registry

| # | Service Name | Port | Database / Store | Core Responsibility |
| :---: | :--- | :---: | :--- | :--- |
| 1 | `eureka-server` | `8761` | None | Netflix Eureka service registry & discovery |
| 2 | `api-gateway` | `8090` | None | Reactive WebFlux edge router, JWT validation, CORS |
| 3 | `authentication-service` | `8091` | `auth_db` + Redis | OTP signup, JWT issuance, BCrypt, Outbox `auth-events` |
| 4 | `user-management-service` | `8069` | `user_db` (Flyway) | Recruiter profiles, `auth-events` consumer, `user-events` |
| 5 | `job-description-service` | `8084` | `job_db` + `pgvector` | Job CRUD, 768-dim JD embeddings, `job-events` |
| 6 | `resume-management-service` | `8073` | `resume_db` + AWS S3 | Bulk upload, S3 storage, Saga Orchestrator, Outbox |
| 7 | `ai-screening-service` | `8075` | `screening_db` + `pgvector` | Tika parsing, 800-char chunking, Groq/Ollama screening |
| 8 | `candidate-ranking-service` | `8086` | `ranking_db` + Redis `ZSET` | 50/30/20 hybrid scoring, Resilience4j fallback, rankings |
| 9 | `interview-scheduling-service` | `8095` | `interview_db` | Interview scheduling, bulk slots, auto-expiry scheduler |
| 10 | `notification-service` | `8088` | Redis (idempotency) | Gmail SMTP email dispatcher for 7 Kafka event topics |
| 11 | `recruiter-chat-service` | `8087` | `chat_db` (`pgvector`) + Redis | Multi-stage RAG Copilot, Query Router, RRF, Tools |

### 3.3 High-Level Microservices System Architecture

```mermaid
flowchart TB
    CLIENT["React 18 SPA Frontend\n(Vite, TanStack Query, Zustand, Recharts, Three.js)"]
    GW["API Gateway :8090\n(Spring Cloud Gateway WebFlux + JWT AuthenticationFilter + CORS)"]
    EUREKA["Eureka Server :8761\n(Service Discovery Registry)"]

    CLIENT -->|"HTTPS / REST + Bearer JWT"| GW
    GW -.->|"lb:// Discovery"| EUREKA

    subgraph CORE["Core Domain & Identity Microservices"]
        direction LR
        AUTH["authentication-service\n:8091 (auth_db + Redis)"]
        USER["user-management-service\n:8069 (user_db)"]
        JOB["job-description-service\n:8084 (job_db + pgvector)"]
        RES["resume-management-service\n:8073 (resume_db + S3)"]
        INT["interview-scheduling-service\n:8095 (interview_db)"]
    end

    subgraph AI["AI Screening, Ranking & RAG Microservices"]
        direction LR
        AIS["ai-screening-service\n:8075 (screening_db + pgvector)"]
        RANK["candidate-ranking-service\n:8086 (ranking_db + Redis ZSET)"]
        CHAT["recruiter-chat-service\n:8087 (chat_db + pgvector + Redis)"]
    end

    NOTIF["notification-service :8088\n(Gmail SMTP + Redis Idempotency)"]
    KAFKA["Apache Kafka Event Mesh :9092 / :29092\n(11 Topics + Outbox + Saga)"]

    subgraph INFRA["External AI, Storage & Observability"]
        direction LR
        LLM["Groq Cloud (LLaMA 3.3 70B / Qwen3.8 27B)\n& Ollama (nomic-embed-text 768-dim)"]
        S3["AWS S3 Bucket\n(talent-intelligence-resumes-2026)"]
        OBS["Prometheus :9090 + Grafana :3002\n+ Alertmanager :9093 + 5 Exporters"]
    end

    GW --> CORE
    GW --> AI
    RANK -->|"OpenFeign + Resilience4j"| AIS
    CHAT -->|"OpenFeign + Resilience4j"| AIS
    CORE <-->|"Async Events"| KAFKA
    AI <-->|"Async Events"| KAFKA
    KAFKA -->|"7 Topics"| NOTIF
    AIS & CHAT & JOB --> LLM
    RES & AIS --> S3
    CORE & AI & NOTIF -.->|"/actuator/prometheus"| OBS
```
*Figure 3.1: High-Level Microservices System Architecture of TalentIQ*

### 3.4 Database-per-Service & Vector Store Schema

Each microservice owns an isolated PostgreSQL database (`create_dbs.sql`), with `pgvector` HNSW cosine-distance indexes (`768` dimensions) in `job_db`, `screening_db`, and `chat_db`.

```mermaid
erDiagram
    AUTH_USERS {
        UUID id PK
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR role
        BOOLEAN verified
    }
    AUTH_OUTBOX_EVENTS {
        UUID id PK
        VARCHAR aggregate_type
        VARCHAR topic
        JSONB payload
        VARCHAR status "PENDING | SENT"
    }
    USER_PROFILES {
        UUID id PK
        UUID auth_user_id UK
        VARCHAR full_name
        VARCHAR company
    }
    JOB_DESCRIPTIONS {
        UUID id PK
        UUID recruiter_id
        VARCHAR title
        TEXT description
        JSONB required_skills
        VECTOR embedding_768 "pgvector HNSW"
    }
    RESUMES {
        UUID id PK
        UUID job_id
        UUID recruiter_id
        VARCHAR s3_key
        VARCHAR status "UPLOADED | PARSED | SCREENED | FAILED"
    }
    SAGA_INSTANCES {
        UUID saga_id PK
        UUID resume_id
        VARCHAR state "STARTED | PARSED | COMPLETED | COMPENSATING | COMPENSATED"
        TIMESTAMPTZ timeout_at
    }
    RESUME_CHUNKS_VECTOR {
        UUID id PK
        UUID resume_id
        TEXT content "800 chars, 120 overlap"
        VECTOR embedding_768 "pgvector COSINE_DISTANCE"
    }
    SCREENING_REPORTS {
        UUID id PK
        UUID resume_id
        UUID job_id
        DOUBLE match_score "50% Skill + 30% Vector + 20% AI"
        DOUBLE semantic_score
        DOUBLE confidence_score
        BOOLEAN ai_screened
    }
    INTERVIEWS {
        UUID id PK
        UUID job_id
        UUID resume_id
        TIMESTAMPTZ scheduled_at
        VARCHAR status "SCHEDULED | COMPLETED | EXPIRED | CANCELLED"
    }
    PROCESSED_EVENTS {
        VARCHAR event_id PK
        VARCHAR consumer_group
        TIMESTAMPTZ processed_at
    }

    AUTH_USERS ||--o{ AUTH_OUTBOX_EVENTS : "transactional commit"
    AUTH_USERS ||--o| USER_PROFILES : "auth-events sync"
    USER_PROFILES ||--o{ JOB_DESCRIPTIONS : "creates"
    JOB_DESCRIPTIONS ||--o{ RESUMES : "receives"
    RESUMES ||--|| SAGA_INSTANCES : "orchestrates"
    RESUMES ||--o{ RESUME_CHUNKS_VECTOR : "embeds"
    RESUMES ||--o| SCREENING_REPORTS : "ranked by"
    RESUMES ||--o{ INTERVIEWS : "scheduled for"
```
*Figure 3.2: Database-per-Service & Vector Store Schema Architecture*

---

## Chapter 4: Design Patterns & Event-Driven Architecture

### 4.1 Enterprise Design Pattern Catalog

| Pattern | Implemented In | Exact Mechanism & Benefit |
| :--- | :--- | :--- |
| **API Gateway** | `api-gateway` | Spring Cloud Gateway WebFlux reactive routing (`lb://`), centralized JWT validation, CORS |
| **Service Discovery** | `eureka-server` + all clients | Dynamic instance registration and client-side load balancing |
| **Database-per-Service** | 8 PostgreSQL DBs + Flyway | Strict data ownership; zero cross-service SQL joins |
| **Transactional Outbox** | `authentication-service`, `resume-management-service` | Atomic DB write + `OutboxPoller` (`@Scheduled(fixedDelay = 5000)`, `FOR UPDATE SKIP LOCKED`) |
| **Orchestrated Saga** | `resume-management-service` | `SagaOrchestrator`, `SagaInstance`, `SagaTimeoutScheduler` with compensation rollback |
| **Idempotent Consumer** | `user`, `ai-screening`, `ranking`, `notification` | Custom `@IdempotentConsumer` + `IdempotencyAspect` (AOP) checking `event-id` header |
| **Circuit Breaker & Retry** | `ai-screening`, `ranking`, `recruiter-chat` | Resilience4j `@CircuitBreaker`, `@Retry`, `@TimeLimiter` on OpenFeign clients |
| **Fallback Factory** | `AIScreeningServiceClientFallbackFactory`, `ResumeManagementClientFallbackFactory` | Graceful degradation to deterministic skill scoring when AI/Feign calls fail |
| **Two-Tier Storage** | `resume-management-service` | Primary AWS S3 (`talent-intelligence-resumes-2026`) with automatic local disk fallback |
| **Query Router** | `recruiter-chat-service` | Routes user intent to `TOOL_CALL`, `VECTOR_SEARCH`, or `CONVERSATIONAL` |
| **Multi-Query Expansion** | `recruiter-chat-service` | LLM query rewriting + 3 alternative phrasings to boost vector recall |
| **Hybrid Retrieval & RRF** | `recruiter-chat-service` | `pgvector` cosine search + Feign keyword fallback merged via RRF (`k = 60`) |
| **Cosine Reranker** | `recruiter-chat-service` | `RerankingService` re-scores fused chunks using `nomic-embed-text`, keeping Top 5 |
| **Leaderboard Cache** | `candidate-ranking-service` | Redis Sorted Sets (`ZSET`) for O(log N) ranked candidate retrieval |

### 4.2 Transactional Outbox & AOP Idempotent Consumer

To guarantee **at-least-once delivery** without distributed 2PC and **effectively-once processing** on consumers, producers write events inside the same ACID transaction as domain state, while consumers wrap Kafka listeners with `@IdempotentConsumer`.

```mermaid
sequenceDiagram
    autonumber
    participant Svc as Producer Service (Auth / Resume)
    participant DB as Producer PostgreSQL DB
    participant Poller as OutboxPoller (@Scheduled 5s)
    participant Kafka as Apache Kafka Broker
    participant AOP as IdempotencyAspect (@IdempotentConsumer)
    participant Consumer as Downstream Consumer

    Svc->>DB: BEGIN TRANSACTION
    Svc->>DB: Save Domain Entity (User / Resume + Saga)
    Svc->>DB: Insert OutboxEvent (status = PENDING, event_id)
    Svc->>DB: COMMIT

    loop Every 5000ms
        Poller->>DB: SELECT * FROM outbox WHERE status='PENDING' FOR UPDATE SKIP LOCKED
        DB-->>Poller: Locked Pending Events
        Poller->>Kafka: Publish Message + Header(event-id)
        Kafka-->>Poller: Broker ACK
        Poller->>DB: UPDATE outbox SET status='SENT'
    end

    Kafka->>AOP: Deliver Event with Header(event-id)
    AOP->>AOP: Check ProcessedEvent DB / Redis for event-id
    alt Already Processed
        AOP-->>Kafka: Skip duplicate execution (ACK)
    else New Event
        AOP->>Consumer: Proceed with Business Logic
        Consumer-->>AOP: Success
        AOP->>AOP: Record event-id as Processed
    end
```
*Figure 4.1: Transactional Outbox (`FOR UPDATE SKIP LOCKED`) & AOP Idempotent Consumer Flow*

### 4.3 Saga Orchestrator & Compensation Pipeline

`resume-management-service` orchestrates the multi-service resume processing lifecycle using `SagaOrchestrator`, `SagaInstance`, and `SagaTimeoutScheduler`.

```mermaid
stateDiagram-v2
    [*] --> STARTED : Resume Uploaded\n(Outbox emits resume-uploaded)
    STARTED --> PARSED : ai-screening-service emits\nresume-parsed
    PARSED --> COMPLETED : candidate-ranking-service emits\nresume-status-updated (SCREENED)
    STARTED --> COMPENSATING : SagaTimeoutScheduler\nor Parsing Failure
    PARSED --> COMPENSATING : Ranking Failure\nor Timeout Exceeded
    COMPENSATING --> COMPENSATED : Mark Resume FAILED\n& Emit Cleanup / Alert
    COMPLETED --> [*]
    COMPENSATED --> [*]
```
*Figure 4.2: Orchestrated Saga State Machine & Timeout Compensation (`resume-management-service`)*

### 4.4 Apache Kafka Event Mesh & Topic Matrix

#### Table 4.2: Complete Kafka Topics, Producers & Consumer Groups

| Kafka Topic | Producer Service(s) | Consumer Service(s) | Consumer Group(s) |
| :--- | :--- | :--- | :--- |
| `auth-events` | `authentication-service` | `user-management-service`, `notification-service` | `user-management-group`, `notification-group` |
| `user-events` | `user-management-service` | `notification-service` | `notification-group` |
| `job-events` | `job-description-service` | Downstream analytics / audit | — |
| `resume-uploaded` | `resume-management-service` | `ai-screening-service`, `notification-service` | `ai-screening-group`, `notification-group` |
| `resume-parsed` | `ai-screening-service` | `resume-management-service`, `candidate-ranking-service`, `notification-service` | `resume-management-group`, `candidate-ranking-group`, `notification-group` |
| `resume-status-updated` | `ai-screening-service`, `candidate-ranking-service` | `resume-management-service` | `resume-management-group` |
| `resume-deleted` | `resume-management-service` | `ai-screening-service`, `candidate-ranking-service`, `recruiter-chat-service` | `ai-screening-delete-group`, `candidate-ranking-delete-group`, `recruiter-chat-delete-group` |
| `resume-screened` | Screening/Ranking pipeline | `notification-service` | `notification-group` |
| `interview-scheduled` | `interview-scheduling-service` | `notification-service` | `notification-group` |
| `interview-status-updated` | `interview-scheduling-service` | `notification-service` | `notification-group` |
| `chat.interaction.completed` | `recruiter-chat-service` | Audit / Telemetry | — |

```mermaid
flowchart LR
    AUTH["authentication-service"] -->|"auth-events"| K["Apache Kafka\nEvent Mesh"]
    USER["user-management-service"] -->|"user-events"| K
    JOB["job-description-service"] -->|"job-events"| K
    RES["resume-management-service"] -->|"resume-uploaded\nresume-deleted"| K
    AIS["ai-screening-service"] -->|"resume-parsed\nresume-status-updated"| K
    RANK["candidate-ranking-service"] -->|"resume-status-updated\nresume-screened"| K
    INT["interview-scheduling-service"] -->|"interview-scheduled\ninterview-status-updated"| K
    CHAT["recruiter-chat-service"] -->|"chat.interaction.completed"| K

    K -->|"auth-events"| USER
    K -->|"resume-uploaded\nresume-deleted"| AIS
    K -->|"resume-parsed\nresume-deleted"| RANK
    K -->|"resume-parsed\nresume-status-updated"| RES
    K -->|"resume-deleted"| CHAT
    K -->|"7 Notification Topics"| NOTIF["notification-service\n(Gmail SMTP)"]
```
*Figure 4.3: Complete Apache Kafka Event Mesh Across All Microservices*

### 4.5 End-to-End Resume Ingestion, Screening & Ranking Flow

```mermaid
sequenceDiagram
    autonumber
    actor Recruiter as Recruiter (React 18 SPA)
    participant GW as API Gateway (:8090)
    participant RES as resume-management-service
    participant S3 as AWS S3 / Local Disk
    participant Kafka as Apache Kafka
    participant AIS as ai-screening-service
    participant RANK as candidate-ranking-service
    participant Redis as Redis ZSET
    participant NOTIF as notification-service

    Recruiter->>GW: POST /api/v1/resumes/upload-bulk (PDF/DOCX)
    GW->>RES: Forward with JWT Claims
    RES->>S3: Upload raw resume file
    RES->>RES: Persist Resume + Saga(STARTED) + Outbox(resume-uploaded)
    RES-->>Recruiter: 202 Accepted (Saga Started)

    RES->>Kafka: OutboxPoller publishes resume-uploaded
    par Async Screening & Notification
        Kafka->>NOTIF: Consume resume-uploaded -> Send Ack Email
    and
        Kafka->>AIS: Consume resume-uploaded (@IdempotentConsumer)
        AIS->>S3: Fetch file & parse via Apache Tika
        AIS->>AIS: TextChunker (800 chars, 120 overlap) + nomic-embed-text -> pgvector
        AIS->>AIS: Groq llama-3.3-70b-versatile skill extraction & JSON screening
        AIS->>Kafka: Publish resume-parsed
    end

    Kafka->>RES: Saga transitions STARTED -> PARSED
    Kafka->>RANK: Consume resume-parsed (@IdempotentConsumer)
    RANK->>RANK: Compute 50% Skill + 30% Cosine Sim + 20% AI Confidence
    RANK->>Redis: ZADD job:{jobId}:ranking score resumeId
    RANK->>Kafka: Publish resume-status-updated (SCREENED)
    Kafka->>RES: Saga transitions PARSED -> COMPLETED
    Kafka->>NOTIF: Send Screening Complete Email
```
*Figure 4.4: End-to-End Resume Ingestion, AI Screening, Hybrid Ranking & Notification Flow*

---

## Chapter 5: AI Screening, Hybrid Scoring & Multi-Stage RAG Copilot

### 5.1 AI Screening Pipeline (`ai-screening-service`)

`ai-screening-service` (`:8075`) transforms raw binary resume uploads into searchable vector embeddings and structured candidate evaluations through four deterministic stages:

1. **Multi-Format Extraction (`TikaParser.java`):** `TikaParser` wraps **Apache Tika** (`tika-core` + `tika-parsers-standard-package`) and reads directly from the `InputStream` returned by `S3DownloadService.downloadAsStream(fileUrl)`. Calling `tika.parseToString(stream)` automatically detects MIME types via magic-byte inspection (supporting PDF, DOCX, DOC, and TXT) and strips layout noise into clean plain text without writing temporary files to container disk.
2. **Sentence-Aware Overlapping Chunking (`TextChunker.java`):** `TextChunker` splits extracted text on sentence boundaries using the regex `(?<=[.!?])\s+` so sentences are never severed mid-clause. It accumulates sentences up to **`TARGET_CHUNK_CHARS = 800`** characters; once adding the next sentence would exceed 800 characters, it emits the current chunk and seeds the next chunk with the trailing **`OVERLAP_CHARS = 120`** characters of the previous chunk. This 120-character sliding overlap preserves cross-boundary context (such as a job title or project header preceding bullet points).
3. **Vector Metadata Tagging & `pgvector` Indexing:** Each chunk is wrapped as a Spring AI `Document` tagged with `resumeId` metadata and persisted into `screening_db` (`pgvector` `COSINE_DISTANCE`, `768` dimensions via Ollama `nomic-embed-text`) using `VectorStore.add(documents)`. Tagging `resumeId` enables `recruiter-chat-service` to isolate similarity searches to a single candidate via `FilterExpressionBuilder().eq("resumeId", resumeId)`.
4. **Structured LLM Evaluation & Cosine Similarity (`OllamaScreeningService`):**
   - **Prompt vs. Embedding Scopes:** The LLM screening prompt truncates resume text to **`2,500` characters** to keep **Groq Cloud (`llama-3.3-70b-versatile`, `temperature: 0.1`, `max-tokens: 2048`)** inference fast and within token-per-minute limits (retrying HTTP `429` with a `6`-second backoff). Separately, vector cosine similarity embeds up to **`5,000` characters** (`resumeSample[0..5000]`) alongside the job description via `embeddingModel.embed(...)`.
   - **Normalized Skill & Profile Output:** Extracts `extracted_skills`, `skills_from_projects`, `skills_from_internship`, and `skills_from_skills_section` (normalized via `SkillNormalizerService`), and outputs structured JSON containing `matchScore`, `strengths`, `missingSkills`, `confidenceScore`, `explanation`, `requirementsChecklist`, `education`, `experience`, `projects`, `achievements`, `extracurriculars`, `softSkills`, and `overallProfile`.

### 5.2 AWS S3 Two-Tier Storage Architecture

To guarantee durable cloud persistence in production while remaining effortless to run offline, `resume-management-service` (`:8073`) and `ai-screening-service` (`:8075`) implement a **Two-Tier Storage Strategy**:

1. **Primary Cloud Object Storage (`talent-intelligence-resumes-2026`):** On single (`POST /api/v1/resumes/upload`) or bulk (`POST /api/v1/resumes/upload-bulk`) ingestion, `resume-management-service` uploads the raw PDF/DOCX to AWS S3 (`eu-north-1`) and persists the S3 URL/key in `resume_db`.
2. **Automatic Local Disk Fallback & Streaming:** If S3 credentials are absent or unreachable in local development, `resume-management-service` falls back to local filesystem storage (`GET /api/v1/resumes/raw-file/{filename}`), while `GET /api/v1/resumes/{id}/file` streams files uniformly to the React frontend.
3. **Streamed Consumption in `ai-screening-service` (`S3DownloadService.java`):** `S3DownloadService.downloadAsStream(fileUrl)` checks whether `fileUrl` contains `.amazonaws.com/`. If so, it extracts the S3 object key (`extractKey(fileUrl)`) and opens a `ResponseInputStream<GetObjectResponse>` via `S3Client.getObject(...)`; if S3 fails or the URL is local HTTP, it seamlessly falls back to `URI.create(fileUrl).toURL().openStream()`.
4. **IAM OIDC / IRSA Security in EKS:** In production Kubernetes (`terraform/06-iam.tf`), an `aws_iam_openid_connect_provider` binds `s3_resumes_policy` directly to pod service accounts (IRSA), eliminating static AWS keys from container images.

### 5.3 Hybrid Scoring & Resilience4j Fallback (`candidate-ranking-service`)

`candidate-ranking-service` (`:8086`) eliminates pure-LLM black-box scoring by combining deterministic skill coverage, vector similarity, and AI confidence into an auditable **50 / 30 / 20 Hybrid Match Score**:

1. **Deterministic Skill Normalization (`SkillNormalizerService.java`):** Before computing skill overlap, `SkillNormalizerService` strips punctuation and whitespace (`toLowerCase().replaceAll("[.\\-\\s]+", "")`) and maps 20+ canonical technology families via `ALIAS_MAP` (for example: `kubernetes` ↔ `k8s`, `kube`, `kubectl`; `react` ↔ `reactjs`, `react.js`, `react18`; `postgresql` ↔ `postgres`, `psql`, `pg`; `spring boot` ↔ `springboot`, `spring-boot`). Each required skill is classified with `MatchConfidence` (`EXACT`, `ALIAS`, `PARTIAL`, or `NO_MATCH`) to compute `calculatedSkillScore = (matchedSkills / requiredSkills) * 100`.
2. **50 / 30 / 20 Composite Formula (`RankingService.java`):** Combines `0.50 * calculatedSkillScore + 0.30 * (semanticSim * 100) + 0.20 * (confidence * 100)`, where `confidence` defaults to `0.85` if `<= 0`.
3. **Redis Sorted Set (`ZSET`) Leaderboard & `ScreeningReport` Persistence:** Candidate scores are indexed per `jobId` in Redis Sorted Sets (`ZADD`), enabling `O(log N)` insertion and `ZREVRANGE` leaderboard queries. Full evaluation reports are persisted in `ranking_db` as `ScreeningReport` records (`matchScore`, `semanticScore`, `confidenceScore`, `aiScreened`, `strengths`, `missingSkills`, `explanation`, `requirementsChecklist`, `education`, `experience`, `projects`, `achievements`, `extracurriculars`, `softSkills`, `overallProfile`).
4. **Resilience4j Graceful Fallback (`AIScreeningServiceClientFallbackFactory`):** Synchronous OpenFeign calls to `ai-screening-service` are protected by Resilience4j `@CircuitBreaker`, `@Retry`, and `@TimeLimiter`. If `ai-screening-service` times out or trips the Circuit Breaker, the fallback degrades gracefully to **`matchScore = calculatedSkillScore`**, **`semanticScore = 0.0`**, **`confidenceScore = 0.0`**, and **`aiScreened = false`**—preventing cascading HTTP `500` failures.

```mermaid
flowchart TB
    IN["Input: Parsed Resume + Job Description\n(via Kafka resume-parsed or POST /api/v1/screening/screen)"]
    NORM["SkillNormalizerService\nNormalize Required & Extracted Skills"]
    DET["Deterministic Skill Math (50%)\ncalculatedSkillScore = matched / required * 100"]
    CB{"Resilience4j Circuit Breaker\n& TimeLimiter -> ai-screening-service"}

    VEC["Semantic Vector Similarity (30%)\nsemanticSim * 100 (768-dim Cosine)"]
    CONF["AI Confidence Score (20%)\nconfidence * 100 (default 0.85)"]
    HYB["Hybrid Score Formula\n0.50*Skill + 0.30*Semantic + 0.20*Confidence"]

    FB["Graceful Circuit Breaker Fallback\nmatchScore = calculatedSkillScore\nsemanticScore = 0.0 | confidence = 0.0\naiScreened = false"]

    SAVE["Persist ScreeningReport (ranking_db)\n+ Update Redis ZSET Leaderboard\n+ Emit resume-status-updated"]

    IN --> NORM --> DET --> CB
    CB -->|"Closed / Success"| VEC & CONF --> HYB --> SAVE
    CB -->|"Open / Timeout / 5xx"| FB --> SAVE
```
*Figure 5.1: Hybrid Candidate Scoring & Resilience4j Circuit Breaker Fallback Pipeline*

### 5.4 Multi-Stage Agentic RAG Copilot (`recruiter-chat-service`)

`recruiter-chat-service` (`:8087`) uses **Groq Cloud (`qwen/qwen3.8-27b`, `temperature: 0.3`, `max-tokens: 2048`)** and **`RedisChatMemory`** to power an intelligent recruiter copilot in `RagPipelineService.java` that eliminates both naive RAG hallucinations and unnecessary vector lookups:

1. **Intent Routing (`QueryRouterService`):** Classifies every incoming `POST /api/v1/chat/message` request into one of three execution paths:
   - `CONVERSATIONAL`: Greetings and small-talk are answered directly via `ChatClient` + `RedisChatMemory` with zero vector or tool overhead.
   - `TOOL_CALL`: Structured queries (candidate rankings, side-by-side comparisons, job description lookups, interview question generation) invoke `RecruiterAssistantTools` via Spring AI function calling.
   - `VECTOR_SEARCH`: Resume-specific factual questions execute the full 6-stage `executeRag(...)` pipeline below.
2. **Stage 1 — Query Rewriting (`rewriteQuery`):** Uses `ChatClient` to condense conversational or ambiguous follow-ups into one crisp, standalone search query.
3. **Stage 2 — Multi-Query Expansion (`expandQuery`):** Prompts the LLM to generate **3 alternative phrasings** (JSON array) alongside the original and rewritten queries to overcome vocabulary mismatch.
4. **Stage 3 — Hybrid Retrieval (`HybridRetrievalService`):** Queries `pgvector` (`COSINE_DISTANCE`, `topK=5` when filtered by `resumeId`, `topK=10` across all resumes). If fewer than `2` vector hits are returned, it automatically falls back to keyword search over chunks fetched via Resilience4j-protected `AiScreeningServiceClient` (`/internal/chunks/{resumeId}` or `/all`).
5. **Stage 4 — Reciprocal Rank Fusion (`DocumentJoinerService`):** Deduplicates and merges multi-query result lists using RRF with smoothing constant `k = 60`.
6. **Stage 5 — Cosine Reranking (`RerankingService`):** Re-scores fused candidate chunks against the rewritten query using `nomic-embed-text` cosine similarity and retains only the **Top 5 (`TOP_K = 5`)** chunks.
7. **Stage 6 — Grounded Generation & Memory:** Injects the Top 5 chunks into the prompt with `MessageChatMemoryAdvisor` backed by `RedisChatMemory` (keyed by `conversationId`), and emits `chat.interaction.completed` to Kafka.

```mermaid
flowchart TB
    Q["Recruiter Query\nPOST /api/v1/chat/message"]
    RTR{"QueryRouterService\nIntent Classification"}

    CONV["CONVERSATIONAL\nDirect ChatClient + RedisChatMemory\n(Greetings / Small-talk)"]
    TOOL["TOOL_CALL\nRecruiterAssistantTools\n(Rankings, Comparisons, Interview Qs, JD Lookup)"]
    VEC["VECTOR_SEARCH\nMulti-Stage RagPipelineService"]

    RW["1. Query Rewriting\nLLM condenses into 1 search query"]
    MQ["2. Multi-Query Expansion\nLLM generates 3 alternative phrasings"]
    HR["3. HybridRetrievalService\npgvector COSINE_DISTANCE (topK=5/10)\nFallback: Feign keyword search if < 2 hits"]
    RRF["4. DocumentJoinerService\nReciprocal Rank Fusion (k = 60)\nDeduplicate & Merge"]
    RR["5. RerankingService\nnomic-embed-text Cosine Re-score\nKeep Top 5 Chunks"]
    GEN["6. Grounded Generation\nChatClient + MessageChatMemoryAdvisor\n(RedisChatMemory) -> Emit chat.interaction.completed"]

    Q --> RTR
    RTR -->|"Greeting"| CONV
    RTR -->|"Structured Data / Ranking"| TOOL
    RTR -->|"Resume-Specific Facts"| VEC
    VEC --> RW --> MQ --> HR --> RRF --> RR --> GEN
    TOOL --> GEN
```
*Figure 5.2: Multi-Stage Agentic RAG Copilot Pipeline (`recruiter-chat-service`)*

---

## Chapter 6: Security, REST APIs & React 18 Frontend

### 6.1 Dual-Stage Authentication & Gateway JWT Security Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Client (React 18 SPA)
    participant GW as API Gateway (:8090)
    participant AUTH as authentication-service (:8091)
    participant Redis as Redis (:6379)
    participant DB as auth_db (PostgreSQL)
    participant Kafka as Apache Kafka

    User->>GW: POST /api/v1/auth/signup-otp
    GW->>AUTH: Route (Public, No JWT Filter)
    AUTH->>Redis: Store PendingUser + 6-digit OTP (TTL)
    AUTH->>DB: Write OutboxEvent (auth-events: SIGNUP_OTP)
    AUTH-->>User: 200 OK (OTP Dispatched via Kafka -> notification-service)

    User->>AUTH: POST /api/v1/auth/verify-otp
    AUTH->>Redis: Validate OTP & retrieve PendingUser
    AUTH->>DB: Persist Verified User (BCrypt)
    AUTH-->>User: 201 Created

    User->>AUTH: POST /api/v1/auth/login
    AUTH->>DB: Verify BCrypt password
    AUTH-->>User: 200 OK (Signed JWT)

    Note over User,GW: Protected Downstream Requests
    User->>GW: GET /api/v1/ranking/{jobId} + Bearer JWT
    GW->>GW: AuthenticationFilter validates JWT signature & expiry
    GW->>AUTH: (Injects verified user/role headers downstream)
    GW-->>User: 200 OK / 401 Unauthorized
```
*Figure 6.1: OTP Registration, JWT Issuance & API Gateway Validation Flow*

### 6.2 Detailed Microservice Responsibilities & Design Patterns

Rather than coupling business workflows inside a monolithic runtime, **TalentIQ** distributes domain responsibilities across **11 autonomous Spring Boot 3.4.0 microservices**, each owning its bounded context, persistence store, and event contracts. Below is the detailed service-by-service architectural breakdown, followed by the exact design patterns implemented within each service.

#### 6.2.1 `eureka-server` (Port `8761`)
- **Service Responsibility:** Acts as the centralized service discovery registry for the entire TalentIQ ecosystem. Every microservice registers its network address and health status with Eureka on startup and sends periodic heartbeats, eliminating hardcoded hostnames or IP addresses across Docker Compose and Kubernetes deployments.
- **Core Components & Integrations:** Configured with `@EnableEurekaServer` (`register-with-eureka: false`, `fetch-registry: false`) and Spring Boot Actuator (`/actuator/prometheus`) for registry availability monitoring.
- **Design Patterns Applied:**
  - **Service Registry Pattern:** Provides dynamic service registration and lookup for `api-gateway` and all OpenFeign clients.

```mermaid
flowchart TB
    EUREKA["Eureka Server :8761\nNetflix Eureka Service Registry\nregister-with-eureka: false | fetch-registry: false"]

    subgraph CLIENTS["Registering Clients (10 Spring Boot Microservices)"]
        direction LR
        C1["api-gateway :8090"]
        C2["authentication :8091"]
        C3["user-management :8069"]
        C4["job-description :8084"]
        C5["resume-management :8073"]
        C6["ai-screening :8075"]
        C7["candidate-ranking :8086"]
        C8["recruiter-chat :8087"]
        C9["notification :8088"]
        C10["interview-scheduling :8095"]
    end

    subgraph CONSUMERS["Registry Consumers (Client-Side Load Balancing)"]
        direction LR
        GW["api-gateway :8090\nResolves lb://service-name on every request"]
        FEIGN["OpenFeign Clients\ncandidate-ranking -> ai-screening\nrecruiter-chat -> ai-screening\n(Resilience4j Circuit Breaker)"]
    end

    CLIENTS -->|"1. Register on startup\n2. Periodic heartbeats"| EUREKA
    EUREKA -->|"3. Fetch & cache registry"| CONSUMERS
    CONSUMERS -->|"4. Direct service-to-service calls"| CLIENTS
```
*Figure 6.2: Eureka Service Registration, Heartbeat & Discovery Flow*

#### 6.2.2 `api-gateway` (Port `8090`)
- **Service Responsibility:** Serves as the single reactive edge entry point for all React 18 SPA traffic. It terminates external HTTP requests, enforces global CORS policies, validates JWT bearer tokens before traffic reaches internal services, and routes requests dynamically via Eureka service discovery (`lb://`).
- **Core Components & Integrations:** Built on Spring Cloud Gateway (WebFlux) with `AuthenticationFilter` and `CorsConfig`. Public `/api/v1/auth/**` routes bypass JWT filtering, while all protected routes (`/api/v1/users/**`, `/api/v1/jobs/**`, `/api/v1/resumes/**`, `/api/v1/screening/**`, `/api/v1/ranking/**`, `/api/v1/chat/**`, `/api/v1/copilot/**`, `/api/v1/interviews/**`) require a valid JWT and receive injected identity headers downstream.
- **Design Patterns Applied:**
  - **API Gateway Pattern:** Centralizes cross-cutting concerns (authentication, CORS, routing) away from individual domain services.
  - **Client-Side Load Balancing (`lb://`):** Resolves healthy service instances dynamically through Eureka.
  - **Edge Security Filter Chain:** Validates HMAC-SHA512 JWT signatures and expiration at the perimeter.

```mermaid
flowchart LR
    SPA["React 18 SPA\n(Vite + TanStack Query)"]
    EUR["Eureka Server :8761\n(Service Registry)"]

    subgraph GW["API Gateway :8090 (Spring Cloud Gateway WebFlux)"]
        direction LR
        S1["1. CORS\nCorsConfig\nGlobal Policy"]
        S2["2. Route Match\n/api/v1/**\nPublic vs Protected"]
        S3["3. JWT Validation\nAuthenticationFilter\nHMAC-SHA512 + Expiry"]
        S4["4. Identity Headers\nInject User ID & Role\nfor Downstream"]
        S5["5. lb:// Routing\nEureka Lookup +\nLoad Balancing"]
        PUB["Public Route\n/api/v1/auth/**\nSkips JWT Filter"]
        ERR["Invalid / Expired JWT\n401 Unauthorized\nStopped at Edge"]
        S1 --> S2
        S2 -->|"Public"| PUB --> S5
        S2 -->|"Protected"| S3
        S3 -->|"Invalid"| ERR
        S3 -->|"Valid"| S4 --> S5
    end

    DS["Downstream Microservices\n(users, jobs, resumes, screening, ranking, chat, interviews)"]

    SPA -->|"HTTPS + Bearer JWT"| S1
    EUR -.->|"Lookup lb://name"| S5
    S5 -->|"Routed Request"| DS
```
*Figure 6.3: API Gateway Request Flow: CORS, JWT Validation & lb:// Routing*

#### 6.2.3 `authentication-service` (Port `8091`)
- **Service Responsibility:** Owns user identity, registration, and credential security. It manages 6-digit OTP signup verification, BCrypt password hashing, login JWT issuance, password reset/change workflows, and initial admin account bootstrapping.
- **Core Components & Integrations:** Houses `AuthController`, `PendingUserCacheService`, `OtpService`, `OutboxEventPublisher`, `OutboxPoller`, and `AdminSeeder`. Persists verified credentials in `auth_db` (PostgreSQL), caches pending registrations and OTPs with TTL in Redis (`6379`), and publishes `auth-events` to Apache Kafka.
- **Design Patterns Applied:**
  - **Transactional Outbox Pattern:** Atomically writes `OutboxEvent` records in the same PostgreSQL transaction as user creation, with `OutboxPoller` (`@Scheduled(fixedDelay = 5000)`) polling safely via `FOR UPDATE SKIP LOCKED`.
  - **Cache-Aside / TTL Ephemeral Store:** Stores unverified signup payloads and OTPs in Redis so incomplete registrations never pollute `auth_db`.
  - **Data Seeder Pattern:** `AdminSeeder` ensures deterministic administrative account initialization on startup.

#### 6.2.4 `user-management-service` (Port `8069`)
- **Service Responsibility:** Maintains recruiter and user domain profiles independently from authentication credentials. When a user completes OTP verification in `authentication-service`, this service asynchronously provisions their profile and emits downstream profile lifecycle events.
- **Core Components & Integrations:** Implements `UserController`, `RecruiterService`, `AuthEventConsumer`, `IdempotencyAspect`, and a Gateway Header Auth Filter. Owns `user_db` (PostgreSQL with Flyway migrations), consumes `auth-events` (`user-management-group`), and produces `user-events`.
- **Design Patterns Applied:**
  - **Database-per-Service Pattern:** Isolates user profile data in `user_db` with Flyway schema versioning.
  - **AOP Idempotent Consumer Pattern:** Uses `@IdempotentConsumer` and `IdempotencyAspect` backed by `ProcessedEvent` tracking to guarantee duplicate Kafka `auth-events` are safely ignored.

#### 6.2.5 `job-description-service` (Port `8084`)
- **Service Responsibility:** Manages the complete lifecycle of job requisitions (creation, updates, deletion, required skills, and recruiter job listings) while generating and indexing 768-dimensional semantic vector embeddings for every job description.
- **Core Components & Integrations:** Contains `JobDescriptionController`, `JobDescriptionService`, Gateway Header Auth Filter, and Spring AI `EmbeddingModel` (`nomic-embed-text`). Owns `job_db` with `pgvector` (HNSW `COSINE_DISTANCE`, 768 dimensions), publishes `job-events` to Kafka, and exposes internal endpoints (`/internal/jobs/**`) for screening and ranking services.
- **Design Patterns Applied:**
  - **Repository & DTO Separation Pattern:** Decouples JPA/pgvector persistence entities from external API contracts.
  - **Semantic Vector Indexing Pattern:** Automatically converts unstructured job descriptions into HNSW-indexed embeddings at write time for sub-second similarity matching.

#### 6.2.6 `resume-management-service` (Port `8073`)
- **Service Responsibility:** Coordinates single and bulk PDF/DOCX resume uploads, durable file storage, saga-based workflow tracking across AI screening and ranking, and automated compensation/cleanup when downstream processing fails or times out.
- **Core Components & Integrations:** Includes `ResumeController`, `ResumeInternalController`, `SagaOrchestrator`, `SagaInstance`, `SagaTimeoutScheduler`, `KafkaEventPublisher`, `OutboxPoller`, `ResumeParsedConsumer`, and `ResumeStatusConsumer`. Owns `resume_db` (PostgreSQL) and integrates with AWS S3 (`talent-intelligence-resumes-2026`), producing `resume-uploaded` and `resume-deleted` while consuming `resume-parsed` and `resume-status-updated`.
- **Design Patterns Applied:**
  - **Orchestrated Saga & Compensation Pattern:** `SagaOrchestrator` tracks state transitions (`STARTED -> PARSED -> COMPLETED` or `COMPENSATING -> COMPENSATED`), while `SagaTimeoutScheduler` detects stalled workflows and rolls back failed resumes.
  - **Transactional Outbox Pattern:** Guarantees `resume-uploaded` and `resume-deleted` events are never lost even during transient Kafka broker outages.
  - **Two-Tier Storage Strategy:** Persists files primarily in AWS S3 with automatic local filesystem fallback for resilience and local development.

#### 6.2.7 `ai-screening-service` (Port `8075`)
- **Service Responsibility:** Executes the heavy AI document processing pipeline: downloading resumes from S3/local storage, extracting text with Apache Tika, splitting text into overlapping sentence-aware chunks, indexing 768-dim vectors into `pgvector`, running structured LLM skill/profile evaluation via Groq (`llama-3.3-70b-versatile`), and computing job-resume cosine similarity.
- **Core Components & Integrations:** Houses `ScreeningController`, `InternalScreeningController`, `InternalChunksController`, `TikaParser`, `TextChunker` (`TARGET_CHUNK_CHARS = 800`, `OVERLAP_CHARS = 120`), `OllamaScreeningService`, `SkillNormalizerService`, and `ResumeManagementClient`. Owns `screening_db` (`pgvector`), consumes `resume-uploaded` and `resume-deleted`, and emits `resume-parsed` and `resume-status-updated`.
- **Design Patterns Applied:**
  - **Circuit Breaker, Retry & TimeLimiter (Resilience4j):** Protects OpenFeign calls to `resume-management-service` via `ResumeManagementClientFallbackFactory` and implements HTTP `429` backoff retries (`6s`) against Groq Cloud.
  - **AOP Idempotent Consumer Pattern:** Prevents redundant, expensive LLM inference if `resume-uploaded` is redelivered.
  - **Builder & Strategy Pattern:** Supports runtime switching between Groq Cloud (`USE_OPENAI_CHAT=true`) and local Ollama (`USE_OLLAMA_CHAT=false`).

#### 6.2.8 `candidate-ranking-service` (Port `8086`)
- **Service Responsibility:** Aggregates deterministic skill coverage, semantic vector similarity, and AI confidence into an explainable **50/30/20 Hybrid Match Score**, persists detailed `ScreeningReport` records, and maintains real-time per-job candidate leaderboards.
- **Core Components & Integrations:** Comprises `RankingController`, `InternalScreeningReportController`, `RankingService`, `SkillNormalizerService`, `AIScreeningServiceClientFallbackFactory`, `ResumeParsedConsumer`, and `ResumeDeletedConsumer`. Owns `ranking_db` (PostgreSQL) and Redis Sorted Sets (`ZSET`), consumes `resume-parsed` and `resume-deleted`, and produces `resume-status-updated`.
- **Design Patterns Applied:**
  - **Circuit Breaker & Graceful Fallback Pattern:** If `ai-screening-service` fails or times out, `AIScreeningServiceClientFallbackFactory` degrades gracefully to `100%` deterministic skill matching (`aiScreened = false`) so recruiters never see a 500 error.
  - **Leaderboard Cache Pattern (Redis `ZSET`):** Maintains `O(log N)` sorted candidate rankings per `jobId` for instant dashboard rendering.
  - **AOP Idempotent Consumer & Builder Pattern:** Deduplicates `resume-parsed` events and constructs immutable `ScreeningReport` entities via `ScreeningReport.builder()`.

#### 6.2.9 `recruiter-chat-service` (Port `8087`)
- **Service Responsibility:** Powers the Agentic RAG Recruiter Copilot, allowing recruiters to ask natural-language questions across candidate resumes, compare applicants, retrieve job rankings, and generate tailored interview questions with grounded, non-hallucinated responses.
- **Core Components & Integrations:** Implements `ChatController`, `QueryRouterService`, `RagPipelineService`, `HybridRetrievalService`, `DocumentJoinerService`, `RerankingService`, `RecruiterAssistantTools`, `RedisChatMemory`, `AiScreeningServiceClient`, and `ResumeDeletedConsumer`. Owns `chat_db` (`pgvector`, Flyway) and Redis (`RedisChatMemory`), uses Groq `qwen/qwen3.8-27b`, consumes `resume-deleted`, and emits `chat.interaction.completed`.
- **Design Patterns Applied:**
  - **Query Router Pattern:** Classifies intent into `TOOL_CALL`, `VECTOR_SEARCH`, or `CONVERSATIONAL` to avoid unnecessary vector queries or tool overhead.
  - **Multi-Stage RAG Pipeline (Rewrite + Multi-Query + Hybrid Retrieval + RRF + Rerank):** Combines LLM query rewriting, 3-variant query expansion, `pgvector` + Feign keyword fallback, Reciprocal Rank Fusion (`k = 60`), and `nomic-embed-text` cosine reranking (Top 5).
  - **Tool/Function Calling & Externalized Chat Memory:** Exposes `RecruiterAssistantTools` to `ChatClient` and persists multi-turn context in `RedisChatMemory`.

#### 6.2.10 `notification-service` (Port `8088`)
- **Service Responsibility:** Operates as a purely event-driven asynchronous email notification hub—exposing zero REST endpoints—to dispatch OTP codes, welcome messages, resume upload/screening confirmations, and interview schedules via Gmail SMTP.
- **Core Components & Integrations:** Consists of `NotificationConsumer` (`notification-group`), `EmailService`, `InterviewEmailService`, and `IdempotencyAspect`. Uses Redis for idempotency tracking and consumes 7 Kafka topics (`auth-events`, `user-events`, `resume-uploaded`, `resume-parsed`, `resume-screened`, `interview-scheduled`, `interview-status-updated`).
- **Design Patterns Applied:**
  - **Event-Driven Consumer & Decoupled I/O Pattern:** Completely isolates slow external SMTP network I/O from user-facing APIs.
  - **AOP Idempotent Consumer Pattern:** Guarantees users never receive duplicate OTP or interview confirmation emails on Kafka rebalance/redelivery.

#### 6.2.11 `interview-scheduling-service` (Port `8095`)
- **Service Responsibility:** Manages single and bulk interview scheduling for shortlisted candidates, tracks interview statuses per job requisition, and automatically expires missed or stale interview slots.
- **Core Components & Integrations:** Includes `InterviewController`, `InterviewService`, `InterviewAutoExpireScheduler`, and a Gateway Header Auth Filter. Owns `interview_db` (PostgreSQL) and emits `interview-scheduled` and `interview-status-updated` events to Kafka.
- **Design Patterns Applied:**
  - **Scheduled Job / State Expiration Pattern:** `InterviewAutoExpireScheduler` periodically transitions overdue scheduled interviews to `EXPIRED` and notifies downstream consumers via Kafka.
  - **Event-Driven Notification Trigger:** Publishes domain events rather than coupling directly to SMTP or `notification-service`.

### 6.3 Frontend React 18 SPA Architecture

Built with **React `18.3.1`**, **Vite `6.0.5`**, **Tailwind CSS `3.4.17`**, **TanStack React Query `5.62.0`**, and **Zustand `5.0.2`**:

- **Public Route:** `/auth` (`AuthPage` with landing sections and interactive hero demo).
- **Protected `AppShell` Routes:** `/dashboard`, `/jobs`, `/candidates`, `/resumes`, `/ranking`, `/ranking/:jobId`, `/interviews`, `/chat`, `/analytics`, `/settings`.
- **Rich Interactive Libraries:** `recharts` (`2.15.0`) for ranking & funnel analytics, `@react-three/fiber` + `@react-three/drei` + `three` for an interactive 3D robot assistant, `framer-motion` & `gsap` for animations, `react-dropzone` for bulk resume uploads, and `react-markdown` + `remark-gfm` for streaming/formatted Copilot responses.

---

## Chapter 7: DevOps, Cloud Infrastructure & Observability

### 7.1 Docker Compose & Kubernetes Orchestration

- **Docker Compose (`docker-compose.yml`):** Orchestrates **24 containers** on the `talent-network` bridge network—`postgres` (`ankane/pgvector:latest` on `5435`), `redis` (`6379`), `ollama` (`11434`), `zookeeper` (`2181`), `kafka` (`9092`/`29092`), all **11 microservices**, and **8 observability containers**.
- **Kubernetes (`k8s/`):** Separates workloads into `talent-platform` and `talent-monitoring` namespaces (`namespaces.yaml`), routing external traffic through `platform-ingress` (`ingress.yaml`) to `api-gateway`, backed by `pvc.yaml`, `secrets.yaml`, `databases.yaml`, `ollama.yaml`, and `microservices.yaml`.

### 7.2 AWS EKS Terraform Infrastructure Topology

The `terraform/` directory provisions a production AWS environment (`talentiq-dev` in `eu-north-1`):

```mermaid
flowchart TB
    subgraph AWS["AWS Cloud (eu-north-1 | talentiq-dev)"]
        IGW["Internet Gateway"]
        subgraph VPC["AWS VPC (03-vpc.tf & 04-subnets.tf)"]
            subgraph PUB["Public Subnets"]
                ALB["Application Load Balancer\n(05-security-groups.tf)"]
                NAT["NAT Gateway + EIP"]
            end
            subgraph PRIV["Private Subnets"]
                EKS["AWS EKS Cluster (08-eks-cluster.tf)\nNode Group: m7i-flex.large (1-3 nodes)"]
                subgraph NS1["Namespace: talent-platform"]
                    PODS["11 Microservice Pods + pgvector + Kafka + Redis + Ollama"]
                end
                subgraph NS2["Namespace: talent-monitoring"]
                    MON["Prometheus + Grafana + Alertmanager"]
                end
                EKS --> NS1 & NS2
            end
            IGW --> ALB & NAT
            ALB --> EKS
            PODS --> NAT
        end
        ECR["AWS ECR Repositories\n+ Lifecycle Policy (07-ecr.tf)"]
        IAM["IAM OIDC Provider + EKS Roles\n+ s3_resumes_policy (06-iam.tf)"]
        S3["AWS S3 Bucket\ntalent-intelligence-resumes-2026"]

        EKS -.->|"Pull Images"| ECR
        PODS -->|"IRSA / IAM Role"| S3
    end
```
*Figure 7.1: AWS EKS Production Infrastructure Provisioned via Terraform (`eu-north-1`)*

### 7.3 Prometheus, Grafana & Alertmanager Observability Pipeline

All 11 Spring Boot microservices expose `/actuator/prometheus` via `micrometer-registry-prometheus`, scraped alongside 5 infrastructure exporters.

```mermaid
flowchart LR
    subgraph TARGETS["Monitored Targets"]
        MS["11 Spring Boot Services\n(/actuator/prometheus)"]
        EX1["postgres-exporter :9187"]
        EX2["redis-exporter :9121"]
        EX3["kafka-exporter :9308"]
        EX4["node-exporter :9100"]
        EX5["cadvisor :8081"]
    end

    PROM["Prometheus :9090\n(prometheus.yml + alert.rules.yml)"]
    GRAF["Grafana :3002\n(platform_dashboard.json)"]
    AM["Alertmanager :9093\n(alertmanager.yml)"]
    MAIL["Gmail SMTP Alerts"]

    MS & EX1 & EX2 & EX3 & EX4 & EX5 -->|"Scrape Metrics"| PROM
    PROM -->|"PromQL Queries"| GRAF
    PROM -->|"Firing Rules"| AM --> MAIL
```
*Figure 7.2: End-to-End Observability & Alerting Architecture*

---

## Chapter 8: Conclusions, Limitations & Future Scope

### 8.1 Conclusion

**TalentIQ** demonstrates how modern enterprise backend engineering, asynchronous event streaming, and multi-stage Retrieval-Augmented Generation can be unified into a resilient, explainable recruitment platform. By pairing **11 Spring Boot 3.4.0 microservices** with **Apache Kafka**, **Transactional Outbox**, **Orchestrated Sagas**, **AOP Idempotent Consumers**, **Resilience4j**, **pgvector** hybrid RAG, and **AWS EKS Terraform** automation, the platform eliminates synchronous LLM bottlenecks, prevents dual-write data loss, and delivers transparent, auditable candidate rankings.

### 8.2 System Limitations

1. **No Distributed Tracing:** Neither `pom.xml`, `docker-compose.yml`, nor `k8s/` currently includes OpenTelemetry, Zipkin, or Jaeger for cross-service trace correlation.
2. **Single-Region EKS Cluster:** Terraform provisions a single-region (`eu-north-1`) node group (`1–3` nodes) rather than multi-region active-active failover.
3. **LLM Rate-Limit Sensitivity:** High-volume bulk screening depends on external Groq API quotas unless switched to local Ollama (`USE_OLLAMA_CHAT=true`).

### 8.3 Future Scope

- **Distributed Tracing:** Integrate Micrometer Tracing + OpenTelemetry + Grafana Tempo/Zipkin across all 11 services and Kafka headers.
- **Automated AI Interview Evaluation:** Extend `interview-scheduling-service` with WebRTC video recording and Whisper/LLM transcript scoring.
- **Managed Cloud Data Tiers:** Migrate in-cluster PostgreSQL/Kafka/Redis to Amazon RDS (`pgvector`), Amazon MSK, and ElastiCache for multi-AZ SLA guarantees.

---

## Appendix-A: Service Ports, Databases & Healthcheck Probes

| Service | Container Name | Port | Database / Cache | Actuator Health Endpoint |
| :--- | :--- | :---: | :--- | :--- |
| `eureka-server` | `talent-eureka-server` | `8761` | — | `GET http://localhost:8761/actuator/health` |
| `api-gateway` | `talent-api-gateway` | `8090` | — | `GET http://localhost:8090/actuator/health` |
| `authentication-service` | `talent-auth-service` | `8091` | `auth_db`, Redis | `GET http://localhost:8091/actuator/health` |
| `user-management-service` | `talent-user-service` | `8069` | `user_db` | `GET http://localhost:8069/actuator/health` |
| `job-description-service` | `talent-job-service` | `8084` | `job_db` (`pgvector`) | `GET http://localhost:8084/actuator/health` |
| `resume-management-service` | `talent-resume-service` | `8073` | `resume_db`, S3 | `GET http://localhost:8073/actuator/health` |
| `ai-screening-service` | `talent-ai-screening-service` | `8075` | `screening_db` (`pgvector`), S3 | `GET http://localhost:8075/actuator/health` |
| `candidate-ranking-service` | `talent-candidate-ranking-service` | `8086` | `ranking_db`, Redis `ZSET` | `GET http://localhost:8086/actuator/health` |
| `recruiter-chat-service` | `talent-recruiter-chat-service` | `8087` | `chat_db` (`pgvector`), Redis | `GET http://localhost:8087/actuator/health` |
| `notification-service` | `talent-notification-service` | `8088` | Redis | `GET http://localhost:8088/actuator/health` |
| `interview-scheduling-service` | `talent-interview-service` | `8095` | `interview_db` | `GET http://localhost:8095/actuator/health` |

---

## References

1. Apache Software Foundation. *Apache Kafka Documentation (7.5 / 3.x)*. https://kafka.apache.org/documentation/
2. Apache Software Foundation. *Apache Tika Content Analysis Toolkit*. https://tika.apache.org/
3. Cormack, G. V., Clarke, C. L. A., & Buettcher, S. (2009). *Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods*. SIGIR '09, 758–759.
4. HashiCorp. *Terraform AWS Provider Documentation*. https://registry.terraform.io/providers/hashicorp/aws/
5. Lewis, P., et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS 2020.
6. PostgreSQL & `pgvector` Contributors. *pgvector: Open-Source Vector Similarity Search for Postgres*. https://github.com/pgvector/pgvector
7. Resilience4j Authors. *Resilience4j Fault Tolerance Library for Java*. https://resilience4j.readme.io/
8. Richardson, C. (2018). *Microservices Patterns: With Examples in Java* (Outbox, Saga, API Gateway). Manning Publications.
9. Spring Engineering Team. *Spring Boot 3.4.0 & Spring Cloud 2024.0.0 Reference Documentation*. https://spring.io/projects/spring-boot
10. Spring AI Team. *Spring AI 1.0.0 Reference Documentation (ChatClient, VectorStore, Tool Calling)*. https://docs.spring.io/spring-ai/reference/
