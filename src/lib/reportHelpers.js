
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function formatRef(refNo) {
  return `CBD-${String(refNo ?? 0).padStart(5, "0")}`;
}

export function detectImageType(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => bytes[index] === byte)) return { mime: "image/png", ext: "png" };
  const riff = [0x52, 0x49, 0x46, 0x46];
  const webp = [0x57, 0x45, 0x42, 0x50];
  if (riff.every((b, i) => bytes[i] === b) && webp.every((b, i) => bytes[8 + i] === b)) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export function buildReportRow(values, imagePath, district = null) {
  const lat = values.latitude.trim();
  const lng = values.longitude.trim();
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    location_text: values.location.trim(),
    latitude: lat && lng ? Number(lat) : null,
    longitude: lat && lng ? Number(lng) : null,
    notes: values.notes.trim() || null,
    image_path: imagePath || null,
    ...(district ? { district } : {}),
  };
}

export function friendlyReportError(error, stage = "save") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.code === "invalid_image") return "That file is not a real JPG, PNG or WebP image. Choose another photo.";
  if (message.includes("outside bangladesh")) return "That location is outside Bangladesh. Move the pin inside the country and try again.";
  if (message.includes("daily report limit")) {
    return "You have reached the limit of 20 reports in 24 hours. Please try again tomorrow.";
  }
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (error.status === 401 || message.includes("jwt") || message.includes("not authenticated")) {
    return "Your session has ended. Please log in again and resubmit.";
  }
  if (stage === "upload") {
    if (message.includes("too large") || message.includes("exceeded") || error.statusCode === "413") {
      return "The photo is larger than 5 MB. Choose a smaller photo.";
    }
    if (message.includes("mime") || message.includes("not supported")) return "Only JPG, PNG or WebP photos are accepted.";
    return "The photo could not be uploaded. Try again, or submit without a photo.";
  }
  if (error.code === "23514") return "Some details are not valid. Check the form and try again.";
  if (error.code === "42501") return "You are not allowed to do that. Please log in again.";
  return "Your report could not be saved. Please try again.";
}

export function countByStatus(reports) {
  const counts = { total: reports.length, pending: 0, verified: 0, in_progress: 0, resolved: 0, rejected: 0 };
  reports.forEach((report) => {
    if (report.status in counts) counts[report.status] += 1;
  });
  return counts;
}
