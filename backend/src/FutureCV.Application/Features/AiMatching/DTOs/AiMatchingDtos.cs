using System.Text.Json.Serialization;

namespace FutureCV.Application.Features.AiMatching.DTOs;

// =============================================================================
// AI Matching Engine Request Contracts (v1)
// Aligned with Python FastAPI MatchRequest / StructuredCv / StructuredJob
// =============================================================================

public sealed record AiWorkExperienceDto(
    [property: JsonPropertyName("job_title")] string? JobTitle = null,
    [property: JsonPropertyName("company")] string Company = "",
    [property: JsonPropertyName("duration")] string Duration = "",
    [property: JsonPropertyName("start_date")] string? StartDate = null,
    [property: JsonPropertyName("end_date")] string? EndDate = null,
    [property: JsonPropertyName("years_of_experience")] double YearsOfExperience = 0.0,
    [property: JsonPropertyName("description")] string Description = "");

public sealed record AiEducationDto(
    [property: JsonPropertyName("degree")] string? Degree = null,
    [property: JsonPropertyName("institution")] string Institution = "",
    [property: JsonPropertyName("field_of_study")] string FieldOfStudy = "",
    [property: JsonPropertyName("graduation_year")] string? GraduationYear = null);

public sealed record AiProjectDto
{
    [JsonPropertyName("name")]
    public string Name { get; init; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; init; } = string.Empty;

    [JsonPropertyName("technologies")]
    public List<string> Technologies { get; init; } = [];

    public AiProjectDto() { }

    [JsonConstructor]
    public AiProjectDto(
        string Name,
        string Description = "",
        List<string>? Technologies = null)
    {
        this.Name = Name;
        this.Description = Description;
        this.Technologies = Technologies ?? [];
    }
}

public sealed record AiStructuredCvDto
{
    [JsonPropertyName("full_name")]
    public string? FullName { get; init; }

    [JsonPropertyName("email")]
    public string? Email { get; init; }

    [JsonPropertyName("phone")]
    public string? Phone { get; init; }

    [JsonPropertyName("career_summary")]
    public string? CareerSummary { get; init; }

    [JsonPropertyName("skills")]
    public List<string> Skills { get; init; } = [];

    [JsonPropertyName("work_experience")]
    public List<AiWorkExperienceDto> WorkExperience { get; init; } = [];

    [JsonPropertyName("education")]
    public List<AiEducationDto> Education { get; init; } = [];

    [JsonPropertyName("certificates")]
    public List<string> Certificates { get; init; } = [];

    [JsonPropertyName("projects")]
    public List<AiProjectDto> Projects { get; init; } = [];

    [JsonPropertyName("technologies")]
    public List<string> Technologies { get; init; } = [];

    public AiStructuredCvDto() { }

    [JsonConstructor]
    public AiStructuredCvDto(
        string? FullName = null,
        string? Email = null,
        string? Phone = null,
        string? CareerSummary = null,
        List<string>? Skills = null,
        List<AiWorkExperienceDto>? WorkExperience = null,
        List<AiEducationDto>? Education = null,
        List<string>? Certificates = null,
        List<AiProjectDto>? Projects = null,
        List<string>? Technologies = null)
    {
        this.FullName = FullName;
        this.Email = Email;
        this.Phone = Phone;
        this.CareerSummary = CareerSummary;
        this.Skills = Skills ?? [];
        this.WorkExperience = WorkExperience ?? [];
        this.Education = Education ?? [];
        this.Certificates = Certificates ?? [];
        this.Projects = Projects ?? [];
        this.Technologies = Technologies ?? [];
    }
}

public sealed record AiStructuredJobDto
{
    [JsonPropertyName("title")]
    public string Title { get; init; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; init; } = string.Empty;

    [JsonPropertyName("required_skills")]
    public List<string> RequiredSkills { get; init; } = [];

    [JsonPropertyName("preferred_skills")]
    public List<string> PreferredSkills { get; init; } = [];

    [JsonPropertyName("minimum_experience_years")]
    public double? MinimumExperienceYears { get; init; }

