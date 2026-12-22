export function ok(res, data, status = 200, meta = undefined) {
  return res.status(status).json({
    success: true,
    data,
    ...(meta ? { meta } : {}),
  });
}

export function created(res, data, meta = undefined) {
  return ok(res, data, 201, meta);
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
