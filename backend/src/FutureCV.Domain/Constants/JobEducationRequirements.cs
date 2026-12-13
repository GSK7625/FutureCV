using System;
using System.Collections.Generic;

namespace FutureCV.Domain.Constants;

/// <summary>
/// Canonical job education requirement states and qualification levels shared across persistence,
/// validation, AI matching mapping, and API responses.
/// </summary>
public static class JobEducationRequirements
{
    public const string StateUnspecified = "unspecified";
    public const string StateNotRequired = "not_required";
    public const string StateRequired = "required";

    public static readonly IReadOnlySet<string> ValidStates = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        StateUnspecified,
        StateNotRequired,
        StateRequired
    };

    public static readonly IReadOnlySet<string> ValidLevels = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "high_school",
        "associate",
        "undergraduate_in_progress",
        "bachelor",
        "master",
        "phd"
    };

    public static (string State, string? Requirement) Normalize(string? state, string? requirement)
    {
        var normalizedState = string.IsNullOrWhiteSpace(state) ? null : state.Trim().ToLowerInvariant();
        var normalizedReq = string.IsNullOrWhiteSpace(requirement) ? null : requirement.Trim().ToLowerInvariant();

        if (normalizedState is null)
        {
            return normalizedReq is not null
                ? (StateRequired, normalizedReq)
                : (StateUnspecified, null);
        }

        if (string.Equals(normalizedState, StateRequired, StringComparison.Ordinal))
        {
            return (StateRequired, normalizedReq);
        }

        if (string.Equals(normalizedState, StateNotRequired, StringComparison.Ordinal))
        {
            return (StateNotRequired, null);
        }

        return (StateUnspecified, null);
    }
}