    [JsonPropertyName("education_requirement")]
    public string? EducationRequirement { get; init; }

    [JsonPropertyName("education_requirement_state")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? EducationRequirementState { get; init; }

    [JsonPropertyName("location")]
    public string? Location { get; init; }

    [JsonPropertyName("salary")]
    public string? Salary { get; init; }

    [JsonPropertyName("employment_type")]
    public string? EmploymentType { get; init; }

    public AiStructuredJobDto() { }

    [JsonConstructor]
    public AiStructuredJobDto(
        string Title,
        string Description = "",
        List<string>? RequiredSkills = null,
        List<string>? PreferredSkills = null,
        double? MinimumExperienceYears = null,
        string? EducationRequirement = null,
        string? Location = null,
        string? Salary = null,
        string? EmploymentType = null,
        string? EducationRequirementState = null)
    {
        this.Title = Title;
        this.Description = Description;
        this.RequiredSkills = RequiredSkills ?? [];
        this.PreferredSkills = PreferredSkills ?? [];
        this.MinimumExperienceYears = MinimumExperienceYears;
        this.EducationRequirement = EducationRequirement;
        this.EducationRequirementState = EducationRequirementState;
        this.Location = Location;
        this.Salary = Salary;
        this.EmploymentType = EmploymentType;
    }
}

public sealed record AiCvPageReferenceDto(
    [property: JsonPropertyName("page_number")] int PageNumber,
    [property: JsonPropertyName("text")] string Text);

public sealed record AiRequirementEvidenceDto(
    [property: JsonPropertyName("requirement")] string Requirement,
    [property: JsonPropertyName("priority")] string Priority,
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("snippet")] string? Snippet = null,
    [property: JsonPropertyName("location")] string? Location = null,
    [property: JsonPropertyName("page")] int? Page = null,
    [property: JsonPropertyName("source_section")] string? SourceSection = null,
    [property: JsonPropertyName("cv_source")] string CvSource = "unknown",
    [property: JsonPropertyName("verified_from_pdf")] bool VerifiedFromPdf = false,
    [property: JsonPropertyName("in_skill_score")] bool InSkillScore = false,
    [property: JsonPropertyName("note")] string? Note = null);

