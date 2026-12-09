# TalentIQ: Enterprise-Grade AI Resume Screening Platform
## Complete Master Technical & Spoken Interview Guide
**Candidate:** Priyanshu | **Roll Number:** 2401301024 | **Degree:** B.Tech Computer Science & Engineering
**Core Focus:** 11 Microservices Architecture, Kafka Event-Driven Orchestration, Outbox Pattern, Hybrid Scoring, RAG Engine, PostgreSQL/pgvector, Resilience4j, Kubernetes & Cloud Deployment.

---

# SECTION 0: ARCHITECTURE AT A GLANCE & CANDIDATE CONTRIBUTION

### "What was YOUR specific contribution to this project?" (Spoken Answer)
"Sir/Ma'am, in this project I designed and built the entire distributed backend architecture, comprising 11 Spring Boot microservices, from the ground up. 

Specifically, my contributions span four key engineering pillars:

1. **Distributed System & Event-Driven Reliability:**
   - I designed and implemented the **Transactional Outbox Pattern** in `resume-management-service` using Spring's `@Transactional(propagation = MANDATORY)` and a scheduled `OutboxPoller` using `FOR UPDATE SKIP LOCKED`. This completely solved the notorious dual-write problem between PostgreSQL and Apache Kafka.
   - I built custom **Idempotent Kafka Consumers** using Spring AOP (`@IdempotentConsumer`) paired with a `processed_events` table and an automated daily purge job (`ProcessedEventCleanupJob`) to guarantee at-least-once Kafka deliveries never produce duplicate rankings or database corruption.
   - I configured Kafka `@RetryableTopic` with exponential backoff and Dead Letter Topics (`-dlt`) across all consumers.

2. **AI Screening & Hybrid Scoring Engine:**
   - In `ai-screening-service`, I engineered the asynchronous document ingestion pipeline: Apache Tika for binary PDF extraction, a custom text chunker with sliding windows (800 character target with 120 character overlap), and pgvector dense embeddings (768 dimensions using `nomic-embed-text` via Ollama).
   - In `candidate-ranking-service`, I authored the **Confidence-Weighted Hybrid Scoring Algorithm**:
     $$	ext{Final Score} = (0.50 	imes 	ext{Skill Math}) + (0.30 	imes 	ext{Cosine Sim} 	imes 100) + (0.20 	imes 	ext{Confidence} 	imes 100)$$
   - I built `SkillNormalizerService` with synonym mapping (e.g., K8s $\leftrightarrow$ Kubernetes, ReactJS $\leftrightarrow$ React) and section weight heuristics.
   - I wired real-time leaderboards into **Redis Sorted Sets (ZSET)** using `ZREVRANGE` for $O(\log N)$ leaderboard queries.

3. **Recruiter Chat RAG Pipeline:**
   - In `recruiter-chat-service`, I built an end-to-end 7-stage Retrieval-Augmented Generation pipeline: Query Rewriting, Multi-Query Expansion, Hybrid Retrieval (combining dense pgvector cosine distance and keyword matching), Reciprocal Rank Fusion (RRF), Cross-Encoder Reranking, and structured prompt construction for LLaMA 3.3.

4. **Production Readiness, DevOps & Observability:**
   - I containerized all 11 services with multi-stage Docker builds and created complete Kubernetes manifests with custom liveness/readiness probes to handle slow AI model warmups.
   - I scripted AWS EKS, VPC, ECR, and IAM roles using Terraform.
   - I integrated Micrometer with Prometheus and Grafana dashboards, exposing custom business metrics like `ranking.calculation.duration` and `ranking.redis.updates.total`.

*One-liner to remember:* I didn't just stitch APIs together; I solved core distributed systems challenges—dual writes, idempotency, race conditions, and vector search scalability—across 11 microservices."

---

# SECTION A: THE ENGINEERING STORIES — CHALLENGES & HOW I OVERCAME THEM

### Story 1: The Dual-Write Problem — Database Save vs. Kafka Publish
**The Struggle:**
"Let me share a very interesting bug I hit during early development. When a recruiter uploaded a resume, my controller would save the candidate record to PostgreSQL and immediately call `kafkaTemplate.send('resume-uploaded', event)`. In happy-path testing, it worked smoothly. 
However, during stress testing, if the Kafka broker suffered network latency or timed out, the database save had already committed, but the event was never published! The resume was sitting in `candidate_resumes` with status `UPLOADED`, but `ai-screening-service` never received the message. The resume was stuck in limbo forever.
My first instinctive reaction was: *'Let me just slap `@Transactional` on the method.'* But when I studied how distributed transactions actually work, I realized: **Kafka is an external resource outside the JDBC DataSource transaction manager!** Spring's `@Transactional` only commits or rolls back database rows; it has zero rollback control over an external message broker. If the DB commits and Kafka fails, or if Kafka sends but the DB commit crashes right after, you have state inconsistency.

**The Solution — Transactional Outbox Pattern:**
To solve this, I implemented the Transactional Outbox Pattern:
1. Inside the exact same database transaction that persists the resume metadata, I insert a row into an `outbox_events` table with `status = PENDING`. Both records commit atomically inside PostgreSQL.
2. A scheduled background poller (`OutboxPoller`) runs every 5 seconds, selects pending records, and publishes them to Kafka synchronously via `kafkaTemplate.send().get()`.
3. Once Kafka acknowledges the publish, the poller marks the outbox record as `PUBLISHED`. If Kafka is down, the poller simply catches the error and retries on the next tick without losing any events.

*One-liner to remember:* You cannot wrap external network systems in local SQL transactions; the Outbox pattern guarantees atomic state changes by decoupling database persistence from broker transport."

---

### Story 2: The Multi-Pod Outbox Race Condition — `FOR UPDATE SKIP LOCKED`
**The Struggle:**
"Once I had the Outbox pattern working locally, I deployed `resume-management-service` onto multiple Kubernetes replicas for high availability. Immediately, a new problem arose: Pod 1 and Pod 2 both ran their `@Scheduled` outbox poller at the exact same timestamp! Both pods read the same pending outbox rows and both published duplicate `resume-uploaded` events to Kafka. Downstream, `ai-screening-service` was parsing the exact same PDF twice!

**The Solution:**
I modified the repository query using PostgreSQL's row-level locking feature:
```sql
SELECT * FROM outbox_events 
WHERE status = 'PENDING' 
ORDER BY created_at ASC 
LIMIT 50 
FOR UPDATE SKIP LOCKED;
```
When Pod 1 acquires locks on the first 50 rows, Pod 2's query doesn't block or wait; it literally skips those locked rows and grabs the next available rows. This completely eliminated inter-pod lock contention and duplicate outbox publishing.

*One-liner to remember:* `FOR UPDATE SKIP LOCKED` turns PostgreSQL into a high-throughput, non-blocking distributed work queue across competing pods."

---

### Story 3: The Race Condition Between Parallel Consumers
**The Struggle:**
"When `ai-screening-service` finishes parsing a resume, it emits a `resume-parsed` event. This event is consumed in parallel by two services: `resume-management-service` and `candidate-ranking-service`.
In `candidate-ranking-service`, the consumer immediately kicked off the scoring pipeline. Part of scoring involves fetching the candidate's verified name and email from `resume-management-service` via OpenFeign. 
The race condition was: both consumers received the Kafka message at the exact same millisecond. While `candidate-ranking-service` was already executing OpenFeign HTTP calls, `resume-management-service` was still parsing the JSON and writing the updated name from 'Unknown' to 'Aarav Gupta' in its database. As a result, the Feign call returned `candidateName = 'Unknown'`, and the final report was permanently persisted with an unknown candidate name!

**The Solution:**
I examined the pipeline execution order. Instead of calling `CandidateInfoClient` first, I restructured `RankingService.java` so that it first fetches the Job Description from `job-description-service`, downloads the resume text chunks from `ai-screening-service`, and executes the compute-heavy Skill Math loop in Java. By the time the thread finishes the skill math and reaches line 53 to fetch candidate metadata, `resume-management-service` has easily committed its database transaction. Furthermore, the event payload itself acts as a safeguard.

*One-liner to remember:* In distributed event-driven systems, never assume sequential order between parallel consumers; sequence execution to absorb latency or leverage event payloads as immutable fallback state."

---

### Story 4: Duplicate Message Consumption — Idempotency with AOP
**The Struggle:**
"Because Kafka guarantees at-least-once delivery, consumer rebalances or transient network hiccups can cause a consumer to receive the exact same message twice. In `candidate-ranking-service`, duplicate consumption meant rerunning heavy LLM inferences on Ollama, computing cosine similarity again, and making redundant database writes.

