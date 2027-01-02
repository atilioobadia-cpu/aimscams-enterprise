using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Deterministically validates Minimal API request DTO arguments decorated with
/// Data Annotations and returns HTTP 400 ValidationProblem on failure.
/// </summary>
public sealed class DataAnnotationsEndpointFilter : IEndpointFilter
{
    public ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        Dictionary<string, List<string>>? errors = null;

        foreach (var argument in context.Arguments)
        {
            if (argument is null) continue;
            var type = argument.GetType();
            if (type.IsPrimitive || type == typeof(string) || type == typeof(Guid) ||
                type == typeof(CancellationToken) || typeof(HttpContext).IsAssignableFrom(type))
            {
                continue;
            }

            if (type.Namespace is not null &&
                (type.Namespace.StartsWith("System.", StringComparison.Ordinal) ||
                 type.Namespace.StartsWith("Microsoft.", StringComparison.Ordinal)))
            {
                continue;
            }

            var validationResults = new List<ValidationResult>();
            var validationContext = new ValidationContext(argument);
            if (!Validator.TryValidateObject(argument, validationContext, validationResults, validateAllProperties: true))
            {
                errors ??= new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
                foreach (var vr in validationResults)
                {
                    var message = vr.ErrorMessage ?? "Invalid value.";
                    var members = vr.MemberNames.Any() ? vr.MemberNames : ["request"];
                    foreach (var member in members)
                    {
                        if (!errors.TryGetValue(member, out var list))
                        {
                            list = [];
                            errors[member] = list;
                        }
                        list.Add(message);
                    }
                }
            }
        }

        if (errors is not null)
        {
            var payload = errors.ToDictionary(kvp => kvp.Key, kvp => kvp.Value.ToArray(), StringComparer.OrdinalIgnoreCase);
            return ValueTask.FromResult<object?>(Results.ValidationProblem(payload));
        }

        return next(context);
    }
}
