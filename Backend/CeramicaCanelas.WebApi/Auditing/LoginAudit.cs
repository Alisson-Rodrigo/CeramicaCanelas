namespace CeramicaCanelas.WebApi.Auditing;

public sealed class LoginAudit(IAuditEventWriter writer, LoginIpGeolocation geolocation)
{
    public async Task WriteAsync(HttpContext context, DateTime occurredAt, int statusCode, string? userId = null)
    {
        var ip = context.Connection.RemoteIpAddress;
        if (ip?.IsIPv4MappedToIPv6 == true) ip = ip.MapToIPv4();
        var location = geolocation.Resolve(ip);
        var succeeded = statusCode is >= 200 and < 300 && userId is not null;
        var securityAlert = statusCode is StatusCodes.Status401Unauthorized or StatusCodes.Status403Forbidden;

        var data = new AuditEventData(securityAlert ? "SecurityAlert" : "BusinessAudit", "LoginUser",
            succeeded ? "Success" : "Failure", securityAlert ? "High" : "Information", "Autenticação",
            "Auth", null, userId, null, occurredAt, ip?.ToString(), "POST", "api/auth",
            statusCode, context.TraceIdentifier, location is null ? null : $"IpLocation={location}");

        context.Items[typeof(LoginAudit)] = true;
        await writer.WriteAsync(data, context.RequestAborted);
    }
}