**The Solution:**
I developed a clean, reusable Spring AOP solution. I created a custom annotation `@IdempotentConsumer(topic = "resume-parsed")` and an aspect `IdempotencyAspect`. 
When `OutboxPoller` publishes an event, it injects an `event-id` header (a unique UUID). 
The aspect intercepts the Kafka listener, reads the `event-id` header, and checks a dedicated `processed_events` table in PostgreSQL:
1. If the `event-id` already exists, the aspect logs a warning and aborts execution before the business logic runs.
2. If it is new, it lets the method execute, inserts the `event-id` with the topic name and current timestamp into `processed_events`, and commits.
To keep the database lean, I implemented a scheduled `ProcessedEventCleanupJob` that runs every midnight and purges records older than 7 days.

*One-liner to remember:* Idempotency at the consumer boundary protects downstream databases and costly AI inference loops from Kafka's at-least-once replay mechanics."

---

### Story 5: Kubernetes CrashLoopBackOff & AI Warmup Probes
**The Struggle:**
"When I deployed `ai-screening-service` to our Kubernetes cluster, the pods kept entering `CrashLoopBackOff`. 
Looking into `kubectl logs`, the Spring Boot application was healthy, but on startup, it was connecting to local Ollama containers and warming up the `nomic-embed-text` model and pgvector connection pools. This warmup took roughly 45 to 60 seconds.
However, Kubernetes default readiness and liveness probes were pinging `/actuator/health` every 10 seconds with a failure threshold of 3. Because the service didn't respond within 30 seconds, K8s marked the pod as dead, killed the container, and restarted it—trapping it in an infinite restart loop!

**The Solution:**
I tuned the Kubernetes Deployment manifests with proper probe configurations:
```yaml
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8085
  initialDelaySeconds: 60
  periodSeconds: 10
  failureThreshold: 5
livenessProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8085
  initialDelaySeconds: 90
  periodSeconds: 15
```
This gave the JVM and AI inference models ample time to load into memory before Kubernetes began evaluating pod traffic readiness.

*One-liner to remember:* Heavy AI/ML microservices require tailored Kubernetes health probe lifecycles to decouple cold model startup times from operational failure detection."

---

### Story 6: Ollama Token Context Overflow
**The Struggle:**
"In `ai-screening-service` and `candidate-ranking-service`, when evaluating multi-page executive resumes (often 4 to 6 pages), sending the complete raw text along with a detailed job description to Ollama caused token limit overflows and out-of-memory errors on the GPU/CPU runners.

**The Solution:**
I engineered two safeguards:
1. In `TextChunker`, resumes are broken into focused 800-character chunks with 120-character overlap for vector search.
2. For the direct semantic screening call (`/internal/screening/ollama`), I implemented an intelligent truncation strategy capping the text at 2,500 characters. Resume research shows that candidate identity, education, core technical skills, and most recent work experience are consistently concentrated in the first 2 pages. This guaranteed deterministic LLM response times under 2 seconds while preserving high evaluation fidelity.

*One-liner to remember:* LLM context management requires strategic input truncation and semantic chunking to balance inference latency with information density."

---

# SECTION B: THE 11 MICROSERVICES — COMPLETE ARCHITECTURAL BREAKDOWN

### 1. API Gateway
- **Core Tech:** Spring Cloud Gateway
- **Database:** `None (Stateless)`
- **Tables:** `Global JWT Filter, RouteLocator`
- **Purpose:** Exposes external endpoints on port 8080. Validates JWT tokens on incoming Authorization headers, enforces role-based routing (RECRUITER vs CANDIDATE), injects verified X-User-Id and X-User-Role downstream headers, and manages CORS.
- **Key Endpoints:**
```
POST /api/v1/auth/** -> auth-service
POST /api/v1/resumes/** -> resume-management-service
GET /api/v1/rankings/** -> candidate-ranking-service
POST /api/v1/chat/** -> recruiter-chat-service
```
- **Kafka Interactivity:** None (HTTP Proxy)

### 2. Authentication Service
- **Core Tech:** Spring Boot + Spring Security
- **Database:** `auth_db (PostgreSQL)`
- **Tables:** `users, otp_tokens`
- **Purpose:** Handles user onboarding, authentication, password resets, and token lifecycle. Generates 6-digit cryptographic OTPs and publishes authentication audit events to Kafka.
- **Key Endpoints:**
```
POST /auth/signup
POST /auth/verify-otp
POST /auth/login
POST /auth/forgot-password
POST /auth/refresh-token
```
- **Kafka Interactivity:** auth-events (Producer: UserRegisteredEvent, OtpGeneratedEvent)

### 3. User Management Service
- **Core Tech:** Spring Boot
- **Database:** `user_db (PostgreSQL)`
- **Tables:** `user_profiles, processed_events`
- **Purpose:** Maintains recruiter and candidate profile metadata, company associations, subscription tiers, and recruiter permissions.
- **Key Endpoints:**
```
GET /users/profile
PUT /users/profile
GET /internal/recruiters/{id}
```
- **Kafka Interactivity:** auth-events (Consumer: syncs new users into user_profiles)

### 4. Resume Management Service
- **Core Tech:** Spring Boot + S3 SDK
- **Database:** `resume_db (PostgreSQL)`
- **Tables:** `candidate_resumes, outbox_events, saga_state`
- **Purpose:** Manages candidate resume files and metadata. Implements S3 primary storage with local filesystem fallback. Manages Saga state and publishes resume-uploaded via Outbox Pattern.
- **Key Endpoints:**
```
POST /resumes/upload (Multipart)
GET /resumes/{id}
DELETE /resumes/{id}
GET /internal/resumes/{id}/name
GET /internal/resumes/{id}/email
GET /internal/resumes/{id}/skills
```
- **Kafka Interactivity:** resume-uploaded (Producer via Outbox)
resume-parsed (Consumer -> updates status to PARSED, stores candidateName, email, skills)
resume-status-updated (Consumer -> updates status to SCREENED)

### 5. AI Screening Service
- **Core Tech:** Spring Boot + Apache Tika + Ollama
- **Database:** `ai_screening_db (PostgreSQL + pgvector)`
- **Tables:** `resume_chunks (raw text), vector_store (768-dim embeddings)`
- **Purpose:** Asynchronous document ingestion engine. Parses PDF/DOCX via Apache Tika, chunks text (800 chars / 120 overlap), generates 768-dim embeddings via nomic-embed-text into pgvector, extracts structured metadata via LLaMA 3, and runs pairwise semantic screening.
- **Key Endpoints:**
```
GET /internal/screening/chunks/{resumeId}
POST /internal/screening/ollama (ScreeningRequestDto -> Cosine Sim & Confidence)
```
- **Kafka Interactivity:** resume-uploaded (Consumer -> triggers full Tika parsing & indexing)
resume-parsed (Producer -> emits extracted candidate data)

### 6. Candidate Ranking Service
- **Core Tech:** Spring Boot + Resilience4j + Redis
- **Database:** `ranking_db (PostgreSQL) + Redis (ZSET)`
- **Tables:** `screening_reports, processed_events; Redis key: jd:ranking:{jobId}`
- **Purpose:** Automated candidate evaluation and leaderboard engine. Computes 50% Skill Math + 30% Cosine Similarity + 20% Confidence score. Updates Redis real-time leaderboards.
- **Key Endpoints:**
```
GET /rankings/{jobId}
GET /rankings/report/{resumeId}/{jobId}
POST /rankings/re-rank/{jobId}
```
- **Kafka Interactivity:** resume-parsed (Consumer -> triggers automatic scoring)
resume-status-updated (Producer -> emits SCREENED event)

### 7. Job Description Service
- **Core Tech:** Spring Boot + Ollama
- **Database:** `job_db (PostgreSQL + pgvector)`
- **Tables:** `job_descriptions (contains title, raw_text, required_skills, embedding)`
- **Purpose:** Stores recruiter job postings, required and preferred skills, experience thresholds, and generates job embeddings for semantic retrieval.
- **Key Endpoints:**
```
POST /jobs
GET /jobs/{id}
GET /internal/jobs/{id}/text
GET /internal/jobs/{id}/skills
GET /internal/recruiters/{recruiterId}/jobs
```
- **Kafka Interactivity:** None (Synchronous Feign provider)

### 8. Notification Service
- **Core Tech:** Spring Boot + JavaMailSender
- **Database:** `None (Stateless)`
- **Tables:** `None`
- **Purpose:** Consumes asynchronous events across the platform and dispatches transactional emails using Thymeleaf HTML templates.
- **Key Endpoints:**
```
None (Internal consumer only)
```
- **Kafka Interactivity:** auth-events (Consumer -> sends OTP emails)
resume-status-updated (Consumer -> sends Candidate Screened email to recruiter)

