const Community = require('../models/Community');
const CommunityEvent = require('../models/CommunityEvent');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');

const PUBLIC = 'name college avatarUrl averageRating ratingCount';
const populate = (q) => q.populate('owner', PUBLIC).populate('members.user', PUBLIC);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MAX_EVENT_NOTIFICATIONS = 100; // cap fan-out for very large communities

// POST /api/communities
const createCommunity = asyncHandler(async (req, res) => {
  const { name, institution, description, type } = req.body;
  const community = await Community.create({
    owner: req.user._id, name, institution, description, type,
    members: [{ user: req.user._id, role: 'owner' }],
  });
  res.status(201).json({ success: true, community: await populate(Community.findById(community._id)) });
});

// GET /api/communities?search=&type=&mine=1
const listCommunities = asyncHandler(async (req, res) => {
  const { search = '', type = '', mine } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (mine) filter['members.user'] = req.user._id;
  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: rx }, { institution: rx }, { description: rx }];
  }
  const communities = await populate(Community.find(filter).sort({ isVerified: -1, createdAt: -1 }));
  res.json({ success: true, count: communities.length, communities });
});

const loadCommunity = async (id) => {
  const community = await Community.findById(id);
  if (!community) throw new ApiError(404, 'Community not found');
  return community;
};

// GET /api/communities/:id — community + upcoming/past events.
const getCommunity = asyncHandler(async (req, res) => {
  const community = await populate(Community.findById(req.params.id));
  if (!community) throw new ApiError(404, 'Community not found');
  const events = await CommunityEvent.find({ community: community._id })
    .sort({ startsAt: 1 }).populate('organizer', PUBLIC).populate('attendees', PUBLIC);
  res.json({ success: true, community, events });
});

// PATCH /api/communities/:id — owner/admin only. isVerified is deliberately
// NOT editable here: verification is granted manually by an admin in the DB.
const updateCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.id);
  if (!community.isAdmin(req.user._id)) {
    throw new ApiError(403, 'Only community admins can edit this community');
  }
  for (const field of ['name', 'institution', 'description', 'type']) {
    if (req.body[field] !== undefined) community[field] = req.body[field];
  }
  await community.save();
  res.json({ success: true, community: await populate(Community.findById(community._id)) });
});

// POST /api/communities/:id/join
const joinCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.id);
  if (community.memberRole(req.user._id)) throw new ApiError(409, 'You are already a member');
  community.members.push({ user: req.user._id, role: 'member' });
  await community.save();
  res.json({ success: true, community: await populate(Community.findById(community._id)) });
});

// POST /api/communities/:id/leave — the owner cannot leave their own community.
const leaveCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.id);
  if (!community.memberRole(req.user._id)) throw new ApiError(409, 'You are not a member of this community');
  if (String(community.owner) === String(req.user._id)) {
    throw new ApiError(400, 'The owner cannot leave — transfer ownership or delete the community instead');
  }
  community.members = community.members.filter((m) => String(m.user) !== String(req.user._id));
  await community.save();
  res.json({ success: true, community: await populate(Community.findById(community._id)) });
});

// POST /api/communities/:id/events — admins organise, members are notified.
const createEvent = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.id);
  if (!community.isAdmin(req.user._id)) {
    throw new ApiError(403, 'Only community admins can create events');
  }
  const { title, description, startsAt, mode, location, capacity } = req.body;
  if (new Date(startsAt) <= new Date()) throw new ApiError(400, 'Event time must be in the future');
  const event = await CommunityEvent.create({
    community: community._id, organizer: req.user._id, title, description,
    startsAt, mode, location, capacity: capacity || 0, attendees: [req.user._id],
  });
  const recipients = community.members
    .map((m) => m.user)
    .filter((id) => String(id) !== String(req.user._id))
    .slice(0, MAX_EVENT_NOTIFICATIONS);
  await Promise.all(recipients.map((user) => notify({
    user, actor: req.user._id, type: 'community_event',
    title: `New event in ${community.name}: ${title}`,
    body: `${new Date(startsAt).toLocaleString()}${location ? ` · ${location}` : ''}`,
    link: `/communities/${community._id}`,
  })));
  const populated = await CommunityEvent.findById(event._id)
    .populate('organizer', PUBLIC).populate('attendees', PUBLIC);
  res.status(201).json({ success: true, event: populated });
});

// POST /api/communities/:id/events/:eventId/rsvp { attending: true|false }
const rsvpEvent = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.id);
  if (!community.memberRole(req.user._id)) {
    throw new ApiError(403, 'Join the community before RSVPing to its events');
  }
  const event = await CommunityEvent.findOne({ _id: req.params.eventId, community: community._id });
  if (!event) throw new ApiError(404, 'Event not found');
  const attending = req.body.attending !== false;
  const already = event.attendees.some((id) => String(id) === String(req.user._id));
  if (attending && !already) {
    if (event.capacity > 0 && event.attendees.length >= event.capacity) {
      throw new ApiError(409, 'This event is full');
    }
    event.attendees.push(req.user._id);
  } else if (!attending && already) {
    event.attendees = event.attendees.filter((id) => String(id) !== String(req.user._id));
  }
  await event.save();
  const populated = await CommunityEvent.findById(event._id)
    .populate('organizer', PUBLIC).populate('attendees', PUBLIC);
  res.json({ success: true, event: populated });
});

module.exports = {
  createCommunity, listCommunities, getCommunity, updateCommunity,
  joinCommunity, leaveCommunity, createEvent, rsvpEvent,
};
