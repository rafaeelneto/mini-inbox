using System.Text.Json;
using System.Text.Json.Serialization;

namespace MiniInbox.Web.Infrastructure;

public static class AppJson
{
    // camelCase names, enums as strings. Created ONCE and reused.
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };
}