### 9. Recruiter Chat Service
- **Core Tech:** Spring Boot + Ollama + pgvector
- **Database:** `chat_db (PostgreSQL + pgvector)`
- **Tables:** `chat_history, conversation_sessions`
- **Purpose:** Interactive conversational agent allowing recruiters to ask natural language questions about candidate resumes. Implements 7-stage RAG pipeline.
- **Key Endpoints:**
```
POST /chat/query (Prompt + jobId/resumeId -> Streamed Answer)
```
- **Kafka Interactivity:** None (Direct pgvector & Ollama query)

### 10. Interview Scheduling Service
- **Core Tech:** Spring Boot
- **Database:** `interview_db (PostgreSQL)`
- **Tables:** `interview_slots, schedules`
- **Purpose:** Coordinates recruiter calendar availability, candidate interview slots, and sends calendar invites.
- **Key Endpoints:**
```
POST /interviews/schedule
GET /interviews/candidate/{id}
```
- **Kafka Interactivity:** resume-status-updated (Optional consumer for auto-triggering interview invites)

### 11. Service Registry (Eureka)
- **Core Tech:** Spring Cloud Netflix Eureka
- **Database:** `In-Memory`
- **Tables:** `Peer discovery cache`
- **Purpose:** Provides dynamic client-side service registration and discovery for local development and non-K8s environments.
- **Key Endpoints:**
```
Eureka Dashboard on port 8761
```
- **Kafka Interactivity:** Heartbeats from all 10 microservices

---

# SECTION C: COMPLETE END-TO-END REQUEST FLOWS

### Flow 1: Recruiter Signs Up & Authenticates
1. Recruiter submits `POST /api/v1/auth/signup` with email, password, and name.
2. `API Gateway` routes request to `authentication-service`.
3. `authentication-service` hashes password via BCrypt, generates a 6-digit random OTP, saves to `otp_tokens`, and publishes `OtpGeneratedEvent` to `auth-events` Kafka topic.
4. `notification-service` consumes the event, renders `otp-template.html`, and emails the code.
5. Recruiter submits `POST /api/v1/auth/verify-otp`.
6. Upon validation, `authentication-service` marks user active, emits `UserRegisteredEvent` to `auth-events`, and returns signed JWT access + refresh tokens.
7. `user-management-service` consumes `UserRegisteredEvent` and initializes recruiter profile in `user_profiles`.

---

### Flow 2: Recruiter Uploads Resume (The Master Ingestion Pipeline)
1. Recruiter uploads candidate PDF via `POST /api/v1/resumes/upload?jobId=...`.
2. `API Gateway` validates JWT, appends `X-User-Id`, and forwards to `resume-management-service`.
3. `StorageService` streams bytes to Amazon S3 (fallback to local disk `/uploads` if S3 fails).
4. Resume record inserted into `candidate_resumes` with `candidate_name = 'Unknown'` and `status = 'UPLOADED'`.
5. In the **same database transaction**, an outbox record is inserted into `outbox_events` with payload containing `{resumeId, recruiterId, jobId, fileUrl}`.
6. `OutboxPoller` wakes up on 5s schedule, executes `SELECT ... FOR UPDATE SKIP LOCKED`, grabs pending events, and calls `kafkaTemplate.send('resume-uploaded')`.
7. `ai-screening-service` receives `resume-uploaded`:
   - Downloads document stream from URL.
   - Apache Tika extracts raw text string.
   - `TextChunker` creates 800-char chunks with 120-char overlap.
   - Chunks stored in `resume_chunks`.
   - Ollama `nomic-embed-text` generates 768-dimensional float arrays stored in `vector_store` (pgvector).
   - LLaMA 3 parses resume header to extract: `candidateName`, `candidateEmail`, `skills`, `totalExperience`.
8. `ai-screening-service` publishes `resume-parsed` event with extracted payload to Kafka.

---

### Flow 3: Candidate Scoring & Leaderboard Generation
1. `candidate-ranking-service` consumes `resume-parsed` via `@IdempotentConsumer`:
   - Retrieves `resumeId` and `jobId`.
2. It executes synchronous OpenFeign calls:
   - `JobServiceClient` -> fetches job description text & required skill list from `job-description-service`.
   - `ResumeServiceClient` -> fetches raw text chunks from `ai-screening-service`.
   - `CandidateInfoClient` -> fetches candidate metadata from `resume-management-service`.
3. **Skill Math Evaluation (50%):**
   - Java code normalizes required skills against candidate skills and resume chunks via `SkillNormalizerService`.
   - Computes deterministic percentage: $(	ext{Matched} / 	ext{Required}) 	imes 100$.
4. **AI Semantic Evaluation (50%):**
   - Calls `ai-screening-service` endpoint `POST /internal/screening/ollama` sending 2,500-char excerpt + JD text.
   - AI Screening Service computes cosine similarity of vector embeddings (0.0 to 1.0) and asks LLaMA 3 for section-by-section extraction confidence (0.0 to 1.0).
5. **Composite Score Computation:**
   $$	ext{Final Score} = (0.50 	imes 	ext{Skill}) + (0.30 	imes 	ext{Cosine} 	imes 100) + (0.20 	imes 	ext{Confidence} 	imes 100)$$
6. Report saved to `screening_reports` in `ranking_db`.
7. Redis Sorted Set updated: `ZADD jd:ranking:{jobId} {finalScore} {resumeId}`.
8. Event `resume-status-updated` emitted to Kafka:
   - `resume-management-service` updates status to `SCREENED`.
   - `notification-service` emails recruiter with link to candidate report.

---

# SECTION D: 90 INTERVIEW QUESTIONS & SPOKEN REVIEWS

## PART 1: PROJECT OVERVIEW

### Q1: Tell me about your project / Apna project explain karo.

Sir/Ma'am, TalentIQ is an enterprise-grade AI Resume Screening and Candidate Ranking platform built on a distributed microservices architecture. In traditional recruiting systems, recruiters are overwhelmed by hundreds of resumes for a single job opening. Manual screening is slow and keyword matching is brittle—a candidate writing 'K8s' might get rejected for a job requiring 'Kubernetes'.

To solve this, I designed TalentIQ with 11 microservices. When a recruiter uploads resumes in PDF or DOCX, the system parses the documents using Apache Tika, chunks the text, creates 768-dimensional vector embeddings using Ollama, and indexes them into pgvector. We then evaluate candidates using a Confidence-Weighted Hybrid Scoring algorithm combining 50% deterministic skill math, 30% semantic cosine similarity, and 20% LLM extraction confidence. The top candidates are instantly ranked on a real-time Redis leaderboard, and recruiters can even chat directly with candidate resumes using an integrated RAG pipeline.

🎯 **One-liner to remember:** "TalentIQ replaces brittle keyword matching with a hybrid scoring engine combining deterministic skill math, dense vector embeddings, and LLM evaluation across 11 resilient microservices."

---

### Q2: Why did you choose microservices architecture instead of a monolith?

I chose microservices because of the fundamentally asymmetric workloads across our platform. In our system, resume ingestion, parsing with Apache Tika, and vector embedding generation with Ollama are extremely CPU and memory intensive. On the other hand, recruiter authentication, job postings, and notifications are lightweight I/O bound tasks.

In a monolithic application, running 50 concurrent PDF vectorizations would starve database connection pools and thread pools, slowing down authentication and job browsing for everyone. By decoupling these into independent microservices with polyglot persistence—like pgvector for embeddings, Redis for leaderboards, and PostgreSQL for relational data—we can scale the AI screening service independently across Kubernetes pods without over-provisioning our auth or job services.

🎯 **One-liner to remember:** "Microservices allow independent scaling of compute-heavy AI vector pipelines without starving I/O-heavy authentication and CRUD workflows."

---

### Q3: How many microservices do you have and what does each do?

We have 11 microservices in total. 
1. **API Gateway:** Central security perimeter, routes traffic, validates JWTs.
2. **Authentication Service:** Signup, login, password recovery, and OTP generation.
3. **User Management Service:** Recruiter and candidate profile data.
4. **Resume Management Service:** File storage (S3/local), metadata tracking, Outbox pattern.
5. **AI Screening Service:** Apache Tika document parsing, text chunking, pgvector embedding storage, and LLaMA 3 evaluation.
6. **Candidate Ranking Service:** Hybrid scoring engine (50/30/20 formula) and Redis leaderboard.
7. **Job Description Service:** Manages job posts and required skill definitions.
8. **Notification Service:** Asynchronous transactional email dispatch.
9. **Recruiter Chat Service:** 7-stage RAG conversational search over resumes.
10. **Interview Scheduling Service:** Candidate interview slot coordination.
11. **Service Registry (Eureka):** Client-side service discovery.

🎯 **One-liner to remember:** "11 specialized services, each owning its domain and database, communicating asynchronously via Kafka and synchronously via OpenFeign."

---

### Q4: What is the overall tech stack?

