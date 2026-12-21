const PortfolioItem = require('../models/PortfolioItem');
const Endorsement = require('../models/Endorsement');
const ExchangeRequest = require('../models/ExchangeRequest');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const storage = require('../services/storage');
const { notify } = require('../services/notificationService');

const PUBLIC = 'name college avatarUrl averageRating ratingCount completedExchangesCount';

const withEndorsements = async (items) => {
  const ids = items.map((i) => i._id);
  const endorsements = await Endorsement.find({ portfolioItem: { $in: ids } })
    .sort({ createdAt: -1 }).populate('endorser', PUBLIC);
  const byItem = new Map();
  for (const e of endorsements) {
    const key = String(e.portfolioItem);
    if (!byItem.has(key)) byItem.set(key, []);
    byItem.get(key).push(e);
  }
  return items.map((item) => {
    const obj = item.toJSON ? item.toJSON() : item;
    const list = byItem.get(String(obj._id)) || [];
    return { ...obj, endorsements: list, endorsementCount: list.length };
  });
};

const parseSkills = (skills) => {
  if (Array.isArray(skills)) return skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 12);
  if (typeof skills === 'string') return skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12);
  return [];
};

// POST /api/portfolio (multipart: title, description, skills, link, project, image?)
const createItem = asyncHandler(async (req, res) => {
  const { title, description, link, project, exchangeRequest } = req.body;
  if (project) {
    const found = await Project.findById(project);
    if (!found) throw new ApiError(404, 'Linked project not found');
    if (!found.isMember(req.user._id)) {
      throw new ApiError(403, 'You can only link projects you are a member of');
    }
  }
  if (exchangeRequest) {
    const found = await ExchangeRequest.findById(exchangeRequest);
    if (!found) throw new ApiError(404, 'Linked exchange not found');
    if (![found.from, found.to].some((id) => String(id) === String(req.user._id))) {
      throw new ApiError(403, 'You can only link exchanges you took part in');
    }
  }
  const imageUrl = req.file ? await storage.saveImage(req.file, req.user._id, 'portfolio') : '';
  const item = await PortfolioItem.create({
    user: req.user._id, title, description: description || '',
    skills: parseSkills(req.body.skills), link: link || '', imageUrl,
    project: project || null, exchangeRequest: exchangeRequest || null,
  });
  const [withE] = await withEndorsements([item]);
  res.status(201).json({ success: true, item: withE });
});

// GET /api/portfolio/user/:id
const listForUser = asyncHandler(async (req, res) => {
  const items = await PortfolioItem.find({ user: req.params.id }).sort({ createdAt: -1 })
    .populate('project', 'title status');
  res.json({ success: true, count: items.length, items: await withEndorsements(items) });
});

// DELETE /api/portfolio/:id (owner only)
const deleteItem = asyncHandler(async (req, res) => {
  const item = await PortfolioItem.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Portfolio item not found');
  if (String(item.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete your own portfolio items');
  }
  await Endorsement.deleteMany({ portfolioItem: item._id });
  await item.deleteOne();
  await storage.deleteImage(item.imageUrl);
  res.json({ success: true, message: 'Portfolio item deleted' });
});

// How is the endorser connected to the owner? Completed exchange or shared project.
const findCollaboration = async (endorserId, ownerId) => {
  const exchange = await ExchangeRequest.findOne({
    status: 'completed',
    $or: [
      { from: endorserId, to: ownerId },
      { from: ownerId, to: endorserId },
    ],
  });
  if (exchange) return { sourceType: 'exchange', sourceId: exchange._id };
  const project = await Project.findOne({
    $or: [
      { owner: ownerId, 'members.user': endorserId },
      { owner: endorserId, 'members.user': ownerId },
      { 'members.user': { $all: [endorserId, ownerId] } },
    ],
  });
  if (project) return { sourceType: 'project', sourceId: project._id };
  return null;
};

// POST /api/portfolio/:id/endorse { feedback }
const endorseItem = asyncHandler(async (req, res) => {
  const item = await PortfolioItem.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Portfolio item not found');
  if (String(item.user) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot endorse your own work');
  }
  const collaboration = await findCollaboration(req.user._id, item.user);
  if (!collaboration) {
    throw new ApiError(
      403,
      'Only collaborators can endorse: complete an exchange or share a project with this student first'
    );
  }
  const existing = await Endorsement.findOne({ portfolioItem: item._id, endorser: req.user._id });
  if (existing) throw new ApiError(409, 'You have already endorsed this item');
  const endorsement = await Endorsement.create({
    portfolioItem: item._id, owner: item.user, endorser: req.user._id,
    feedback: req.body.feedback, ...collaboration,
  });
  await notify({
    user: item.user, actor: req.user._id, type: 'portfolio_endorsement',
    title: `${req.user.name} endorsed “${item.title}”`,
    body: req.body.feedback.slice(0, 140), link: `/students/${item.user}`,
  });
  const populated = await Endorsement.findById(endorsement._id).populate('endorser', PUBLIC);
  res.status(201).json({ success: true, endorsement: populated });
});

module.exports = { createItem, listForUser, deleteItem, endorseItem, withEndorsements };
