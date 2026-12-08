using API.DTO;

namespace API.Common
{
    /// <summary>
    /// Danh mục tập trung các loại tài khoản (USER_LEVEL) và mã quyền chức năng (ROLE).
    /// </summary>
    public static class PermissionCatalog
    {
        public const int MaxRoleColumnLength = 255;

        public static class AppRoles
        {
            public const string Admin = "ADMIN";
            public const string DsBenhNhan = "DS_BENHNHAN";
            public const string BcBscd = "BC_BSCD";
            public const string BcBsth = "BC_BSTH";
            public const string BcDiemCtkh = "BC_DIEM_CTKH";
            public const string BcDiemCtkhExcel = "BC_DIEM_CTKH_EXCEL";
            public const string BcKhoa = "BC_KHOA";
            public const string BcToanVien = "BC_TOANVIEN";
            public const string DsDiemKeHoach = "DS_DIEMKEHOACH";
            public const string AddDiemKeHoach = "ADD_DIEMKEHOACH";
            public const string EditDiemKeHoach = "EDIT_DIEMKEHOACH";
            public const string DeleteDiemKeHoach = "DELETE_DIEMKEHOACH";
            public const string EditTangCuong = "EDIT_TANGCUONG";
            public const string DeleteTangCuong = "DELETE_TANGCUONG";
            public const string EditDichVu = "EDIT_DICHVU";
            public const string ImportData = "IMPORT_DATA";
        }

        public static readonly IReadOnlyList<UserLevelOptionDto> UserLevels = new List<UserLevelOptionDto>
        {
            new()
            {
                Value = 1,
                Label = "Quản trị bệnh viện",
                Description = "Tài khoản quản trị cấp bệnh viện (trong phạm vi CSYT)."
            },
            new()
            {
                Value = 2,
                Label = "Nhập liệu",
                Description = "Tài khoản tổng hợp, nhập liệu báo cáo phạm vi toàn bệnh viện."
            },
            new()
            {
                Value = 3,
                Label = "Khoa",
                Description = "Tài khoản thuộc khoa hoặc đơn nguyên trực thuộc bệnh viện."
            }
        };

        public static readonly IReadOnlyList<StatusOptionDto> Statuses = new List<StatusOptionDto>
        {
            new() { Value = 1, Label = "Hoạt động" },
            new() { Value = 0, Label = "Đã khóa" }
        };

        public static readonly IReadOnlyList<PermissionGroupDto> PermissionGroups = new List<PermissionGroupDto>
        {
            new()
            {
                Code = "QUAN_TRI",
                Name = "Quản trị hệ thống",
                Permissions = new List<PermissionItemDto>
                {
                    new()
                    {
                        Code = AppRoles.Admin,
                        Name = "Quản trị bệnh viện",
                        Description = "Quản lý tài khoản, danh mục hệ thống, import dữ liệu, danh sách bệnh nhân và xem đầy đủ cột chi phí/doanh thu."
                    }
                }
            },
            new()
            {
                Code = "BENH_NHAN",
                Name = "Dữ liệu bệnh nhân",
                Permissions = new List<PermissionItemDto>
                {
                    new()
                    {
                        Code = AppRoles.DsBenhNhan,
                        Name = "Danh sách bệnh nhân",
                        Description = "Tra cứu danh sách bệnh nhân XML1 và chi tiết thuốc (XML2), dịch vụ kỹ thuật (XML3) của bệnh nhân."
                    }
                }
            },
            new()
            {
                Code = "BAO_CAO",
                Name = "Quản lý điều hành & Báo cáo",
                Permissions = new List<PermissionItemDto>
                {
                    new()
                    {
                        Code = AppRoles.BcBscd,
                        Name = "Bảng chi tiết bác sĩ chỉ định",
                        Description = "Xem và xuất Excel bảng chi tiết bác sĩ chỉ định."
                    },
                    new()
                    {
                        Code = AppRoles.BcBsth,
                        Name = "Bảng chi tiết bác sĩ thực hiện",
                        Description = "Xem và xuất Excel bảng chi tiết bác sĩ thực hiện."
                    },
                    new()
                    {
                        Code = AppRoles.BcDiemCtkh,
                        Name = "Báo cáo điểm CTKH",
                        Description = "Xem và xuất Excel báo cáo tổng hợp điểm chỉ tiêu kế hoạch."
                    },
                    new()
                    {
                        Code = AppRoles.BcKhoa,
                        Name = "Báo cáo doanh thu theo khoa",
                        Description = "Xem báo cáo doanh thu theo khoa và chi tiết theo nhóm dịch vụ."
                    },
                    new()
                    {
                        Code = AppRoles.BcToanVien,
                        Name = "Báo cáo doanh thu toàn viện",
                        Description = "Xem và xuất Excel báo cáo doanh thu toàn viện."
                    },
                    new()
                    {
                        Code = AppRoles.BcDiemCtkhExcel,
                        Name = "Xuất Excel điểm CTKH",
                        Description = "Mã quyền xuất Excel điểm CTKH (tương thích dữ liệu hiện có trong hệ thống).",
                        Note = "API báo cáo cũ hiện kiểm tra theo quyền BC_DIEM_CTKH."
                    }
                }
            },
            new()
            {
                Code = "DIEM_KE_HOACH",
                Name = "Điểm kế hoạch & Tăng cường",
                Permissions = new List<PermissionItemDto>
                {
                    new()
                    {
                        Code = AppRoles.DsDiemKeHoach,
                        Name = "Xem danh mục điểm kế hoạch",
                        Description = "Truy cập màn hình và tra cứu danh sách điểm kế hoạch."
                    },
                    new()
                    {
                        Code = AppRoles.AddDiemKeHoach,
                        Name = "Thêm mới điểm kế hoạch",
                        Description = "Thêm điểm kế hoạch theo bác sĩ hoặc theo khoa.",
                        Requires = new List<string> { AppRoles.DsDiemKeHoach, AppRoles.EditTangCuong }
                    },
                    new()
                    {
                        Code = AppRoles.EditDiemKeHoach,
                        Name = "Cập nhật điểm kế hoạch",
                        Description = "Chỉnh sửa thông tin điểm kế hoạch đã tạo.",
                        Requires = new List<string> { AppRoles.DsDiemKeHoach, AppRoles.EditTangCuong }
                    },
                    new()
                    {
                        Code = AppRoles.DeleteDiemKeHoach,
                        Name = "Xóa điểm kế hoạch",
                        Description = "Xóa bản ghi điểm kế hoạch.",
                        Requires = new List<string> { AppRoles.DsDiemKeHoach, AppRoles.DeleteTangCuong }
                    },
                    new()
                    {
                        Code = AppRoles.EditTangCuong,
                        Name = "Cập nhật điểm tăng cường",
                        Description = "Thêm hoặc sửa điểm tăng cường (đi kèm quyền thêm/sửa điểm kế hoạch)."
                    },
                    new()
                    {
                        Code = AppRoles.DeleteTangCuong,
                        Name = "Xóa điểm tăng cường",
                        Description = "Xóa điểm tăng cường (đi kèm quyền xóa điểm kế hoạch)."
                    }
                }
            },
            new()
            {
                Code = "DANH_MUC_IMPORT",
                Name = "Danh mục dịch vụ & Import dữ liệu",
                Permissions = new List<PermissionItemDto>
                {
                    new()
                    {
                        Code = AppRoles.EditDichVu,
                        Name = "Cập nhật danh mục & giá dịch vụ",
                        Description = "Quyền sửa chi phí, hệ số và cập nhật giá dịch vụ từ XML3.",
                        Note = "Menu danh mục dịch vụ hiện giới hạn hiển thị cho tài khoản có quyền ADMIN."
                    },
                    new()
                    {
                        Code = AppRoles.ImportData,
                        Name = "Import dữ liệu",
                        Description = "Quyền truy cập màn hình Import dữ liệu Excel/XML/HIS.",
                        Note = "Các API import hiện yêu cầu tài khoản có quyền ADMIN."
                    }
                }
            }
        };