On the backend, we use Java 21 with Spring Boot 3.x, Spring Cloud Gateway, Netflix Eureka, and OpenFeign. For messaging, we use Apache Kafka with retryable topics and dead letter queues. For persistence, we employ PostgreSQL for relational metadata, pgvector for vector embeddings, and Redis for high-speed Sorted Set leaderboards. For AI, we run Ollama locally utilizing the nomic-embed-text model for 768-dimensional dense vectors and LLaMA 3.3 70B via Groq for semantic parsing and confidence scoring. For infrastructure, we have Docker Compose for local orchestration, Kubernetes manifests for cluster deployments, Terraform for AWS provisioning, and Prometheus/Grafana for observability.

🎯 **One-liner to remember:** "Java 21, Spring Boot 3, Kafka, PostgreSQL, pgvector, Redis, Ollama, Kubernetes, and Terraform."

---

### Q5: What was the most challenging part of building this?

The most challenging part was ensuring data consistency and reliability across asynchronous boundaries without a shared database. Specifically, preventing event loss when Kafka was temporarily unavailable (which I solved using the Transactional Outbox Pattern) and preventing duplicate processing during Kafka consumer rebalances (which I solved by engineering an AOP-based idempotency layer with `processed_events`).

🎯 **One-liner to remember:** "Mastering distributed consistency—specifically dual-write prevention via Outbox and consumer idempotency via AOP."

---

## PART 2: AUTHENTICATION & SECURITY

### Q6: How does user registration/signup work?

When a user signs up, the request hits `/api/v1/auth/signup` via the API Gateway. The Authentication Service hashes their password using BCrypt with salt rounds, generates a secure 6-digit OTP stored in the `otp_tokens` table with a 10-minute TTL, and fires an `OtpGeneratedEvent` to the `auth-events` Kafka topic. The Notification Service consumes this event and emails the OTP. The user's account remains in an inactive state until OTP verification.

🎯 **One-liner to remember:** "Passwords are salt-hashed with BCrypt, and activation is gated behind a 6-digit cryptographic OTP dispatched via Kafka."

---

### Q7: How does OTP verification work?

The user calls `/api/v1/auth/verify-otp`. The service looks up the unexpired OTP token for that user. If valid, the token is invalidated, the user status is set to active, and a `UserRegisteredEvent` is emitted to Kafka so the User Management Service can initialize their profile. The service immediately issues a signed JWT access token and a refresh token.

🎯 **One-liner to remember:** "Atomic validation of OTP with immediate token invalidation and asynchronous profile provisioning via Kafka."

---

### Q8: How does JWT authentication work in your system?

We implement stateless JWT authentication using HMAC-SHA256. When a user logs in, the Auth Service signs a token containing the user's UUID, email, and roles with a 15-minute expiration. The API Gateway intercepts all incoming requests, verifies the JWT cryptographic signature using the shared secret, checks expiration, extracts user claims, and propagates `X-User-Id` and `X-User-Role` headers to downstream services. Downstream services do not need to re-verify the signature; they read the verified gateway headers.

🎯 **One-liner to remember:** "Stateless JWT validation at the gateway perimeter with downstream identity propagation via verified HTTP headers."

---

### Q9: What happens when a user forgets their password?

The user requests a password reset via `/auth/forgot-password`. We generate a cryptographically secure random UUID reset token with a 15-minute expiration and emit a `PasswordResetRequestedEvent` to Kafka. Notification Service sends an email containing a secure link. When submitted, the token is verified, the new password hashed, and all existing active sessions/refresh tokens are invalidated.

🎯 **One-liner to remember:** "Secure UUID token generation with a short TTL, dispatched asynchronously via Kafka, terminating existing active sessions upon reset."

---

### Q10: How does the API Gateway validate JWT?

The Gateway uses a custom global filter extending `AbstractGatewayFilterFactory`. It intercepts the `Authorization` header, strips the `Bearer ` prefix, parses the token claims, verifies the signature against our signing key, and checks if the token has expired. If invalid or missing, it rejects the request with HTTP 401 Unauthorized before any downstream microservice is ever touched.

🎯 **One-liner to remember:** "A perimeter gateway filter acts as an impenetrable firewall, validating cryptographic signatures before routing."

---

## PART 3: RESUME UPLOAD FLOW — FULL END TO END

### Q11: Walk me through what happens when a recruiter uploads a resume — complete flow.

When a recruiter uploads a PDF resume, here is the full journey:
1. The request enters `POST /api/v1/resumes/upload?jobId=...` through API Gateway, which validates the recruiter's JWT.
2. In `resume-management-service`, `StorageService` streams the PDF file to Amazon S3 (or local disk fallback).
3. A database transaction begins: a record is inserted into `candidate_resumes` with `candidate_name = 'Unknown'` and `status = 'UPLOADED'`.
4. Inside that same transaction, an event row is written to `outbox_events`.
5. The transaction commits. Now, data is safely on disk.
6. `OutboxPoller` selects the event using `FOR UPDATE SKIP LOCKED` and publishes `resume-uploaded` to Kafka.
7. `ai-screening-service` consumes the event, parses the document via Apache Tika, splits text into 800-char chunks, embeds them via Ollama (`nomic-embed-text`) into pgvector, and extracts candidate details (name, email, skills) via LLaMA 3.
8. `ai-screening-service` publishes `resume-parsed` to Kafka.
9. `candidate-ranking-service` consumes `resume-parsed`, triggers hybrid scoring (50% skill math, 30% cosine similarity, 20% confidence), updates the Redis leaderboard, and publishes `resume-status-updated`.
10. `resume-management-service` marks status `SCREENED`, and `notification-service` emails the recruiter.

🎯 **One-liner to remember:** "Upload -> S3 -> DB & Outbox atomic write -> Kafka -> Tika parsing -> Vector embedding -> Scoring -> Redis Leaderboard -> Notification."

---

### Q12: What is the Outbox Pattern and why did you use it?

The Outbox Pattern ensures reliable message publishing in distributed architectures. When saving data to a database and publishing an event to Kafka, you face the dual-write problem: one could succeed while the other fails. By inserting the event into an `outbox_events` table inside the exact same local database transaction as the business entity, we guarantee atomicity. A separate background worker reads the outbox table and publishes events to Kafka with guaranteed retries.

🎯 **One-liner to remember:** "The Outbox pattern guarantees at-least-once message delivery by turning external messaging into local ACID database commits."

---

### Q13: Explain the Saga pattern in your resume upload flow.

We use a Choreography-based Saga pattern across three stages: UPLOADED -> PARSED -> SCREENED. Each service performs its local transaction and emits an event that triggers the next step. If an unrecoverable parsing error occurs in AI Screening, a compensating transaction updates the resume status to `FAILED` and notifies the recruiter, preventing ghost entries in the ranking leaderboard.

🎯 **One-liner to remember:** "A choreography Saga coordinates state transitions across services asynchronously via Kafka domain events."

---

### Q14: How does the OutboxPoller work? What is FOR UPDATE SKIP LOCKED?

`OutboxPoller` is a Spring `@Scheduled` service executing every 5 seconds. It runs a query: `SELECT * FROM outbox_events WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT 50 FOR UPDATE SKIP LOCKED`. 

`FOR UPDATE SKIP LOCKED` is a PostgreSQL concurrency feature. It locks the matching rows for the current transaction, but if another pod or thread is already processing those rows, it skips them immediately instead of blocking. This allows horizontal scaling of our poller across multiple pods without duplicate message publishing.

🎯 **One-liner to remember:** "`FOR UPDATE SKIP LOCKED` enables conflict-free concurrent outbox processing across multiple microservice replicas."

---

### Q15: What is the event-id header and why is it important?

The `event-id` header is a unique UUID generated by the publisher and attached as a Kafka record header. Downstream consumers intercept this header to enforce idempotency. By checking this UUID against a `processed_events` table, consumers guarantee that duplicate Kafka deliveries (due to network retries or rebalances) are ignored.

🎯 **One-liner to remember:** "The event-id header provides an immutable trace key for end-to-end consumer deduplication and auditing."

---

### Q16: Why does candidate name start as 'Unknown'?

Because at the moment of upload, the recruiter is uploading an unstructured raw binary PDF file. The recruiter doesn't type the candidate's name or email into form fields. Our system avoids forcing manual data entry. The name is set to 'Unknown' until Apache Tika extracts the text and our LLaMA 3 model parses the header of the resume to extract the candidate's true identity, which then updates the record via the `resume-parsed` event.

🎯 **One-liner to remember:** "Candidate identity is discovered organically from unstructured PDF text by LLM extraction, eliminating manual data entry."

---

### Q17: What happens if Kafka is down when resume is uploaded?

