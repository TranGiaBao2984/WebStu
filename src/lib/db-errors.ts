export interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export interface DbErrorOverrides {
  uniqueViolation?: string;
  foreignKeyViolation?: string;
  exclusionViolation?: string;
  notFound?: string;
  fallback?: string;
}

export function mapDbError(
  error: PostgrestLikeError | null | undefined,
  overrides?: DbErrorOverrides
): string {
  if (!error) {
    return overrides?.fallback ?? "Đã xảy ra lỗi không xác định. Vui lòng thử lại.";
  }

  console.error("[DB_ERROR]", {
    code: error.code,
    message: error.message,
    details: error.details,
  });

  switch (error.code) {
    case "23505":
      return overrides?.uniqueViolation ?? "Dữ liệu đã tồn tại hoặc bị trùng lặp.";
    case "23503":
      return (
        overrides?.foreignKeyViolation ??
        "Dữ liệu đang được liên kết ở mục khác hoặc tham chiếu không tồn tại."
      );
    case "23P01":
      return (
        overrides?.exclusionViolation ??
        "Khung giờ này bị trùng với một ca chụp khác. Vui lòng chọn khung giờ khác."
      );
    case "23514":
      return "Dữ liệu không thỏa mãn điều kiện ràng buộc của hệ thống.";
    case "22P02":
      return "Định dạng dữ liệu gửi lên không hợp lệ.";
    case "42501":
    case "PGRST301":
      return "Bạn không có quyền thực hiện thao tác này.";
    case "PGRST116":
      return overrides?.notFound ?? "Không tìm thấy dữ liệu yêu cầu.";
    default:
      return overrides?.fallback ?? "Không thể lưu thay đổi lúc này. Vui lòng thử lại sau.";
  }
}