using API.Common;
using API.Data;
using API.DTO;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using System.Data;
using System.Data.Common;
using System.Text;

namespace API.Controllers
{
    /// <summary>
    /// Quản lý tài khoản và phân quyền trong phạm vi bệnh viện (Admin CSYT).
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = PermissionCatalog.AppRoles.Admin)]
    public class TaiKhoanController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TaiKhoanController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Lấy danh mục phục vụ màn hình Quản lý tài khoản (loại tài khoản, nhóm quyền, bộ quyền mẫu, khoa/phòng).
        /// </summary>
        [HttpGet("metadata")]
        public async Task<ActionResult<TaiKhoanMetadataResponse>> GetMetadata()
        {
            if (!TryGetCurrentAdminContext(out _, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);
                var dsKhoa = await GetDsKhoaAsync(conn, currentCsytId);

                return Ok(new TaiKhoanMetadataResponse
                {
                    CsytId = currentCsytId,
                    TenBenhVien = tenBenhVien,
                    MaxRoleLength = PermissionCatalog.MaxRoleColumnLength,
                    UserLevels = PermissionCatalog.UserLevels,
                    Statuses = PermissionCatalog.Statuses,
                    PermissionGroups = PermissionCatalog.PermissionGroups,
                    RolePresets = PermissionCatalog.RolePresets,
                    DsKhoa = dsKhoa
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi tải danh mục quản lý tài khoản.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Tra cứu danh sách tài khoản thuộc bệnh viện hiện tại (có lọc và phân trang).
        /// </summary>
        [HttpPost("ds_taikhoan")]
        public async Task<ActionResult<object>> GetDsTaiKhoan([FromBody] DsTaiKhoanRequest? req)
        {
            if (!TryGetCurrentAdminContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            req ??= new DsTaiKhoanRequest();
            var pageNumber = Math.Max(1, req.PageNumber);
            var pageSize = Math.Clamp(req.PageSize, 1, 100);
            var offset = (pageNumber - 1) * pageSize;

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);

                var whereClause = new StringBuilder(" WHERE u.CSYTID = @csytid ");
                var baseParams = new List<(string Name, object Value)>
                {
                    ("@csytid", currentCsytId)
                };

                if (!string.IsNullOrWhiteSpace(req.SearchTerm))
                {
                    whereClause.Append(@"
                        AND (
                            u.USER_NAME LIKE @search
                            OR u.FULL_NAME LIKE @search
                            OR o.OFFICER_CODE LIKE @search
                            OR o.OFFICER_NAME LIKE @search
                            OR u.NOTE LIKE @search
                        ) ");
                    baseParams.Add(("@search", $"%{req.SearchTerm.Trim()}%"));
                }

                if (req.UserLevel.HasValue && req.UserLevel.Value > 0)
                {
                    whereClause.Append(" AND u.USER_LEVEL = @userLevel ");
                    baseParams.Add(("@userLevel", req.UserLevel.Value));
                }

                if (req.Status.HasValue && req.Status.Value is 0 or 1)
                {
                    whereClause.Append(" AND IFNULL(u.STATUS, 0) = @status ");
                    baseParams.Add(("@status", req.Status.Value));
                }

                if (req.KhoaId.HasValue && req.KhoaId.Value > 0)
                {
                    whereClause.Append(" AND o.KHOAID = @khoaId ");
                    baseParams.Add(("@khoaId", req.KhoaId.Value));
                }

                if (!string.IsNullOrWhiteSpace(req.Role))
                {
                    whereClause.Append(" AND FIND_IN_SET(@roleCode, REPLACE(IFNULL(u.ROLE, ''), ' ', '')) > 0 ");
                    baseParams.Add(("@roleCode", req.Role.Trim()));
                }

                var fromClause = @"
                    FROM adm_user u
                    LEFT JOIN org_officer o ON u.OFFICER_ID = o.OFFICER_ID
                    LEFT JOIN org_organization org ON o.KHOAID = org.ORG_ID ";

                int totalRecords;
                using (var countCmd = conn.CreateCommand())
                {
                    countCmd.CommandText = $"SELECT COUNT(1) {fromClause} {whereClause}";
                    AddParameters(countCmd, baseParams);
                    totalRecords = Convert.ToInt32(await countCmd.ExecuteScalarAsync());
                }

                var items = new List<TaiKhoanItemDto>();
                using (var dataCmd = conn.CreateCommand())
                {
                    dataCmd.CommandText = $@"
                        SELECT
                            u.USER_ID,
                            u.USER_NAME,
                            u.FULL_NAME,
                            u.OFFICER_ID,
                            o.OFFICER_CODE,
                            o.OFFICER_NAME,
                            o.KHOAID,
                            org.ORG_NAME,
                            org.MA_KHOA,
                            u.USER_LEVEL,
                            u.CSYTID,
                            IFNULL(u.STATUS, 0) AS STATUS,
                            u.NOTE,
                            u.ROLE,
                            u.CREATED_DATETIME
                        {fromClause}
                        {whereClause}
                        ORDER BY u.USER_ID ASC
                        LIMIT @pageSize OFFSET @offset";

                    AddParameters(dataCmd, baseParams);
                    dataCmd.Parameters.Add(new MySqlParameter("@pageSize", pageSize));
                    dataCmd.Parameters.Add(new MySqlParameter("@offset", offset));

                    using var reader = await dataCmd.ExecuteReaderAsync();
                    while (await reader.ReadAsync())
                    {
                        items.Add(MapTaiKhoanItem(reader, tenBenhVien, currentUserId));
                    }
                }

                return Ok(new
                {
                    totalRecords,
                    pageIndex = pageNumber,
                    pageSize,
                    items
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi tra cứu danh sách tài khoản.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Lấy chi tiết 1 tài khoản trong phạm vi bệnh viện hiện tại.
        /// </summary>
        [HttpGet("{userId:int}")]
        public async Task<ActionResult<object>> GetChiTietTaiKhoan(int userId)
        {
            if (!TryGetCurrentAdminContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);
                var item = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                if (item == null)
                    return NotFound(new { message = "Không tìm thấy tài khoản trong phạm vi bệnh viện hiện tại." });

                return Ok(new { data = item });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi lấy chi tiết tài khoản.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Tra cứu danh sách cán bộ (org_officer) thuộc cùng bệnh viện để gán cho tài khoản.
        /// </summary>
        [HttpGet("ds_officer_chon")]
        public async Task<ActionResult<object>> GetDsOfficerChon([FromQuery] string? term, [FromQuery] int? khoaId)
        {
            if (!TryGetCurrentAdminContext(out _, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var sql = new StringBuilder(@"
                    SELECT
                        o.OFFICER_ID,
                        o.OFFICER_CODE,
                        o.OFFICER_NAME,
                        o.KHOAID,
                        org.ORG_NAME,
                        o.MA_BAC_SI,
                        o.OFFICER_TYPE
                    FROM org_officer o
                    LEFT JOIN org_organization org ON o.KHOAID = org.ORG_ID
                    WHERE o.CSYTID = @csytid
                      AND IFNULL(o.STATUS, 0) = 1 ");

                var parameters = new List<(string Name, object Value)>
                {
                    ("@csytid", currentCsytId)
                };

                if (khoaId.HasValue && khoaId.Value > 0)
                {
                    sql.Append(" AND o.KHOAID = @khoaId ");
                    parameters.Add(("@khoaId", khoaId.Value));
                }

                if (!string.IsNullOrWhiteSpace(term))
                {
                    sql.Append(" AND (o.OFFICER_CODE LIKE @term OR o.OFFICER_NAME LIKE @term OR o.MA_BAC_SI LIKE @term) ");
                    parameters.Add(("@term", $"%{term.Trim()}%"));
                }

                sql.Append(" ORDER BY o.OFFICER_NAME ASC, o.OFFICER_ID ASC LIMIT 500");

                var items = new List<OfficerChonDto>();
                using var cmd = conn.CreateCommand();
                cmd.CommandText = sql.ToString();
                AddParameters(cmd, parameters);

                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    items.Add(new OfficerChonDto
                    {
                        OfficerId = reader.GetInt32(0),
                        OfficerCode = reader.IsDBNull(1) ? string.Empty : reader.GetString(1),
                        OfficerName = reader.IsDBNull(2) ? string.Empty : reader.GetString(2),
                        KhoaId = reader.IsDBNull(3) ? null : reader.GetInt32(3),
                        TenKhoa = reader.IsDBNull(4) ? null : reader.GetString(4),
                        MaBacSi = reader.IsDBNull(5) ? null : reader.GetString(5),
                        OfficerType = reader.IsDBNull(6) ? null : reader.GetInt32(6)
                    });
                }

                return Ok(new { items });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi tải danh sách cán bộ.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Chỉnh sửa thông tin cơ bản của tài khoản trong phạm vi bệnh viện hiện tại.
        /// </summary>
        [HttpPut("{userId:int}")]
        public async Task<ActionResult<object>> CapNhatThongTin(int userId, [FromBody] CapNhatThongTinTaiKhoanRequest? req)
        {
            if (!TryGetCurrentAdminContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            if (req == null)
                return BadRequest(new { message = "Dữ liệu cập nhật không hợp lệ." });

            var fullName = req.FullName?.Trim() ?? string.Empty;
            if (string.IsNullOrEmpty(fullName))
                return BadRequest(new { message = "Họ và tên không được để trống." });

            if (fullName.Length > 255)
                return BadRequest(new { message = "Họ và tên không được vượt quá 255 ký tự." });

            var note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
            if (note != null && note.Length > 255)
                return BadRequest(new { message = "Ghi chú không được vượt quá 255 ký tự." });

            if (!PermissionCatalog.IsValidUserLevel(req.UserLevel))
                return BadRequest(new { message = "Loại tài khoản không hợp lệ." });

            if (req.Status is not (0 or 1))
                return BadRequest(new { message = "Trạng thái tài khoản không hợp lệ." });

            if (req.OfficerId <= 0)
                return BadRequest(new { message = "Vui lòng chọn cán bộ liên kết hợp lệ." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);
                var existing = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                if (existing == null)
                    return NotFound(new { message = "Không tìm thấy tài khoản trong phạm vi bệnh viện hiện tại." });

                if (userId == currentUserId && req.Status == 0)
                    return BadRequest(new { message = "Không thể tự khóa tài khoản đang đăng nhập." });

                var isExistingActiveAdmin = existing.Status == 1 && existing.Roles.Contains(PermissionCatalog.AppRoles.Admin);
                if (isExistingActiveAdmin && req.Status == 0)
                {
                    var otherActiveAdmins = await CountOtherActiveAdminsAsync(conn, currentCsytId, userId);
                    if (otherActiveAdmins == 0)
                    {
                        return BadRequest(new { message = "Không thể khóa tài khoản quản trị (ADMIN) hoạt động cuối cùng của bệnh viện." });
                    }
                }

                var officerValid = await IsOfficerInCsytAsync(conn, req.OfficerId, currentCsytId);
                if (!officerValid)
                {
                    return BadRequest(new { message = "Cán bộ liên kết không tồn tại hoặc không thuộc bệnh viện hiện tại." });
                }

                using (var updateCmd = conn.CreateCommand())
                {
                    updateCmd.CommandText = @"
                        UPDATE adm_user
                        SET FULL_NAME = @fullName,
                            USER_LEVEL = @userLevel,
                            OFFICER_ID = @officerId,
                            STATUS = @status,
                            NOTE = @note
                        WHERE USER_ID = @userId
                          AND CSYTID = @csytid";

                    updateCmd.Parameters.Add(new MySqlParameter("@fullName", fullName));
                    updateCmd.Parameters.Add(new MySqlParameter("@userLevel", req.UserLevel));
                    updateCmd.Parameters.Add(new MySqlParameter("@officerId", req.OfficerId));
                    updateCmd.Parameters.Add(new MySqlParameter("@status", req.Status));
                    updateCmd.Parameters.Add(new MySqlParameter("@note", (object?)note ?? DBNull.Value));
                    updateCmd.Parameters.Add(new MySqlParameter("@userId", userId));
                    updateCmd.Parameters.Add(new MySqlParameter("@csytid", currentCsytId));

                    await updateCmd.ExecuteNonQueryAsync();
                }

                var sessionChanged = existing.UserLevel != req.UserLevel
                    || existing.OfficerId != req.OfficerId
                    || existing.Status != req.Status;

                var updated = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                return Ok(new
                {
                    message = "Cập nhật thông tin tài khoản thành công.",
                    requireRelogin = userId == currentUserId && sessionChanged,
                    data = updated
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi cập nhật thông tin tài khoản.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Cập nhật phân quyền (ROLE) cho tài khoản trong phạm vi bệnh viện hiện tại.
        /// </summary>
        [HttpPut("{userId:int}/phan-quyen")]
        public async Task<ActionResult<object>> CapNhatPhanQuyen(int userId, [FromBody] CapNhatPhanQuyenRequest? req)
        {
            if (!TryGetCurrentAdminContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            if (req == null)
                return BadRequest(new { message = "Dữ liệu phân quyền không hợp lệ." });

            var validation = PermissionCatalog.ValidateAndNormalizeRoles(req.Roles);
            if (!validation.IsValid)
                return BadRequest(new { message = validation.ErrorMessage });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);
                var existing = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                if (existing == null)
                    return NotFound(new { message = "Không tìm thấy tài khoản trong phạm vi bệnh viện hiện tại." });

                var newHasAdmin = validation.NormalizedRoles.Contains(PermissionCatalog.AppRoles.Admin);
                if (userId == currentUserId && !newHasAdmin)
                    return BadRequest(new { message = "Không thể tự thu hồi quyền ADMIN của tài khoản đang đăng nhập." });

                var isExistingActiveAdmin = existing.Status == 1 && existing.Roles.Contains(PermissionCatalog.AppRoles.Admin);
                if (isExistingActiveAdmin && !newHasAdmin)
                {
                    var otherActiveAdmins = await CountOtherActiveAdminsAsync(conn, currentCsytId, userId);
                    if (otherActiveAdmins == 0)
                    {
                        return BadRequest(new { message = "Không thể thu hồi quyền ADMIN của tài khoản quản trị hoạt động cuối cùng trong bệnh viện." });
                    }
                }

                using (var updateCmd = conn.CreateCommand())
                {
                    updateCmd.CommandText = @"
                        UPDATE adm_user
                        SET ROLE = @role
                        WHERE USER_ID = @userId
                          AND CSYTID = @csytid";

                    updateCmd.Parameters.Add(new MySqlParameter("@role", validation.JoinedRoles));
                    updateCmd.Parameters.Add(new MySqlParameter("@userId", userId));
                    updateCmd.Parameters.Add(new MySqlParameter("@csytid", currentCsytId));

                    await updateCmd.ExecuteNonQueryAsync();
                }

                var oldRoleSet = new HashSet<string>(existing.Roles, StringComparer.Ordinal);
                var newRoleSet = new HashSet<string>(validation.NormalizedRoles, StringComparer.Ordinal);
                var rolesChanged = !oldRoleSet.SetEquals(newRoleSet);

                var updated = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                return Ok(new
                {
                    message = "Cập nhật phân quyền tài khoản thành công.",
                    requireRelogin = userId == currentUserId && rolesChanged,
                    data = updated
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi cập nhật phân quyền tài khoản.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Khóa hoặc mở khóa nhanh tài khoản trong phạm vi bệnh viện hiện tại.
        /// </summary>
        [HttpPatch("{userId:int}/trang-thai")]
        public async Task<ActionResult<object>> CapNhatTrangThai(int userId, [FromBody] CapNhatTrangThaiTaiKhoanRequest? req)
        {
            if (!TryGetCurrentAdminContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản quản trị." });

            if (req == null || req.Status is not (0 or 1))
                return BadRequest(new { message = "Trạng thái tài khoản không hợp lệ (chỉ nhận 0 hoặc 1)." });

            if (userId == currentUserId && req.Status == 0)
                return BadRequest(new { message = "Không thể tự khóa tài khoản đang đăng nhập." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var tenBenhVien = await GetTenBenhVienAsync(conn, currentCsytId);
                var existing = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                if (existing == null)
                    return NotFound(new { message = "Không tìm thấy tài khoản trong phạm vi bệnh viện hiện tại." });

                var isExistingActiveAdmin = existing.Status == 1 && existing.Roles.Contains(PermissionCatalog.AppRoles.Admin);
                if (isExistingActiveAdmin && req.Status == 0)
                {
                    var otherActiveAdmins = await CountOtherActiveAdminsAsync(conn, currentCsytId, userId);
                    if (otherActiveAdmins == 0)
                    {
                        return BadRequest(new { message = "Không thể khóa tài khoản quản trị (ADMIN) hoạt động cuối cùng của bệnh viện." });
                    }
                }

                using (var updateCmd = conn.CreateCommand())
                {
                    updateCmd.CommandText = @"
                        UPDATE adm_user
                        SET STATUS = @status
                        WHERE USER_ID = @userId
                          AND CSYTID = @csytid";

                    updateCmd.Parameters.Add(new MySqlParameter("@status", req.Status));
                    updateCmd.Parameters.Add(new MySqlParameter("@userId", userId));
                    updateCmd.Parameters.Add(new MySqlParameter("@csytid", currentCsytId));

                    await updateCmd.ExecuteNonQueryAsync();
                }

                var updated = await GetTaiKhoanByIdAsync(conn, userId, currentCsytId, tenBenhVien, currentUserId);
                return Ok(new
                {
                    message = req.Status == 1 ? "Mở khóa tài khoản thành công." : "Khóa tài khoản thành công.",
                    data = updated
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi cập nhật trạng thái tài khoản.", detail = ex.Message });
            }
        }

        private bool TryGetCurrentAdminContext(out int currentUserId, out int currentCsytId)
        {
            currentUserId = 0;
            currentCsytId = 0;

            var userIdClaim = User.FindFirst("USER_ID")?.Value;
            var csytIdClaim = User.FindFirst("CSYTID")?.Value;

            return int.TryParse(userIdClaim, out currentUserId)
                && int.TryParse(csytIdClaim, out currentCsytId)
                && currentUserId > 0
                && currentCsytId > 0;
        }

        private async Task<DbConnection> GetOpenConnectionAsync()
        {
            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();
            return conn;
        }

        private static async Task<string> GetTenBenhVienAsync(DbConnection conn, int csytId)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT TENBENHVIEN
                FROM dmc_benhvien
                WHERE CSYTID = @csytid
                ORDER BY (DB_DATA IS NOT NULL AND DB_DATA <> '') DESC, BENHVIENID ASC
                LIMIT 1";
            cmd.Parameters.Add(new MySqlParameter("@csytid", csytId));

            var result = await cmd.ExecuteScalarAsync();
            return result?.ToString() ?? string.Empty;
        }

        private static async Task<List<KhoaOptionDto>> GetDsKhoaAsync(DbConnection conn, int csytId)
        {
            var list = new List<KhoaOptionDto>();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT ORG_ID, ORG_NAME, MA_KHOA
                FROM org_organization
                WHERE CSYTID = @csytid
                  AND IFNULL(STATUS, 0) = 1
                ORDER BY ORG_NAME ASC";
            cmd.Parameters.Add(new MySqlParameter("@csytid", csytId));

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                list.Add(new KhoaOptionDto
                {
                    OrgId = reader.GetInt32(0),
                    OrgName = reader.IsDBNull(1) ? string.Empty : reader.GetString(1),
                    MaKhoa = reader.IsDBNull(2) ? null : reader.GetString(2)
                });
            }

            return list;
        }

        private static async Task<TaiKhoanItemDto?> GetTaiKhoanByIdAsync(
            DbConnection conn,
            int userId,
            int csytId,
            string tenBenhVien,
            int currentUserId)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT
                    u.USER_ID,
                    u.USER_NAME,
                    u.FULL_NAME,
                    u.OFFICER_ID,
                    o.OFFICER_CODE,
                    o.OFFICER_NAME,
                    o.KHOAID,
                    org.ORG_NAME,
                    org.MA_KHOA,
                    u.USER_LEVEL,
                    u.CSYTID,
                    IFNULL(u.STATUS, 0) AS STATUS,
                    u.NOTE,
                    u.ROLE,
                    u.CREATED_DATETIME
                FROM adm_user u
                LEFT JOIN org_officer o ON u.OFFICER_ID = o.OFFICER_ID
                LEFT JOIN org_organization org ON o.KHOAID = org.ORG_ID
                WHERE u.USER_ID = @userId
                  AND u.CSYTID = @csytid
                LIMIT 1";
            cmd.Parameters.Add(new MySqlParameter("@userId", userId));
            cmd.Parameters.Add(new MySqlParameter("@csytid", csytId));

            using var reader = await cmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync())
                return null;

            return MapTaiKhoanItem(reader, tenBenhVien, currentUserId);
        }

        private static async Task<int> CountOtherActiveAdminsAsync(DbConnection conn, int csytId, int excludeUserId)
        {
            var count = 0;
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT ROLE
                FROM adm_user
                WHERE CSYTID = @csytid
                  AND IFNULL(STATUS, 0) = 1
                  AND USER_ID <> @excludeUserId";
            cmd.Parameters.Add(new MySqlParameter("@csytid", csytId));
            cmd.Parameters.Add(new MySqlParameter("@excludeUserId", excludeUserId));

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var roleStr = reader.IsDBNull(0) ? string.Empty : reader.GetString(0);
                var roles = PermissionCatalog.ParseRoleString(roleStr);
                if (roles.Contains(PermissionCatalog.AppRoles.Admin))
                {
                    count++;
                }
            }

            return count;
        }

        private static async Task<bool> IsOfficerInCsytAsync(DbConnection conn, int officerId, int csytId)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT COUNT(1)
                FROM org_officer
                WHERE OFFICER_ID = @officerId
                  AND CSYTID = @csytid";
            cmd.Parameters.Add(new MySqlParameter("@officerId", officerId));
            cmd.Parameters.Add(new MySqlParameter("@csytid", csytId));

            var count = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            return count > 0;
        }

        private static TaiKhoanItemDto MapTaiKhoanItem(DbDataReader reader, string tenBenhVien, int currentUserId)
        {
            var userId = reader.GetInt32(0);
            var userLevel = reader.IsDBNull(9) ? (int?)null : reader.GetInt32(9);
            var roleRaw = reader.IsDBNull(13) ? string.Empty : reader.GetString(13);
            var roles = PermissionCatalog.ParseRoleString(roleRaw);

            return new TaiKhoanItemDto
            {
                UserId = userId,
                UserName = reader.IsDBNull(1) ? string.Empty : reader.GetString(1),
                FullName = reader.IsDBNull(2) ? null : reader.GetString(2),
                OfficerId = reader.IsDBNull(3) ? null : reader.GetInt32(3),
                OfficerCode = reader.IsDBNull(4) ? null : reader.GetString(4),
                OfficerName = reader.IsDBNull(5) ? null : reader.GetString(5),
                KhoaId = reader.IsDBNull(6) ? null : reader.GetInt32(6),
                TenKhoa = reader.IsDBNull(7) ? null : reader.GetString(7),
                MaKhoa = reader.IsDBNull(8) ? null : reader.GetString(8),
                UserLevel = userLevel,
                TenLoaiTaiKhoan = PermissionCatalog.GetUserLevelLabel(userLevel),
                CsytId = reader.IsDBNull(10) ? null : reader.GetInt32(10),
                TenBenhVien = tenBenhVien,
                Status = reader.IsDBNull(11) ? 0 : reader.GetInt32(11),
                Note = reader.IsDBNull(12) ? null : reader.GetString(12),
                Role = string.Join(",", roles),
                Roles = roles,
                CreatedDatetime = reader.IsDBNull(14) ? null : reader.GetDateTime(14),
                IsCurrentUser = userId == currentUserId
            };
        }

        private static void AddParameters(DbCommand cmd, IEnumerable<(string Name, object Value)> parameters)
        {
            foreach (var (name, value) in parameters)
            {
                cmd.Parameters.Add(new MySqlParameter(name, value));
            }
        }
    }
}