If Kafka is completely down, the user's resume upload **still succeeds completely**. The file is stored in S3, the resume record is saved in PostgreSQL, and the outbox event is saved with status `PENDING`. When Kafka recovers, `OutboxPoller` picks up the pending events and resumes publishing without a single byte of data loss.

🎯 **One-liner to remember:** "The system is resilient to broker outages; client requests succeed immediately while Kafka events queue safely in PostgreSQL."

---

### Q18: How does S3 storage work with fallback?

Our `StorageService` attempts to upload the resume binary stream to an Amazon S3 bucket. However, if the AWS credentials expire, the bucket is unreachable, or network latency spikes, an automatic catch block routes the file to a local persistent volume (`/var/data/uploads`). The database stores the resulting absolute URI (`s3://...` or `file://...`), ensuring zero downtime for upload operations.

🎯 **One-liner to remember:** "A multi-tier storage strategy falls back to local persistent disk volumes if cloud object storage encounters failure."

---

## PART 4: AI SCREENING SERVICE

### Q19: How does AI Screening Service parse a resume?

AI Screening Service consumes `resume-uploaded` from Kafka. It reads the file URL, streams the file bytes, and feeds it into Apache Tika's `AutoDetectParser`. Apache Tika extracts clean text regardless of whether the file is a PDF, DOCX, or RTF, stripping formatting artifacts and normalizing unicode whitespace.

🎯 **One-liner to remember:** "Apache Tika handles multi-format binary document parsing to extract clean, normalized plain text."

---

### Q20: What is text chunking and why do you do it?

Raw resumes are often 3,000 to 10,000 characters long. Passing that entire block into embedding models dilutes semantic focus and hits context window constraints. Our `TextChunker` divides the text into 800-character windows with a 120-character overlap. The overlap ensures that sentences or skills that fall across chunk boundaries are not split and lost during semantic search.

🎯 **One-liner to remember:** "800-char chunks with 120-char overlap preserve semantic continuity without hitting embedding context limits."

---

### Q21: What is pgvector and how do you use it?

pgvector is an open-source extension that adds vector database capabilities to PostgreSQL. We store 768-dimensional float arrays generated by `nomic-embed-text` directly in a `vector` column in our `vector_store` table. It allows us to perform cosine distance searches (`<=>` operator) directly in SQL alongside our standard relational data.

🎯 **One-liner to remember:** "pgvector turns PostgreSQL into a native vector database, allowing unified relational and semantic querying."

---

### Q22: What are vector embeddings? How does nomic-embed-text work?

Vector embeddings are numerical representations of text where semantically similar concepts are placed closer together in multi-dimensional space. We use `nomic-embed-text` via Ollama, which maps chunks into 768-dimensional dense vectors. For instance, 'Kubernetes cluster management' and 'orchestrating container pods' have high cosine similarity even if they share zero identical words.

🎯 **One-liner to remember:** "Embeddings capture conceptual meaning in 768 dimensions, enabling semantic similarity beyond raw keyword matching."

---

### Q23: What does the resume-parsed Kafka event contain and who consumes it?

The `resume-parsed` event contains: `resumeId`, `candidateName`, `candidateEmail`, `recruiterId`, `totalExperience`, `skills`, `noticePeriod`, and `jobId`. It is consumed in parallel by: 
1. `resume-management-service` to update candidate metadata from 'Unknown' to the actual name and set status to PARSED.
2. `candidate-ranking-service` to trigger the hybrid scoring engine.
3. `notification-service` for event logging.

🎯 **One-liner to remember:** "An 8-field payload consumed in parallel by Resume Management, Candidate Ranking, and Notification services."

---

### Q24: How does the LLM extract candidate name, skills, experience from a PDF?

We pass the first 1,500 characters of the parsed text to LLaMA 3 with a strict JSON system prompt instructing it to identify candidate contact details and technical competencies. If the LLM returns invalid JSON or times out, we have regex fallback extractors that scan for email patterns, phone numbers, and common header lines.

🎯 **One-liner to remember:** "LLaMA 3 extracts structured JSON entities with resilient regex fallbacks for critical contact details."

---

### Q25: What is the difference between resume_chunks table and vector_store?

`resume_chunks` stores the raw text strings along with their chunk index and resumeId, which is used for keyword searching, display, and OpenFeign retrieval. `vector_store` stores the 768-dimensional vector embeddings of those chunks, used exclusively for cosine similarity searches via pgvector.

🎯 **One-liner to remember:** "resume_chunks holds human-readable text; vector_store holds 768-dimensional mathematical coordinates for AI retrieval."

---

### Q26: What happens in AI Screening Service step by step after receiving resume-uploaded event?

1. Consumer validates event-id for idempotency.
2. Streams file from S3/disk.
3. Apache Tika extracts text.
4. `TextChunker` chunks into 800-char segments.
5. Saves raw chunks to `resume_chunks`.
6. Calls Ollama embeddings for each chunk and saves to `vector_store`.
7. Calls LLaMA 3 to extract candidate name, email, skills.
8. Emits `resume-parsed` event to Kafka.

🎯 **One-liner to remember:** "A systematic 8-step pipeline transforming binary files into structured entities and vector embeddings."

---

## PART 5: CANDIDATE RANKING SERVICE — DEEP DIVE

### Q27: Explain the complete hybrid scoring system.

Our scoring engine uses a confidence-weighted formula:
$$\text{Final Score} = (0.50 \times \text{Skill Math}) + (0.30 \times \text{Cosine Sim} \times 100) + (0.20 \times \text{Confidence} \times 100)$$
- **50% Skill Math:** Deterministic, verifiable ratio of required job skills found in the candidate resume.
- **30% Semantic Cosine Similarity:** Vector distance between the overall job description and the resume text, capturing contextual alignment.
- **20% AI Confidence Score:** LLaMA 3 evaluation of extraction certainty and depth across experience, projects, and education.

🎯 **One-liner to remember:** "A balanced formula uniting deterministic verification (50%), semantic alignment (30%), and LLM confidence (20%)."

---

### Q28: What is Skill Math and how does it work?

Skill Math is 100% deterministic Java code. It takes the required skills list from the Job Description (e.g., Java, Docker, AWS) and checks how many are present in the candidate's normalized skills and resume chunks. If 4 out of 5 required skills match, the skill score is $(4/5) \times 100 = 80.0\%$. It eliminates AI hallucination for core hard skills.

🎯 **One-liner to remember:** "Pure mathematical verification ensuring candidates genuinely match baseline hard requirements without LLM hallucination."

---

### Q29: What is SkillNormalizerService? Give examples.

`SkillNormalizerService` handles synonyms, acronyms, and variations in technical jargon. For example, it equates 'K8s' to 'Kubernetes', 'ReactJS' to 'React', 'Node' to 'Node.js', and 'Postgres' to 'PostgreSQL'. It also strips punctuation and whitespace, so 'C++' or 'c / c++' correctly maps to 'C++'.

🎯 **One-liner to remember:** "Domain-specific synonym normalization bridging the gap between recruiter requirements and candidate phrasing."

---

### Q30: What is Cosine Similarity and how do you calculate it?

Cosine similarity measures the cosine of the angle between two multi-dimensional vectors: $\cos(\theta) = (A \cdot B) / (\|A\| \|B\|)$. It outputs a value between 0.0 and 1.0. We convert both the job description and the resume excerpt into 768-dimensional dense vectors using Ollama `nomic-embed-text` and calculate their dot product divided by the product of their magnitudes.

🎯 **One-liner to remember:** "Mathematical measurement of conceptual alignment in multi-dimensional vector space."

---

### Q31: What is the Confidence Score and how is it calculated?

Confidence score reflects how thoroughly the candidate's experience backs up their claimed skills. LLaMA 3 analyzes 7 distinct sections: Profile, Education, Work Experience, Projects, Achievements, Extracurriculars, and Soft Skills. If a candidate claims 'AWS' but has zero projects or work experience mentioning AWS, the confidence score drops.

🎯 **One-liner to remember:** "An LLM-driven verification score that penalizes keyword stuffing by checking evidence in project descriptions."

---

### Q32: Why does Ranking Service call OpenFeign to get candidate info instead of using Kafka event data?

Because `RankingService.calculateAndStoreScore(jobId, resumeId)` is designed as a **stateless, reusable domain service**. It can be triggered in two ways: automatically via the `resume-parsed` Kafka event, or manually by a recruiter clicking 'Re-rank Candidates' on the dashboard. In the manual case, there is no Kafka event payload available! By fetching data fresh via OpenFeign, the exact same scoring logic serves both event-driven and REST-driven invocations seamlessly.

🎯 **One-liner to remember:** "The Kafka event is the doorbell, not the delivery; fetching via OpenFeign allows identical execution for manual re-ranking."

---

### Q33: What is the 2500 character truncation and why?

