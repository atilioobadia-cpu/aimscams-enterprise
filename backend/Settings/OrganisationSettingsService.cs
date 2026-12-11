using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class OrganisationSettingsService(EnterpriseDbContext db)
{
    public async Task<OrganisationSettings?> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.OrganisationSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(settings => settings.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<(OrganisationSettings? Settings, string? Error)> SetAsync(
        Guid institutionId,
        UpdateOrganisationSettingsRequest input,
        CancellationToken cancellationToken)
    {
        var settings = await db.OrganisationSettings
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
        if (settings is null)
        {
            settings = new OrganisationSettings { InstitutionId = institutionId };
            db.OrganisationSettings.Add(settings);
        }

        if (input.Name is not null) settings.Name = input.Name;
        if (input.Description is not null) settings.Description = input.Description;
        if (input.Address is not null) settings.Address = input.Address;
        if (input.RegistrationNumber is not null) settings.RegistrationNumber = input.RegistrationNumber;
        if (input.LicenceNumber is not null) settings.LicenceNumber = input.LicenceNumber;
        if (input.TaxNumber is not null) settings.TaxNumber = input.TaxNumber;
        if (input.ModuleTypeName is not null) settings.ModuleTypeName = input.ModuleTypeName;
        if (input.Mode is not null) settings.Mode = input.Mode;
        if (input.Stage is not null) settings.Stage = input.Stage.Value;
        if (input.KycStatus is not null) settings.KycStatus = input.KycStatus.Value;
        if (input.WakandiId is not null) settings.WakandiId = input.WakandiId;
        if (input.Mpin is not null) settings.Mpin = input.Mpin;
        if (input.PreferredSavingProductId is not null) settings.PreferredSavingProductId = input.PreferredSavingProductId;
        await db.SaveChangesAsync(cancellationToken);
        return (settings, null);
    }
}

public sealed record UpdateOrganisationSettingsRequest(
    string? Name,
    string? Description,
    string? Address,
    string? RegistrationNumber,
    string? LicenceNumber,
    string? TaxNumber,
    string? ModuleTypeName,
    string? Mode,
    int? Stage,
    int? KycStatus,
    string? WakandiId,
    string? Mpin,
    Guid? PreferredSavingProductId);
