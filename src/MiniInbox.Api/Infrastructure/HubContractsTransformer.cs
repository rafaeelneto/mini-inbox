using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Infrastructure;

// SignalR payloads never appear in a REST response, so the OpenAPI generator doesn't know them.
// Add them to components/schemas anyway, so openapi-typescript generates their TS types too
// and the hub contract is as typed as the REST one.
public sealed class HubContractsTransformer : IOpenApiDocumentTransformer
{
    private static readonly Type[] HubPayloads =
    [
        typeof(ChatMessageDto), typeof(PresenceUserDto), typeof(PresenceChangedDto), typeof(TypingDto),
    ];

    public async Task TransformAsync(OpenApiDocument document, OpenApiDocumentTransformerContext context, CancellationToken ct)
    {
        foreach (var type in HubPayloads)
        {
            var schema = await context.GetOrCreateSchemaAsync(type, null, ct);
            document.AddComponent(type.Name, schema);
        }
    }
}