When sending resume text to Ollama for the semantic screening call (`/internal/screening/ollama`), we take the first 2,500 characters of the concatenated text chunks. This prevents LLM context overflow, keeps inference latency under 2 seconds, and focuses on the most critical candidate data—which is traditionally located in the header, summary, and primary work history.

🎯 **One-liner to remember:** "Strategic truncation optimizing LLM inference speed while retaining the most information-dense resume sections."

---

### Q34: How does the Redis leaderboard work?

We use Redis Sorted Sets (ZSET) with the key format `jd:ranking:{jobId}`. The member is the `resumeId` string, and the score is the `matchScore` float. When a resume is scored, we call `ZADD`. When recruiters view the leaderboard, we execute `ZREVRANGEBYSCORE` or `ZREVRANGE 0 9` to fetch the top ranked candidates in $O(\log N + M)$ time without hitting PostgreSQL.

🎯 **One-liner to remember:** "Redis Sorted Sets power millisecond-latency candidate leaderboards via in-memory O(log N) operations."

---

### Q35: What is the fallback if AI Screening Service is down?

If the Feign call to AI Screening times out or trips the Resilience4j Circuit Breaker, `RankingService` activates its fallback branch. It sets `matchScore = calculatedSkillScore` (relying 100% on deterministic skill math), sets `semanticScore = 0.0`, and marks `aiScreened = false`. The UI renders a '⚠️ Rule-Based Fallback' badge, ensuring recruiters can still review candidates even during AI outages.

🎯 **One-liner to remember:** "Graceful degradation: if AI services fail, the system falls back to 100% deterministic skill math without crashing."

---

### Q36: Walk me through the full RankingService.calculateAndStoreScore() method.

1. Fetches JD text and required skills from `JobServiceClient`.
2. Fetches resume chunks from `ResumeServiceClient`.
3. Fetches candidate name, email, skills from `CandidateInfoClient`.
4. Computes Skill Math score using `SkillNormalizerService`.
5. Calls AI screening via `AIScreeningServiceClient` for cosine similarity and LLM confidence.
6. Calculates composite weighted score.
7. Persists `ScreeningReport` to PostgreSQL.
8. Updates Redis Sorted Set `jd:ranking:{jobId}`.
9. Emits `resume-status-updated` event to Kafka.

🎯 **One-liner to remember:** "An orchestration pipeline executing data aggregation, skill math, AI inference, relational persistence, and caching."

---

## PART 6: KAFKA & MESSAGING

### Q37: Why did you choose Kafka over REST for inter-service communication?

I chose Kafka for decoupled, asynchronous operations where the producer doesn't need to wait for downstream work. For example, uploading a resume shouldn't block the recruiter while Apache Tika extracts text and Ollama embeds vectors. Kafka provides buffer queues, message persistence, replayability, and horizontal consumer scaling.

🎯 **One-liner to remember:** "Kafka decouples heavy, long-running AI pipelines from client HTTP request-response cycles."

---

### Q38: List all Kafka topics and explain who produces/consumes each.

1. `resume-uploaded`: Produced by Resume Management (Outbox); consumed by AI Screening & Notification.
2. `resume-parsed`: Produced by AI Screening; consumed by Resume Management, Candidate Ranking & Notification.
3. `resume-status-updated`: Produced by Candidate Ranking; consumed by Resume Management & Notification.
4. `resume-deleted`: Produced by Resume Management; consumed by AI Screening, Candidate Ranking & Recruiter Chat.
5. `auth-events`: Produced by Auth Service; consumed by User Management & Notification.

🎯 **One-liner to remember:** "Five core topics choreographing the entire candidate lifecycle from initial upload to final ranking."

---

### Q39: What is idempotent consumption and how did you implement it?

Idempotency means processing the same message multiple times produces the exact same result as processing it once. We implemented it via an AOP aspect (`IdempotencyAspect`) intercepting methods annotated with `@IdempotentConsumer`. It checks an incoming `event-id` header against a `processed_events` table before execution. If found, it skips processing.

🎯 **One-liner to remember:** "AOP-driven idempotency checks against a database table prevent duplicate execution from Kafka retries."

---

### Q40: What is @RetryableTopic and how does it work?

`@RetryableTopic` is Spring Kafka's non-blocking retry mechanism. In `ResumeParsedConsumer`, we configure: `attempts = '3'`, `backoff = @Backoff(delay = 3000, multiplier = 2.0)`, and `dltTopicSuffix = '-dlt'`. If processing fails, the message is routed to retry topics with increasing backoff delays without blocking other partition messages.

🎯 **One-liner to remember:** "Non-blocking retry topics isolate failing messages while allowing healthy partition traffic to flow uninterrupted."

---

### Q41: What is a Dead Letter Topic (DLT)?

A DLT (`resume-parsed-dlt`) is the final destination for messages that fail all configured retry attempts. Instead of blocking the partition or discarding the message, it is stored in the DLT. Administrators can inspect the poison pill message, fix root causes, and reprocess it.

🎯 **One-liner to remember:** "DLTs capture poison pill messages for auditing and manual replay without crashing active consumers."

---

### Q42: What is the event-id and how does the idempotency check use it?

The `event-id` is a UUID generated by the publisher and passed in the Kafka Record Headers. The consumer checks: `SELECT COUNT(*) FROM processed_events WHERE event_id = ?`. If count > 0, the event is immediately discarded.

🎯 **One-liner to remember:** "A unique message fingerprint enabling fast index-backed duplicate detection."

---

### Q43: What happens if a consumer crashes mid-processing?

Because consumer commits happen after message processing (`AckMode.RECORD` or `@IdempotentConsumer` transaction commit), uncommitted offsets remain on the Kafka broker. When a replacement consumer pod boots, Kafka rebalances the partition and redelivers the message. Our idempotency layer ensures safe replay.

🎯 **One-liner to remember:** "Uncommitted offsets trigger partition rebalancing, while our idempotency layer guarantees safe replay."

---

### Q44: How do Kafka consumer groups work in your system?

Each microservice has its own unique `groupId` (e.g., `resume-management-group`, `candidate-ranking-group`, `notification-group`). When `resume-parsed` is published, Kafka broadcasts a copy to **each group**. Inside a group, if there are multiple pods, Kafka distributes partitions so only one pod per group processes a given message.

🎯 **One-liner to remember:** "Consumer groups enable pub-sub fanout across different services while load balancing across replicas of the same service."

---

## PART 7: OPENFEIGN & SYNCHRONOUS COMMUNICATION

### Q45: When do you use Kafka vs OpenFeign?

We use OpenFeign when a service requires an **immediate, synchronous response** to proceed with its business logic—such as Candidate Ranking needing the Job Description text to evaluate skills. We use Kafka when notifying other services of state changes where no immediate response is needed.

🎯 **One-liner to remember:** "OpenFeign for synchronous request-response data aggregation; Kafka for asynchronous decoupled state propagation."

---

### Q46: What is OpenFeign and how does it work?

Spring Cloud OpenFeign is a declarative HTTP client. You define an interface with Spring MVC annotations (`@GetMapping`, `@PathVariable`), and OpenFeign dynamically creates the proxy implementation, handles URL resolution via Eureka or K8s DNS, and serializes/deserializes JSON.

🎯 **One-liner to remember:** "Declarative interfaces that Spring turns into fully functional REST clients at runtime."

---

### Q47: What is Circuit Breaker and why did you implement it?

We use Resilience4j Circuit Breakers to prevent cascading failures. If AI Screening becomes slow or unresponsive, the circuit transitions from CLOSED to OPEN. Subsequent calls immediately execute local fallback logic without waiting for network timeouts, protecting thread pools.

🎯 **One-liner to remember:** "Circuit breakers fail fast during downstream outages, preserving thread pools and enabling graceful fallbacks."

---

### Q48: What happens when an OpenFeign call fails?

When a call fails, Resilience4j invokes the configured `FallbackFactory`. In `CandidateRankingService`, if AI Screening fails, the fallback returns null/zero for AI metrics, allowing the ranking service to score candidates purely on deterministic Skill Math.

🎯 **One-liner to remember:** "Fallback factories intercept HTTP errors and return degraded, safe response payloads."

---

### Q49: Which services communicate via OpenFeign and for what?

`CandidateRankingService` communicates via OpenFeign with:
1. `JobServiceClient` -> fetches job description and skills from Job Description Service.
2. `ResumeServiceClient` -> fetches raw resume text chunks from AI Screening Service.
3. `CandidateInfoClient` -> fetches candidate name/email/skills from Resume Management Service.
4. `AIScreeningServiceClient` -> calls Ollama screening endpoint for cosine and confidence scoring.

🎯 **One-liner to remember:** "Candidate Ranking acts as an aggregator, pulling data from Job, AI Screening, and Resume services."

