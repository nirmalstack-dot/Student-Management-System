export function sendResponse(res, { statusCode = 200, message = 'Success', data = null, meta = null }) {
  const payload = {
    success: statusCode >= 200 && statusCode < 400,
    message,
    data,
  };
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
