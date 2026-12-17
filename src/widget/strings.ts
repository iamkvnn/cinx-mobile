/** Widget copy: the widget renders headless, outside i18n, so the few strings live here (Vietnamese). */
export const widgetStrings = {
  eyebrow: "Học tiếp",
  streak: (days: number) => `Chuỗi ${days} ngày`,
  progress: (percent: number) => `${percent}%`,
  review: "Ôn tập",
  empty: "Mở cinx để bắt đầu học",
  a11yOpenCourse: "Mở khoá học đang học",
  a11yOpenApp: "Mở cinx",
  a11yReview: "Mở phần ôn tập",
  pickerLabel: "Học tiếp",
  pickerDescription: "Khoá học đang học, bài tiếp theo và chuỗi ngày.",
} as const;