---

## PART 8: RECRUITER CHAT & RAG PIPELINE

### Q50: What is the RAG pipeline in your Recruiter Chat Service?

RAG stands for Retrieval-Augmented Generation. Instead of having an LLM answer from memory, we retrieve relevant candidate resume chunks from pgvector and feed them into the prompt. Our 7-stage pipeline: Query Rewrite -> Multi-Query Expansion -> Hybrid Retrieval -> Reciprocal Rank Fusion (RRF) -> Cross-Encoder Rerank -> Context Injection -> LLaMA 3 Answer Generation.

🎯 **One-liner to remember:** "A 7-stage retrieval pipeline grounding LLM answers in verified candidate resume chunks."

---

### Q51: What is Query Rewriting?

Recruiters often ask informal questions like 'Does he know cloud?'. Query Rewriting uses an LLM to reformulate the prompt into technical search queries: 'Candidate cloud computing experience with AWS, Azure, GCP, Kubernetes, and Docker'. This significantly boosts vector retrieval precision.

🎯 **One-liner to remember:** "Reformulating vague recruiter questions into keyword-dense technical queries for search."

---

### Q52: What is Multi-Query Expansion?

The service generates 3 alternative phrasings of the recruiter's question. We execute parallel vector searches for all 3 variants across pgvector, ensuring we don't miss relevant resume chunks due to subtle phrasing mismatches.

🎯 **One-liner to remember:** "Generating diverse query variations to maximize semantic retrieval coverage across vector indexes."

---

### Q53: What is Hybrid Retrieval and RRF fusion?

Hybrid Retrieval combines dense vector search (pgvector cosine similarity) with sparse keyword search (PostgreSQL full-text search `tsvector`). Reciprocal Rank Fusion (RRF) combines the two ranked lists using the formula: $RRF(d) = \sum 1 / (60 + r(d))$. This brings the most relevant chunks to the top.

🎯 **One-liner to remember:** "Combining dense semantic embeddings with sparse keyword search using Reciprocal Rank Fusion."

---

### Q54: How does the LLM generate the final answer?

The top 3 reranked resume chunks are formatted into a system prompt along with the recruiter's original question: 'You are an AI recruiting assistant. Answer using ONLY the provided resume context. If not mentioned, state clearly that it is missing.' LLaMA 3 generates an evidence-grounded answer.

🎯 **One-liner to remember:** "Strict context-bounded generation preventing hallucination by enforcing answers strictly from retrieved resume chunks."

---

### Q55: What is the difference between dense and sparse retrieval?

Dense retrieval uses mathematical vector embeddings to find conceptual matches even with different words. Sparse retrieval uses exact token/keyword frequencies (like BM25 or inverted indexes). Combining both gives the semantic power of AI and the precision of keyword matching.

🎯 **One-liner to remember:** "Dense matches conceptual semantics; sparse matches exact keyword occurrences."

---

## PART 9: DATABASE DESIGN & POLYGLOT PERSISTENCE

### Q56: Why does each service have its own database?

Database-per-service enforces loose coupling and bounded contexts. If services shared a database, a schema change in Resume Management could break Candidate Ranking. It also prevents cross-service transactional deadlocks and allows polyglot persistence.

🎯 **One-liner to remember:** "Database-per-service guarantees schema independence, team autonomy, and architectural modularity."

---

### Q57: What databases do you use and why?

1. PostgreSQL: ACID compliance for user accounts, resumes, jobs, and reports.
2. pgvector: High-performance vector similarity search directly within PostgreSQL.
3. Redis: In-memory Sorted Sets for real-time leaderboards with sub-millisecond latency.

🎯 **One-liner to remember:** "PostgreSQL for relational integrity, pgvector for semantic search, and Redis for real-time leaderboards."

---

### Q58: What is stored in ranking_db vs resume_db vs ai_screening_db?

- `resume_db`: Candidate resume files, S3 URLs, recruiter ownership, and outbox events.
- `ai_screening_db`: Raw text chunks and 768-dimensional vector embeddings.
- `ranking_db`: Final screening reports, hybrid score breakdowns, and processed event logs.

🎯 **One-liner to remember:** "Strict separation between document metadata, raw vector embeddings, and scoring reports."

---

### Q59: How do you handle distributed transactions without a shared database?

We completely avoid distributed 2-Phase Commit (2PC) locks, which destroy scalability. Instead, we use the Saga pattern with eventual consistency coordinated by Kafka events and local ACID transactions protected by the Outbox pattern.

🎯 **One-liner to remember:** "Eventual consistency via Choreography Sagas and Outbox patterns replaces blocking distributed 2PC transactions."

---

### Q60: What is pgvector and why PostgreSQL for vector storage?

pgvector is an extension for PostgreSQL. I chose it over standalone vector DBs (like Pinecone or Milvus) because it eliminated the operational overhead of managing another distributed cluster. It allows atomic joins between relational metadata and vector embeddings in a single database.

🎯 **One-liner to remember:** "pgvector unifies relational metadata and vector embeddings inside familiar, proven PostgreSQL infrastructure."

---

## PART 10: DESIGN PATTERNS

### Q61: What design patterns did you use in this project?

1. Transactional Outbox Pattern (reliable messaging).
2. Saga Pattern (distributed workflow coordination).
3. Circuit Breaker Pattern (Resilience4j fault tolerance).
4. API Gateway Pattern (central routing & security).
5. AOP Decorator Pattern (idempotent message consumption).
6. Strategy Pattern (storage providers: S3 vs local).
7. Polyglot Persistence (SQL, vectors, in-memory cache).

🎯 **One-liner to remember:** "A comprehensive blend of enterprise cloud design patterns ensuring resilience, scalability, and clean separation."

---

### Q62: Explain the Outbox Pattern in depth.

It solves the dual-write problem by inserting message payloads into an `outbox_events` table within the same transaction as business data. An asynchronous poller reads the outbox table and dispatches events to Kafka with guaranteed retries and row-level locking.

🎯 **One-liner to remember:** "Atomic local database commits decouple entity persistence from message broker delivery."

---

### Q63: Explain the Saga Pattern — choreography vs orchestration.

We used Choreography Saga. There is no centralized orchestrator. Each service listens to Kafka events, performs its local action, and emits a new event. Resume Management emits `resume-uploaded` -> AI Screening emits `resume-parsed` -> Ranking Service emits `resume-status-updated`.

🎯 **One-liner to remember:** "Decentralized event choreography where each service reacts to domain events independently."

---

### Q64: What is the Circuit Breaker pattern?

A stability pattern modeled after electrical breakers. It monitors downstream RPC calls. If failure rates cross 50% across a sliding window of 10 calls, the breaker OPENS, failing fast and executing fallback logic to protect system resources.

🎯 **One-liner to remember:** "A fault-tolerance pattern that fails fast during downstream degradation to prevent cascading system collapse."

---

### Q65: What is the API Gateway pattern?

A single entry point for all client requests. It encapsulates internal microservice network topology, handles cross-cutting concerns like JWT verification, rate limiting, and CORS, and securely forwards user identity headers downstream.

🎯 **One-liner to remember:** "A unified, secure perimeter managing routing, authentication, and cross-cutting concerns."

---

### Q66: What is Event-Driven Architecture?

An architecture where services communicate through the production and consumption of immutable state-change events. It produces loosely coupled systems where producers do not know or care who consumes their events.

🎯 **One-liner to remember:** "Decoupled asynchronous state changes driven by immutable event streams."

---

### Q67: What is CQRS and did you use it?

CQRS (Command Query Responsibility Segregation) separates read and write models. We use a lightweight CQRS model in Candidate Ranking: writes execute through the heavy hybrid scoring engine, while reads query high-speed Redis Sorted Sets and read-only views.

🎯 **One-liner to remember:** "Separating heavy write scoring pipelines from sub-millisecond Redis leaderboard read operations."

---

### Q68: What is Service Discovery and how does Eureka work?

Service discovery allows microservices to dynamically locate each other without hardcoding IP addresses. Each service registers with Eureka on startup and sends heartbeats every 30 seconds. Clients fetch the registry and perform client-side load balancing via OpenFeign.

🎯 **One-liner to remember:** "Dynamic IP lookup and client-side load balancing eliminating hardcoded host configurations."

---

## PART 11: SECURITY

### Q69: How is the system secured end to end?

1. TLS encryption for all external web traffic.
2. Stateless JWT authentication at API Gateway perimeter.
3. GatewayHeaderAuthFilter ensuring internal microservices only accept requests bearing verified gateway identity headers.
4. BCrypt hashing for user credentials.
5. Role-based access control (RECRUITER vs CANDIDATE).

🎯 **One-liner to remember:** "Perimeter security, tokenized identity propagation, encrypted storage, and granular RBAC."

---

