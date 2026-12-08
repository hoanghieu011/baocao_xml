namespace API.DTO
{
    public class ThongTinCaNhanDto
    {
        public int UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string? FullName { get; set; }
        public string? Note { get; set; }
        public int? UserLevel { get; set; }
        public string TenLoaiTaiKhoan { get; set; } = string.Empty;
        public int? CsytId { get; set; }
        public string? TenBenhVien { get; set; }
        public DateTime? CreatedDatetime { get; set; }

        public int? OfficerId { get; set; }
        public string? OfficerCode { get; set; }
        public string? OfficerName { get; set; }
        public DateTime? NgaySinh { get; set; }
        public int? GioiTinh { get; set; }
        public string? MaBacSi { get; set; }
        public int? KhoaId { get; set; }
        public string? TenKhoa { get; set; }
    }

    public class CapNhatThongTinCaNhanRequest
    {
        public string FullName { get; set; } = string.Empty;
        public DateTime? NgaySinh { get; set; }
        public int? GioiTinh { get; set; }
        public string? Note { get; set; }
    }
}
