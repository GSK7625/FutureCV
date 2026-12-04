/**
 * @file useJobSuggestions.ts
 * @description Hook lấy danh sách việc làm gợi ý cá nhân hóa theo CV (AI Job Recommendation).
 */

import { useQuery } from "@tanstack/react-query";
import { jobService } from "../services/jobService";
import { candidateQueryKeys } from "../queries/candidateQueryKeys";
import { useAuthStore } from "~/stores/useAuthStore";
import type { JobSuggestionFilters } from "../types";

export function useJobSuggestions(filters: JobSuggestionFilters = {}) {
  const user = useAuthStore((s) => s.user);
  const isCandidate = !!user && user.role === "candidate";

  return useQuery({
    queryKey: candidateQueryKeys.jobs.suggestions(filters),
    queryFn: ({ signal }) => jobService().suggestions(filters, signal),
    enabled: isCandidate,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
}