### Q70: How does JWT work in your system?

JWT tokens are issued by Auth Service upon login. They contain claims (sub, email, roles, exp) signed with HMAC-SHA256. Validated at the gateway, with claims injected into downstream HTTP request headers.

🎯 **One-liner to remember:** "Cryptographically signed stateless tokens validating user identity across microservice boundaries."

---

### Q71: How does GatewayHeaderAuthFilter work?

It is a servlet filter running in downstream microservices. It inspects incoming HTTP requests for `X-User-Id` and `X-User-Role` headers injected by the API Gateway. It constructs a Spring Security `AuthenticationToken` and populates the `SecurityContextHolder`.

🎯 **One-liner to remember:** "Downstream security filter establishing Spring Security context from trusted gateway headers."

---

### Q72: What would happen if someone bypassed the gateway and called a service directly?

In production Kubernetes, internal microservice ports are bound to `ClusterIP` services that are unreachable outside the virtual private cloud (VPC). Furthermore, internal services reject requests lacking valid gateway identity headers.

🎯 **One-liner to remember:** "ClusterIP network isolation and internal header validation prevent unauthorized direct service access."

---

## PART 12: DEVOPS & CLOUD INFRASTRUCTURE

### Q73: How do you run this system locally?

We use a unified `docker-compose.yml` file that orchestrates all 11 microservices alongside PostgreSQL containers, pgvector, Apache Kafka, Zookeeper, Redis, and local Ollama runners. One `docker compose up --build` launches the full ecosystem.

🎯 **One-liner to remember:** "Single-command local orchestration via Docker Compose wiring all services, databases, and message brokers."

---

### Q74: What is Docker Compose and how did you use it?

Docker Compose is a multi-container orchestration tool. We defined service dependencies, health checks, shared environment variables, and network bridges so all services discover each other by container name.

🎯 **One-liner to remember:** "Declarative container configuration managing local multi-service lifecycles and networking."

---

### Q75: What is Kubernetes and do you have K8s manifests?

Kubernetes is a container orchestration platform. We created declarative YAML manifests for Deployments, ClusterIP Services, ConfigMaps, Secrets, Ingress controllers, and Horizontal Pod Autoscalers (HPA) targeting AWS EKS.

🎯 **One-liner to remember:** "Enterprise container orchestration providing autoscaling, rolling updates, and self-healing deployments."

---

### Q76: What is Terraform and how did you use it for AWS?

Terraform is an Infrastructure-as-Code (IaC) tool. I wrote HCL scripts to provision an AWS VPC with public and private subnets, an Amazon EKS cluster, ECR container registries, and IAM security roles.

🎯 **One-liner to remember:** "Declarative cloud provisioning codifying EKS clusters, VPC networks, and IAM policies."

---

### Q77: How do you monitor this system?

We use Micrometer in Spring Boot to export metrics to Prometheus, which scrapes endpoints every 15 seconds. Grafana visualizes JVM heap health, HTTP request latencies, and Kafka lag. AlertManager fires alerts if error rates spike.

🎯 **One-liner to remember:** "Prometheus metric scraping visualized through real-time Grafana operational dashboards."

---

### Q78: What metrics do you track with Prometheus/Grafana?

1. `ranking.calculation.duration`: Timer measuring time taken to score a resume.
2. `ranking.redis.updates.total`: Counter tracking successful vs failed Redis leaderboard updates.
3. `jvm.memory.used`: JVM heap consumption.
4. `http.server.requests`: Request throughput and P99 latency percentiles.

🎯 **One-liner to remember:** "Business KPIs and JVM runtime vitals tracked via custom Micrometer meters."

---

## PART 13: ADVANCED SCENARIOS & SYSTEM TRADEOFFS

### Q79: What is a race condition in your system and where can it occur?

A race condition occurs when two concurrent threads or services attempt to mutate or read shared state without coordination. We faced this between Resume Management updating candidate names and Candidate Ranking reading candidate names from the same `resume-parsed` event. We solved it by ordering Feign calls to absorb latency.

🎯 **One-liner to remember:** "Concurrent read-write races mitigated by pipeline sequencing and atomic event payloads."

---

### Q80: If Resume Management and Ranking Service both consume resume-parsed at same time, what happens?

Both receive the message from Kafka simultaneously. Resume Management updates candidate metadata in PostgreSQL. Candidate Ranking begins scoring by fetching JD and resume chunks first; by the time it queries Resume Management for candidate details, the write has committed safely.

🎯 **One-liner to remember:** "Parallel event execution where natural pipeline computation time guarantees eventual consistency."

---

### Q81: How do you ensure exactly-once processing?

Kafka natively provides at-least-once delivery. We achieve **effective exactly-once semantics** through consumer idempotency. Every consumer verifies the unique `event-id` header against a `processed_events` table before executing business actions.

🎯 **One-liner to remember:** "At-least-once transport combined with idempotent consumer deduplication achieves effective exactly-once processing."

---

### Q82: What is FOR UPDATE SKIP LOCKED and why did you use it?

It is a SQL locking clause that locks matched rows and skips any rows currently locked by other transactions. It prevents multiple competing OutboxPoller instances across replica pods from publishing duplicate Kafka events.

🎯 **One-liner to remember:** "Row-level locking enabling conflict-free, concurrent queue polling across distributed microservice pods."

---

### Q83: What happens to a resume if ranking service is down when resume-parsed fires?

Kafka persists the message in the `resume-parsed` topic partitions according to the retention policy. When the Ranking Service recovers, it resumes consumption from its last committed offset and processes the resume without data loss.

🎯 **One-liner to remember:** "Kafka's persistent partition log guarantees zero message loss during consumer downtime."

---

### Q84: Can the same resume be scored twice? How do you prevent it?

If a duplicate event arrives, the `@IdempotentConsumer` aspect detects the existing `event-id` in `processed_events` and skips it. Furthermore, `ScreeningReportRepository.findByResumeIdAndJobDescriptionId` updates the existing report instead of creating duplicates.

🎯 **One-liner to remember:** "Consumer idempotency checks and database unique constraints prevent duplicate candidate scoring."

---

### Q85: What is the ProcessedEventCleanupJob?

A Spring `@Scheduled` background job that runs every midnight and deletes records from `processed_events` that are older than 7 days (`DELETE FROM processed_events WHERE processed_at < NOW() - INTERVAL '7 DAYS'`). This prevents unbounded table growth.

🎯 **One-liner to remember:** "Scheduled maintenance keeping idempotency verification tables compact and fast."

---

### Q86: If you had to scale this system to 1 million resumes per day, what would you change?

1. Replace local Ollama instances with a dedicated, autoscaled Triton Inference Server cluster with GPU pooling.
2. Partition Kafka topics across 32+ partitions with key-based routing on `jobId`.
3. Implement vector quantization (IVF-PQ) in pgvector to compress embedding vectors and fit in RAM.
4. Shard PostgreSQL using Citus or CockroachDB for multi-region scale.

🎯 **One-liner to remember:** "Dedicated GPU inference clusters, high-partition Kafka topologies, and vector quantization."

---

## PART 14: BEHAVIORAL & RETROSPECTIVE

### Q87: What would you do differently if you built this again?

I would introduce OpenTelemetry distributed tracing from Day 1 using Jaeger or Zipkin. When debugging asynchronous flows spanning S3, Kafka, and multiple services, having a single distributed `trace-id` across all logs makes pinpointing bottlenecks instantaneous.

🎯 **One-liner to remember:** "Implement end-to-end distributed tracing with OpenTelemetry and Jaeger from project inception."

---

### Q88: What was the hardest bug you fixed?

Fixing the dual-write issue where resumes were saved to PostgreSQL but Kafka publish calls timed out, leaving resumes stuck in `UPLOADED` state forever. Diagnosing why `@Transactional` didn't roll back Kafka led me to implement the Transactional Outbox Pattern.

🎯 **One-liner to remember:** "Diagnosing transaction isolation limits between SQL and Kafka, resolved via the Outbox Pattern."

---

### Q89: Why microservices and not a monolith for this project?

Because of compute heterogeneity. Document parsing and vectorization require massive CPU/GPU resources, while user authentication and job postings are lightweight I/O tasks. Decoupled microservices allow independent scaling and localized fault domains.

🎯 **One-liner to remember:** "Heterogeneous compute demands require isolated scaling boundaries that monoliths cannot provide."

---

### Q90: What did you learn from building this project?

I learned that real-world microservices are defined by how you handle edge cases and failures: network timeouts, broker outages, duplicate events, and concurrency races. Clean design patterns like Outbox, Circuit Breaker, and Idempotent Consumers make distributed architectures rock solid.

🎯 **One-liner to remember:** "Distributed systems succeed or fail on how gracefully they handle partial failures and concurrency."

---