        public static readonly IReadOnlyList<RolePresetDto> RolePresets = new List<RolePresetDto>
        {
            new()
            {
                Code = "ADMIN_BV",
                Name = "Mẫu Quản trị bệnh viện",
                Roles = new List<string> { AppRoles.Admin, AppRoles.BcDiemCtkh }
            },
            new()
            {
                Code = "NHAP_LIEU",
                Name = "Mẫu Nhập liệu báo cáo",
                Roles = new List<string>
                {
                    AppRoles.BcDiemCtkh,
                    AppRoles.BcDiemCtkhExcel,
                    AppRoles.DsDiemKeHoach,
                    AppRoles.AddDiemKeHoach,
                    AppRoles.EditDiemKeHoach,
                    AppRoles.EditTangCuong,
                    AppRoles.BcBscd,
                    AppRoles.BcBsth
                }
            },
            new()
            {
                Code = "KHOA",
                Name = "Mẫu Tài khoản Khoa",
                Roles = new List<string>
                {
                    AppRoles.BcDiemCtkh,
                    AppRoles.BcDiemCtkhExcel,
                    AppRoles.BcBscd,
                    AppRoles.BcBsth
                }
            }
        };

        private static readonly HashSet<string> ValidRoleCodes = PermissionGroups
            .SelectMany(g => g.Permissions)
            .Select(p => p.Code)
            .ToHashSet(StringComparer.Ordinal);

        public static bool IsValidUserLevel(int? level) => level is 1 or 2 or 3;

        public static string GetUserLevelLabel(int? level)
        {
            return UserLevels.FirstOrDefault(x => x.Value == level)?.Label ?? "Chưa phân loại";
        }

        public static List<string> ParseRoleString(string? roleStr)
        {
            if (string.IsNullOrWhiteSpace(roleStr))
                return new List<string>();

            var result = new List<string>();
            var seen = new HashSet<string>(StringComparer.Ordinal);

            foreach (var raw in roleStr.Split(',', StringSplitOptions.RemoveEmptyEntries))
            {
                var trimmed = raw.Trim();
                if (!string.IsNullOrEmpty(trimmed) && seen.Add(trimmed))
                {
                    result.Add(trimmed);
                }
            }

            return result;
        }

        public static (bool IsValid, string? ErrorMessage, List<string> NormalizedRoles, string JoinedRoles)
            ValidateAndNormalizeRoles(IEnumerable<string>? requestedRoles)
        {
            var normalized = new List<string>();
            var seen = new HashSet<string>(StringComparer.Ordinal);

            if (requestedRoles != null)
            {
                foreach (var raw in requestedRoles)
                {
                    var code = raw?.Trim();
                    if (string.IsNullOrEmpty(code))
                        continue;

                    if (!ValidRoleCodes.Contains(code))
                    {
                        return (false, $"Mã quyền không hợp lệ: '{code}'.", normalized, string.Empty);
                    }

                    if (seen.Add(code))
                    {
                        normalized.Add(code);
                    }
                }
            }

            var joined = string.Join(",", normalized);
            if (joined.Length > MaxRoleColumnLength)
            {
                return (
                    false,
                    $"Tổng độ dài danh sách quyền ({joined.Length} ký tự) vượt quá giới hạn {MaxRoleColumnLength} ký tự của CSDL.",
                    normalized,
                    joined
                );
            }

            return (true, null, normalized, joined);
        }
    }
}
