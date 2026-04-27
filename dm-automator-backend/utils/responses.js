function sendSuccess(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

function sendMessage(res, message, status = 200) {
  return res.status(status).json({ success: true, message });
}

function sendError(res, status, error) {
  return res.status(status).json({
    success: false,
    error: error || "Something went wrong",
  });
}

module.exports = {
  sendSuccess,
  sendMessage,
  sendError,
};
