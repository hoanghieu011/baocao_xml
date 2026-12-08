using API.Common;
using API.Data;
using API.DTO;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using System.Data;
using System.Data.Common;

namespace API.Controllers
{
    /// <summary>
    /// Xem và tự chỉnh sửa thông tin cơ bản của tài khoản đang đăng nhập (áp dụng cho mọi loại tài khoản).
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ThongTinCaNhanController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public ThongTinCaNhanController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Lấy thông tin cơ bản của tài khoản và cán bộ liên kết theo JWT hiện tại.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<object>> GetThongTinCaNhan()
        {
            if (!TryGetCurrentUserContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản đang đăng nhập." });

            try
            {
                var conn = await GetOpenConnectionAsync();
                var data = await QueryThongTinCaNhanAsync(conn, currentUserId, currentCsytId);
                if (data == null)
                    return NotFound(new { message = "Không tìm thấy thông tin tài khoản." });

                return Ok(new { data });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi tải thông tin cá nhân.", detail = ex.Message });
            }
        }

        /// <summary>
        /// Chỉnh sửa thông tin cơ bản của chính tài khoản đang đăng nhập (Họ và tên, Ngày sinh, Giới tính, Ghi chú).
        /// Không cho phép tự thay đổi quyền (ROLE), loại tài khoản (USER_LEVEL), trạng thái, bệnh viện hoặc tên cán bộ.
        /// </summary>
        [HttpPut]
        public async Task<ActionResult<object>> CapNhatThongTinCaNhan([FromBody] CapNhatThongTinCaNhanRequest? req)
        {
            if (!TryGetCurrentUserContext(out var currentUserId, out var currentCsytId))
                return Unauthorized(new { message = "Không xác định được thông tin tài khoản đang đăng nhập." });

            if (req == null)
                return BadRequest(new { message = "Dữ liệu cập nhật không hợp lệ." });

            var fullName = req.FullName?.Trim() ?? string.Empty;
            if (string.IsNullOrEmpty(fullName))
                return BadRequest(new { message = "Họ và tên hiển thị không được để trống." });

            if (fullName.Length > 255)
                return BadRequest(new { message = "Họ và tên hiển thị không được vượt quá 255 ký tự." });

            var note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
            if (note != null && note.Length > 255)
                return BadRequest(new { message = "Ghi chú không được vượt quá 255 ký tự." });

            if (req.GioiTinh.HasValue && req.GioiTinh.Value is not (1 or 2 or 3))
                return BadRequest(new { message = "Giới tính không hợp lệ (chỉ nhận 1: Nam, 2: Nữ, 3: Khác)." });

            if (req.NgaySinh.HasValue)
            {
                var birthDate = req.NgaySinh.Value.Date;
                if (birthDate < new DateTime(1900, 1, 1) || birthDate > DateTime.Today)
                    return BadRequest(new { message = "Ngày sinh không hợp lệ." });
            }

            try
            {
                var conn = await GetOpenConnectionAsync();
                var current = await QueryThongTinCaNhanAsync(conn, currentUserId, currentCsytId);
                if (current == null)
                    return NotFound(new { message = "Không tìm thấy thông tin tài khoản." });

                using var tx = await conn.BeginTransactionAsync();
                try
                {
                    using (var updateUserCmd = conn.CreateCommand())
                    {
                        updateUserCmd.Transaction = tx;
                        updateUserCmd.CommandText = @"
                            UPDATE adm_user
                            SET FULL_NAME = @fullName,
                                NOTE = @note
                            WHERE USER_ID = @userId
                              AND CSYTID = @csytid";

                        updateUserCmd.Parameters.Add(new MySqlParameter("@fullName", fullName));
                        updateUserCmd.Parameters.Add(new MySqlParameter("@note", (object?)note ?? DBNull.Value));
                        updateUserCmd.Parameters.Add(new MySqlParameter("@userId", currentUserId));
                        updateUserCmd.Parameters.Add(new MySqlParameter("@csytid", currentCsytId));

                        await updateUserCmd.ExecuteNonQueryAsync();
                    }

                    if (current.OfficerId.HasValue && current.OfficerId.Value > 0)
                    {
                        using var updateOfficerCmd = conn.CreateCommand();
                        updateOfficerCmd.Transaction = tx;
                        updateOfficerCmd.CommandText = @"
                            UPDATE org_officer
                            SET NGAYSINH = @ngaySinh,
                                GIOITINH = @gioiTinh
                            WHERE OFFICER_ID = @officerId
                              AND CSYTID = @csytid";

                        updateOfficerCmd.Parameters.Add(
                            new MySqlParameter("@ngaySinh", req.NgaySinh.HasValue ? req.NgaySinh.Value.Date : DBNull.Value)
                        );
                        updateOfficerCmd.Parameters.Add(
                            new MySqlParameter("@gioiTinh", req.GioiTinh.HasValue ? req.GioiTinh.Value : DBNull.Value)
                        );
                        updateOfficerCmd.Parameters.Add(new MySqlParameter("@officerId", current.OfficerId.Value));
                        updateOfficerCmd.Parameters.Add(new MySqlParameter("@csytid", currentCsytId));

                        await updateOfficerCmd.ExecuteNonQueryAsync();
                    }

                    await tx.CommitAsync();
                }
                catch
                {
                    await tx.RollbackAsync();
                    throw;
                }

                var updated = await QueryThongTinCaNhanAsync(conn, currentUserId, currentCsytId);
                return Ok(new
                {
                    message = "Cập nhật thông tin cá nhân thành công.",
                    data = updated
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi cập nhật thông tin cá nhân.", detail = ex.Message });
            }
        }

        private bool TryGetCurrentUserContext(out int currentUserId, out int currentCsytId)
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

        private static async Task<ThongTinCaNhanDto?> QueryThongTinCaNhanAsync(
            DbConnection conn,
            int userId,
            int csytId)
        {
            string tenBenhVien;
            using (var bvCmd = conn.CreateCommand())
            {
                bvCmd.CommandText = @"
                    SELECT TENBENHVIEN
                    FROM dmc_benhvien
                    WHERE CSYTID = @csytid
                    ORDER BY (DB_DATA IS NOT NULL AND DB_DATA <> '') DESC, BENHVIENID ASC
                    LIMIT 1";
                bvCmd.Parameters.Add(new MySqlParameter("@csytid", csytId));
                tenBenhVien = (await bvCmd.ExecuteScalarAsync())?.ToString() ?? string.Empty;
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT
                    u.USER_ID,
                    u.USER_NAME,
                    u.FULL_NAME,
                    u.NOTE,
                    u.USER_LEVEL,
                    u.CSYTID,
                    u.CREATED_DATETIME,
                    u.OFFICER_ID,
                    o.OFFICER_CODE,
                    o.OFFICER_NAME,
                    o.NGAYSINH,
                    o.GIOITINH,
                    o.MA_BAC_SI,
                    o.KHOAID,
                    org.ORG_NAME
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

            var userLevel = reader.IsDBNull(4) ? (int?)null : reader.GetInt32(4);

            return new ThongTinCaNhanDto
            {
                UserId = reader.GetInt32(0),
                UserName = reader.IsDBNull(1) ? string.Empty : reader.GetString(1),
                FullName = reader.IsDBNull(2) ? null : reader.GetString(2),
                Note = reader.IsDBNull(3) ? null : reader.GetString(3),
                UserLevel = userLevel,
                TenLoaiTaiKhoan = PermissionCatalog.GetUserLevelLabel(userLevel),
                CsytId = reader.IsDBNull(5) ? null : reader.GetInt32(5),
                TenBenhVien = tenBenhVien,
                CreatedDatetime = reader.IsDBNull(6) ? null : reader.GetDateTime(6),
                OfficerId = reader.IsDBNull(7) ? null : reader.GetInt32(7),
                OfficerCode = reader.IsDBNull(8) ? null : reader.GetString(8),
                OfficerName = reader.IsDBNull(9) ? null : reader.GetString(9),
                NgaySinh = reader.IsDBNull(10) ? null : reader.GetDateTime(10),
                GioiTinh = reader.IsDBNull(11) ? null : reader.GetInt32(11),
                MaBacSi = reader.IsDBNull(12) ? null : reader.GetString(12),
                KhoaId = reader.IsDBNull(13) ? null : reader.GetInt32(13),
                TenKhoa = reader.IsDBNull(14) ? null : reader.GetString(14)
            };
        }
    }
}