public sealed record AiMatchRequest(
    [property: JsonPropertyName("cv")] AiStructuredCvDto Cv,
    [property: JsonPropertyName("job")] AiStructuredJobDto Job,
    [property: JsonPropertyName("generate_explanation")] bool GenerateExplanation = true,
    [property: JsonPropertyName("cv_source"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? CvSource = null,
    [property: JsonPropertyName("cv_pages"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] List<AiCvPageReferenceDto>? CvPages = null);

public sealed record AiMatchingConfigDto(
    [property: JsonPropertyName("algorithm_version")] string AlgorithmVersion,
    [property: JsonPropertyName("algorithm_variant")] string? AlgorithmVariant = null,
    [property: JsonPropertyName("semantic_mode")] string SemanticMode = "advisory",
    [property: JsonPropertyName("scoring_config_version")] string ScoringConfigVersion = "default");

public sealed record AiCandidateItemDto(
    [property: JsonPropertyName("candidate_id")] string CandidateId,
    [property: JsonPropertyName("cv")] AiStructuredCvDto Cv,
    [property: JsonPropertyName("cv_source"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? CvSource = null,
    [property: JsonPropertyName("cv_pages"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] List<AiCvPageReferenceDto>? CvPages = null);

public sealed record AiCandidateRankRequest(
    [property: JsonPropertyName("job")] AiStructuredJobDto Job,
    [property: JsonPropertyName("candidates")] List<AiCandidateItemDto> Candidates);

public sealed record AiJobRecommendItemDto(
    [property: JsonPropertyName("job_id")] string JobId,
    [property: JsonPropertyName("job")] AiStructuredJobDto Job);

public sealed record AiJobRecommendRequest(
    [property: JsonPropertyName("cv")] AiStructuredCvDto Cv,
    [property: JsonPropertyName("jobs")] List<AiJobRecommendItemDto> Jobs,
    [property: JsonPropertyName("cv_source"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? CvSource = null,
    [property: JsonPropertyName("cv_pages"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] List<AiCvPageReferenceDto>? CvPages = null);

// =============================================================================
// AI Matching Engine Response Contracts (v1)
// Aligned with Python FastAPI MatchResult / ResponseMeta / ErrorResponse
// =============================================================================

public sealed record AiResponseMetaDto(
    [property: JsonPropertyName("algorithm_version")] string AlgorithmVersion = "1.0.0",
    [property: JsonPropertyName("algorithm_variant")] string? AlgorithmVariant = null,
    [property: JsonPropertyName("contract_version")] string? ContractVersion = "match-result-v1",
    [property: JsonPropertyName("schema_version")] string? SchemaVersion = "1.0.0",
    [property: JsonPropertyName("prompt_version")] string? PromptVersion = "v1",
    [property: JsonPropertyName("provider")] string? Provider = null,
    [property: JsonPropertyName("model")] string? Model = null,
    [property: JsonPropertyName("embedding_provider")] string? EmbeddingProvider = null,
    [property: JsonPropertyName("embedding_model")] string? EmbeddingModel = null,
    [property: JsonPropertyName("llm_invoked")] bool? LlmInvoked = null,
    [property: JsonPropertyName("explanation_mode")] string? ExplanationMode = null,
    [property: JsonPropertyName("processing_time_ms")] double ProcessingTimeMs = 0.0,
    [property: JsonPropertyName("correlation_id")] string CorrelationId = "-",
    [property: JsonPropertyName("semantic_similarity"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? SemanticSimilarity = null,
    [property: JsonPropertyName("semantic_score"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? SemanticScore = null,
    [property: JsonPropertyName("semantic_mode"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SemanticMode = null,
    [property: JsonPropertyName("semantic_available"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? SemanticAvailable = null);

public sealed record AiMatchStrengthDto(
    [property: JsonPropertyName("item")] string Item,
    [property: JsonPropertyName("statement")] string Statement,
    [property: JsonPropertyName("evidence_source")] string EvidenceSource,
    [property: JsonPropertyName("evidence_text")] string? EvidenceText = null);

public sealed record AiMatchGapDto(
    [property: JsonPropertyName("requirement")] string Requirement,
    [property: JsonPropertyName("statement")] string Statement);

public sealed record AiMatchExplanationDto(
    [property: JsonPropertyName("summary")] string Summary,
    [property: JsonPropertyName("strengths")] List<AiMatchStrengthDto>? Strengths = null,
    [property: JsonPropertyName("gaps")] List<AiMatchGapDto>? Gaps = null,
    [property: JsonPropertyName("recommendations")] List<string>? Recommendations = null);

public sealed record AiMatchResultDto
{
    [JsonPropertyName("match_score")]
    public int MatchScore { get; init; }

    [JsonPropertyName("matched_skills")]
    public List<string> MatchedSkills { get; init; } = [];

    [JsonPropertyName("missing_skills")]
    public List<string> MissingSkills { get; init; } = [];

    [JsonPropertyName("experience_comparison")]
    public string ExperienceComparison { get; init; } = string.Empty;

    [JsonPropertyName("education_comparison")]
    public string EducationComparison { get; init; } = string.Empty;

    [JsonPropertyName("project_domain_relevance")]
    public string ProjectDomainRelevance { get; init; } = string.Empty;

    [JsonPropertyName("match_explanation")]
    public string? MatchExplanation { get; init; }

    [JsonPropertyName("explanation_details")]
    public AiMatchExplanationDto? ExplanationDetails { get; init; }

    [JsonPropertyName("status")]
    public string? Status { get; init; }

    [JsonPropertyName("warning")]
    public string? Warning { get; init; }

    [JsonPropertyName("requirement_evidence")]
    public List<AiRequirementEvidenceDto> RequirementEvidence { get; init; } = [];

    [JsonPropertyName("meta")]
    public AiResponseMetaDto Meta { get; init; } = new();

    public AiMatchResultDto() { }

    [JsonConstructor]
    public AiMatchResultDto(
        int MatchScore,
        List<string>? MatchedSkills = null,
        List<string>? MissingSkills = null,
        string ExperienceComparison = "",
        string EducationComparison = "",
        string ProjectDomainRelevance = "",
        string? MatchExplanation = null,
        AiMatchExplanationDto? ExplanationDetails = null,
        string? Status = null,
        string? Warning = null,
        AiResponseMetaDto? Meta = null,
        List<AiRequirementEvidenceDto>? RequirementEvidence = null)
    {
        this.MatchScore = MatchScore;
        this.MatchedSkills = MatchedSkills ?? [];
        this.MissingSkills = MissingSkills ?? [];
        this.ExperienceComparison = ExperienceComparison;
        this.EducationComparison = EducationComparison;
        this.ProjectDomainRelevance = ProjectDomainRelevance;
        this.MatchExplanation = MatchExplanation;
        this.ExplanationDetails = ExplanationDetails;
        this.Status = Status;
        this.Warning = Warning;
        this.Meta = Meta ?? new AiResponseMetaDto();
        this.RequirementEvidence = RequirementEvidence ?? [];
    }
}

public sealed record AiRankedCandidateItemDto(
    [property: JsonPropertyName("rank")] int Rank,
    [property: JsonPropertyName("candidate_id")] string CandidateId,
    [property: JsonPropertyName("match_result")] AiMatchResultDto MatchResult);

public sealed record AiCandidateRankResponse
{
    [JsonPropertyName("job_title")]
    public string JobTitle { get; init; } = string.Empty;

    [JsonPropertyName("total_evaluated")]
    public int TotalEvaluated { get; init; }

    [JsonPropertyName("ranked_candidates")]
    public List<AiRankedCandidateItemDto> RankedCandidates { get; init; } = [];

    [JsonPropertyName("meta")]
    public AiResponseMetaDto Meta { get; init; } = new();

    public AiCandidateRankResponse() { }

    [JsonConstructor]
    public AiCandidateRankResponse(
        string JobTitle,
        int TotalEvaluated,
        List<AiRankedCandidateItemDto>? RankedCandidates = null,
        AiResponseMetaDto? Meta = null)
    {
        this.JobTitle = JobTitle;
        this.TotalEvaluated = TotalEvaluated;
        this.RankedCandidates = RankedCandidates ?? [];
        this.Meta = Meta ?? new AiResponseMetaDto();
    }
}

public sealed record AiRecommendedJobItemDto(
    [property: JsonPropertyName("rank")] int Rank,
    [property: JsonPropertyName("job_id")] string JobId,
    [property: JsonPropertyName("match_result")] AiMatchResultDto MatchResult);

public sealed record AiJobRecommendResponse
{
    [JsonPropertyName("total_evaluated")]
    public int TotalEvaluated { get; init; }

    [JsonPropertyName("recommended_jobs")]
    public List<AiRecommendedJobItemDto> RecommendedJobs { get; init; } = [];

    [JsonPropertyName("meta")]
    public AiResponseMetaDto Meta { get; init; } = new();

    public AiJobRecommendResponse() { }

    [JsonConstructor]
    public AiJobRecommendResponse(
        int TotalEvaluated,
        List<AiRecommendedJobItemDto>? RecommendedJobs = null,
        AiResponseMetaDto? Meta = null)
    {
        this.TotalEvaluated = TotalEvaluated;
        this.RecommendedJobs = RecommendedJobs ?? [];
        this.Meta = Meta ?? new AiResponseMetaDto();
    }
}

public sealed record AiErrorResponseDto(
    [property: JsonPropertyName("error_code")] string ErrorCode,
    [property: JsonPropertyName("message")] string Message,
    [property: JsonPropertyName("details")] Dictionary<string, object>? Details = null,
    [property: JsonPropertyName("correlation_id")] string CorrelationId = "-");
