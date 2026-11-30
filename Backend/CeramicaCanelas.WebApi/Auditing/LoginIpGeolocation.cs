using System.Net;
using MaxMind.Db;
using MaxMind.GeoIP2;

namespace CeramicaCanelas.WebApi.Auditing;

public sealed class LoginIpGeolocation : IDisposable
{
    private readonly DatabaseReader? _reader;
    private readonly ILogger<LoginIpGeolocation> _logger;

    public LoginIpGeolocation(IConfiguration configuration, ILogger<LoginIpGeolocation> logger)
    {
        _logger = logger;
        var path = configuration["LoginGeoIp:DatabasePath"];
        if (string.IsNullOrWhiteSpace(path)) return;

        try { _reader = new DatabaseReader(path, new[] { "pt-BR", "en" }); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDatabaseException or ArgumentException)
        {
            logger.LogWarning("Base GeoIP de login indisponível. ExceptionType={ExceptionType}", ex.GetType().Name);
        }
    }

    public string? Resolve(IPAddress? address)
    {
        if (address is null) return null;
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        if (IsLocal(address)) return "Rede local";
        if (_reader is null) return null;

        try
        {
            if (!_reader.TryCity(address, out var result) || result is null) return null;
            var parts = new[] { result.City.Name, result.MostSpecificSubdivision.Name, result.Country.Name }
                .Where(part => !string.IsNullOrWhiteSpace(part)).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
            return parts.Length > 0 ? string.Join(", ", parts) : null;
        }
        catch (Exception ex) when (ex is InvalidDatabaseException or InvalidOperationException or IOException)
        {
            _logger.LogWarning("Falha na consulta GeoIP de login. ExceptionType={ExceptionType}", ex.GetType().Name);
            return null;
        }
    }

    private static bool IsLocal(IPAddress address)
    {
        if (IPAddress.IsLoopback(address) || address.IsIPv6LinkLocal || address.IsIPv6UniqueLocal) return true;
        return address.GetAddressBytes() is [10, _, _, _] or [127, _, _, _] or
            [169, 254, _, _] or [172, >= 16 and <= 31, _, _] or [192, 168, _, _];
    }

    public void Dispose() => _reader?.Dispose();
}
