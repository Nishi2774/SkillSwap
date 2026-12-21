const mongoose = require('mongoose');
const Report = require('../models/Report');
const User = require('../models/User');
const Challenge = require('../models/Challenge');
const LearningSession = require('../models/LearningSession');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Adds a human-readable targetName to report objects (polymorphic target).
const enrichReports = async (reports) => {
  const orgIds = reports.filter((r) => r.targetType === 'organisation').map((r) => r.targetId);
  const challengeIds = reports.filter((r) => r.targetType === 'challenge').map((r) => r.targetId);
  const sessionIds = reports.filter((r) => r.targetType === 'session').map((r) => r.targetId);
  const [orgs, challenges, sessions] = await Promise.all([
    orgIds.length ? User.find({ _id: { $in: orgIds } }).select('name organisation.name') : [],
    challengeIds.length ? Challenge.find({ _id: { $in: challengeIds } }).select('title') : [],
    sessionIds.length ? LearningSession.find({ _id: { $in: sessionIds } }).select('topic') : [],
  ]);
  const names = new Map();
  for (const o of orgs) names.set(String(o._id), o.organisation?.name || o.name);
  for (const c of challenges) names.set(String(c._id), c.title);
  for (const sess of sessions) names.set(String(sess._id), sess.topic);
  return reports.map((r) => {
    const obj = r.toJSON ? r.toJSON() : { ...r };
    obj.targetName = names.get(String(obj.targetId)) || '';
    return obj;
  });
};

// POST /api/reports (student)
const createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, details } = req.body;
  const reason = req.body.reason || req.body.category;
  if (!Report.REASONS.includes(reason)) throw new ApiError(400, 'Invalid report reason');
  if (!mongoose.isValidObjectId(targetId)) throw new ApiError(404, 'Report target not found');
  if (targetType === 'organisation') {
    const org = await User.findById(targetId);
    if (!org || org.role !== 'organisation') throw new ApiError(404, 'Organisation not found');
  } else {
    const challenge = await Challenge.findById(targetId);
    if (!challenge) throw new ApiError(404, 'Challenge not found');
  }
  const report = await Report.create({
    reporter: req.user._id, targetType, targetId, reason, details: details || '',
  });
  const [enriched] = await enrichReports([report]);
  res.status(201).json({ success: true, report: enriched });
});

// GET /api/reports/mine (student) — status tracking for own reports.
const myReports = asyncHandler(async (req, res) => {
  const found = await Report.find({ reporter: req.user._id }).sort({ createdAt: -1 });
  const reports = await enrichReports(found);
  res.json({ success: true, count: reports.length, reports });
});

module.exports = { createReport, myReports, enrichReports };
