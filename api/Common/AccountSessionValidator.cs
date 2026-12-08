using Microsoft.AspNetCore.Authentication.JwtBearer;
using MySqlConnector;

namespace API.Common
{
    /// <summary>
    /// Kiểm tra hiệu lực phiên JWT theo dữ liệu mới nhất trong adm_user
    /// để các thay đổi khóa tài khoản hoặc phân quyền có hiệu lực ngay lập tức
    /// mà không cần thay đổi cấu trúc bảng CSDL.
    /// </summary>
    public static class AccountSessionValidator
    {
        public static async Task ValidateAsync(TokenValidatedContext context, string connectionString)
        {
            var principal = context.Principal;
            if (principal == null)
            {
                context.Fail("Phiên đăng nhập không hợp lệ.");
                return;
            }

            var userIdClaim = principal.FindFirst("USER_ID")?.Value;
            if (!int.TryParse(userIdClaim, out var userId))
            {
                context.Fail("Token không chứa định danh tài khoản hợp lệ.");
                return;
            }

            await using var conn = new MySqlConnection(connectionString);
            await conn.OpenAsync(context.HttpContext.RequestAborted);

            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT STATUS, ROLE, CSYTID, OFFICER_ID, USER_LEVEL
                FROM adm_user
                WHERE USER_ID = @userId
                LIMIT 1";
            cmd.Parameters.Add(new MySqlParameter("@userId", userId));

            await using var reader = await cmd.ExecuteReaderAsync(context.HttpContext.RequestAborted);
            if (!await reader.ReadAsync(context.HttpContext.RequestAborted))
            {
                context.Fail("Tài khoản không tồn tại.");
                return;
            }

            var status = reader.IsDBNull(0) ? 0 : reader.GetInt32(0);
            if (status != 1)
            {
                context.Fail("Tài khoản đã bị khóa hoặc ngừng hoạt động.");
                return;
            }

            var dbRoleStr = reader.IsDBNull(1) ? string.Empty : reader.GetString(1);
            var dbCsytId = reader.IsDBNull(2) ? string.Empty : reader.GetInt32(2).ToString();
            var dbOfficerId = reader.IsDBNull(3) ? string.Empty : reader.GetInt32(3).ToString();
            var dbUserLevel = reader.IsDBNull(4) ? string.Empty : reader.GetInt32(4).ToString();

            var tokenCsytId = principal.FindFirst("CSYTID")?.Value ?? string.Empty;
            var tokenOfficerId = principal.FindFirst("OFFICER_ID")?.Value ?? string.Empty;
            var tokenUserLevel = principal.FindFirst("USER_LEVEL")?.Value ?? string.Empty;

            if (!string.Equals(dbCsytId, tokenCsytId, StringComparison.Ordinal) ||
                !string.Equals(dbOfficerId, tokenOfficerId, StringComparison.Ordinal) ||
                !string.Equals(dbUserLevel, tokenUserLevel, StringComparison.Ordinal))
            {
                context.Fail("Thông tin tài khoản đã thay đổi, vui lòng đăng nhập lại.");
                return;
            }

            var dbRoles = new HashSet<string>(
                PermissionCatalog.ParseRoleString(dbRoleStr),
                StringComparer.Ordinal
            );

            var tokenRoles = new HashSet<string>(
                principal.FindAll("ROLE")
                    .Select(c => c.Value?.Trim() ?? string.Empty)
                    .Where(v => !string.IsNullOrEmpty(v)),
                StringComparer.Ordinal
            );

            if (!dbRoles.SetEquals(tokenRoles))
            {
                context.Fail("Phân quyền tài khoản đã thay đổi, vui lòng đăng nhập lại.");
            }
        }
    }
}
