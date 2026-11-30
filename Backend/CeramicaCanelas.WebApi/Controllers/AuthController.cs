using CeramicaCanelas.Application.Features.Auth.Commands.LoginCommand;
using CeramicaCanelas.Application.Features.Auth.Commands.ResetPasswordCommand;
using CeramicaCanelas.Application.Features.Auth.Commands.UpdatePasswordCommand;
using CeramicaCanelas.Domain.Exception;
using CeramicaCanelas.WebApi.Auditing;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using NSwag.Annotations;

namespace CeramicaCanelas.WebApi.Controllers;

[Route("api/auth")]
[OpenApiTags("Auth")]
public class AuthController(IMediator mediator, LoginAudit loginAudit) : Controller {
    private readonly IMediator _mediator = mediator;

    [HttpPost]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> LoginUser([FromQuery] LoginCommand request,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] LoginCommand? credentials,
        CancellationToken ct)
    {
        var occurredAt = DateTime.UtcNow;
        try
        {
            request = credentials ?? request;
            if (!ModelState.IsValid || string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrEmpty(request.Password))
                throw new BadRequestException("Usuário ou senha inválidos");

            var response = await _mediator.Send(request, ct);
            await loginAudit.WriteAsync(HttpContext, occurredAt, StatusCodes.Status200OK, response.UserId);
            return Ok(response);
        }
        catch (ApiException ex)
        {
            await loginAudit.WriteAsync(HttpContext, occurredAt, (int)ex.StatusCode);
            throw;
        }
    }

    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdatePassword(UpdatePasswordCommand request)
    {
        await _mediator.Send(request);
        return Ok();
    }

    [HttpPost("validation-reset")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ValidateRecovery([FromBody] ResetPasswordCommand resetRequest)
    {
        await _mediator.Send(resetRequest);
        return Ok();
    }

}
