namespace API.DTO
{
    public class DsTaiKhoanRequest
    {
        public string? SearchTerm { get; set; }
        public int? UserLevel { get; set; }
        public int? Status { get; set; }
        public int? KhoaId { get; set; }
        public string? Role { get; set; }
        public int PageNumber { get; set; } = 1;
        public int PageSize { get; set; } = 25;
    }

    public class TaiKhoanItemDto
    {
        public int UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string? FullName { get; set; }
        public int? OfficerId { get; set; }
        public string? OfficerCode { get; set; }
        public string? OfficerName { get; set; }
        public int? KhoaId { get; set; }
        public string? TenKhoa { get; set; }
        public string? MaKhoa { get; set; }
        public int? UserLevel { get; set; }
        public string TenLoaiTaiKhoan { get; set; } = string.Empty;
        public int? CsytId { get; set; }
        public string? TenBenhVien { get; set; }
        public int Status { get; set; }
        public string? Note { get; set; }
        public string Role { get; set; } = string.Empty;
        public List<string> Roles { get; set; } = new();
        public DateTime? CreatedDatetime { get; set; }
        public bool IsCurrentUser { get; set; }
    }

    public class CapNhatThongTinTaiKhoanRequest
    {
        public string FullName { get; set; } = string.Empty;
        public int UserLevel { get; set; }
        public int OfficerId { get; set; }
        public int Status { get; set; } = 1;
        public string? Note { get; set; }
    }

    public class CapNhatPhanQuyenRequest
    {
        public List<string> Roles { get; set; } = new();
    }

    public class CapNhatTrangThaiTaiKhoanRequest
    {
        public int Status { get; set; }
    }

    public class OfficerChonDto
    {
        public int OfficerId { get; set; }
        public string OfficerCode { get; set; } = string.Empty;
        public string OfficerName { get; set; } = string.Empty;
        public int? KhoaId { get; set; }
        public string? TenKhoa { get; set; }
        public string? MaBacSi { get; set; }
        public int? OfficerType { get; set; }
    }

    public class UserLevelOptionDto
    {
        public int Value { get; set; }
        public string Label { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
    }

    public class StatusOptionDto
    {
        public int Value { get; set; }
        public string Label { get; set; } = string.Empty;
    }

    public class PermissionItemDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public List<string> Requires { get; set; } = new();
        public string? Note { get; set; }
    }

    public class PermissionGroupDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public List<PermissionItemDto> Permissions { get; set; } = new();
    }

    public class RolePresetDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public List<string> Roles { get; set; } = new();
    }

    public class KhoaOptionDto
    {
        public int OrgId { get; set; }
        public string OrgName { get; set; } = string.Empty;
        public string? MaKhoa { get; set; }
    }

    public class TaiKhoanMetadataResponse
    {
        public int CsytId { get; set; }
        public string TenBenhVien { get; set; } = string.Empty;
        public int MaxRoleLength { get; set; }
        public IReadOnlyList<UserLevelOptionDto> UserLevels { get; set; } = Array.Empty<UserLevelOptionDto>();
        public IReadOnlyList<StatusOptionDto> Statuses { get; set; } = Array.Empty<StatusOptionDto>();
        public IReadOnlyList<PermissionGroupDto> PermissionGroups { get; set; } = Array.Empty<PermissionGroupDto>();
        public IReadOnlyList<RolePresetDto> RolePresets { get; set; } = Array.Empty<RolePresetDto>();
        public List<KhoaOptionDto> DsKhoa { get; set; } = new();
    }
}
