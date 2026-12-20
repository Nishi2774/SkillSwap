const ExchangeRequest = require('../models/ExchangeRequest');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const populate = (q) =>
  q.populate('from', 'name email college skillsOffered skillsWanted')
   .populate('to', 'name email college skillsOffered skillsWanted');

// POST /api/requests
const createRequest = asyncHandler(async (req, res) => {
  const { to, offeredSkill, wantedSkill, message } = req.body;
  if (String(to) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot send an exchange request to yourself');
  }
  const recipient = await User.findById(to);
  if (!recipient) throw new ApiError(404, 'Recipient user not found');

  const duplicate = await ExchangeRequest.findOne({ from: req.user._id, to, status: 'pending' });
  if (duplicate) throw new ApiError(409, 'You already have a pending request with this student');

  const request = await ExchangeRequest.create({
    from: req.user._id, to, offeredSkill, wantedSkill, message,
  });
  res.status(201).json({ success: true, request: await populate(ExchangeRequest.findById(request._id)) });
});

// GET /api/requests?box=sent|received   (default: both)
const listRequests = asyncHandler(async (req, res) => {
  const { box } = req.query;
  const filter =
    box === 'sent' ? { from: req.user._id }
    : box === 'received' ? { to: req.user._id }
    : { $or: [{ from: req.user._id }, { to: req.user._id }] };
  const requests = await populate(ExchangeRequest.find(filter).sort({ createdAt: -1 }));
  res.json({ success: true, count: requests.length, requests });
});

// PATCH /api/requests/:id  { status: accepted|rejected|cancelled }
// Recipient may accept/reject; sender may cancel. Only pending requests can change.
const updateRequestStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const request = await ExchangeRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Exchange request not found');
  if (request.status !== 'pending') {
    throw new ApiError(409, `Request is already ${request.status} and cannot be changed`);
  }
  const isRecipient = String(request.to) === String(req.user._id);
  const isSender = String(request.from) === String(req.user._id);

  if ((status === 'accepted' || status === 'rejected') && !isRecipient) {
    throw new ApiError(403, 'Only the recipient can accept or reject this request');
  }
  if (status === 'cancelled' && !isSender) {
    throw new ApiError(403, 'Only the sender can cancel this request');
  }
  if (!isRecipient && !isSender) throw new ApiError(403, 'You are not part of this request');

  request.status = status;
  await request.save();
  res.json({ success: true, request: await populate(ExchangeRequest.findById(request._id)) });
});

module.exports = { createRequest, listRequests, updateRequestStatus };
