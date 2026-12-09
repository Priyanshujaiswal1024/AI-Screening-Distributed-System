package com.talent.platform.resumemanagementservice.repository;

import com.talent.platform.resumemanagementservice.model.CandidateResume;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ResumeRepository extends JpaRepository<CandidateResume, UUID> {

    @Query("SELECT r FROM CandidateResume r WHERE r.archived = false AND " +
            "(:recruiterId IS NULL OR r.recruiterId = :recruiterId) AND " +
            "(:jobId IS NULL OR r.jobId = :jobId) AND " +
            "(:query = '' OR LOWER(r.candidateName) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
            "LOWER(r.candidateEmail) LIKE LOWER(CONCAT('%', :query, '%'))) " +
            "ORDER BY r.createdAt DESC")
    List<CandidateResume> searchByNameOrEmailScoped(
            @Param("query") String query,
            @Param("recruiterId") UUID recruiterId,
            @Param("jobId") UUID jobId);

    @Query("SELECT r FROM CandidateResume r WHERE " +
            "LOWER(r.candidateName) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
            "LOWER(r.candidateEmail) LIKE LOWER(CONCAT('%', :query, '%'))")
    List<CandidateResume> searchByNameOrEmail(@Param("query") String query);
    List<CandidateResume> findByRecruiterId(UUID recruiterId);
    List<CandidateResume> findByRecruiterIdAndArchived(UUID recruiterId, boolean archived);

    @Query("""
            SELECT r FROM CandidateResume r
            WHERE (:status IS NULL OR r.status = :status)
              AND (:nameLike = '' OR LOWER(r.candidateName) LIKE LOWER(CONCAT('%', :nameLike, '%')))
              AND (:skillLike = '' OR
                   LOWER(r.candidateName)  LIKE LOWER(CONCAT('%', :skillLike, '%')) OR
                   LOWER(r.candidateEmail) LIKE LOWER(CONCAT('%', :skillLike, '%')))
              AND r.archived = :archived
            ORDER BY r.createdAt DESC
            """)
    List<CandidateResume> searchCandidates(
            @Param("status")    String status,
            @Param("nameLike")  String nameLike,
            @Param("skillLike") String skillLike,
            @Param("archived")  boolean archived,
            Pageable pageable
    );

    @Query("""
            SELECT r FROM CandidateResume r
            WHERE r.id IN :ids
              AND (:status IS NULL OR r.status = :status)
            ORDER BY r.createdAt DESC
            """)
    List<CandidateResume> findByIdInAndStatus(
            @Param("ids")    List<UUID> ids,
            @Param("status") String status,
            Pageable pageable
    );

    List<CandidateResume> findByCandidateEmailAndJobIdAndStatus(String candidateEmail, UUID jobId, String status);

    List<CandidateResume> findByJobIdAndArchivedOrderByCreatedAtDesc(UUID jobId, boolean archived);

    @Query("SELECT r.jobId, COUNT(r) FROM CandidateResume r WHERE r.recruiterId = :recruiterId AND r.archived = false AND r.jobId IS NOT NULL GROUP BY r.jobId")
    List<Object[]> countActiveResumesByJobForRecruiter(@Param("recruiterId") UUID recruiterId);
}
