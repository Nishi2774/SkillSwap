const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');

const PUBLIC = 'name college avatarUrl averageRating ratingCount';
const populate = (q) => q
  .populate('owner', PUBLIC)
  .populate('members.user', PUBLIC)
  .populate('applications.user', PUBLIC)
  .populate('tasks.assignee', PUBLIC)
  .populate('tasks.createdBy', PUBLIC);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// POST /api/projects
const createProject = asyncHandler(async (req, res) => {
  const { title, description, category, skillsNeeded, rolesNeeded, maxTeamSize } = req.body;
  const project = await Project.create({
    owner: req.user._id, title, description, category,
    skillsNeeded: skillsNeeded || [], rolesNeeded: rolesNeeded || [],
    maxTeamSize: maxTeamSize || 5,
    members: [{ user: req.user._id, role: 'Project lead' }],
  });
  res.status(201).json({ success: true, project: await populate(Project.findById(project._id)) });
});

// GET /api/projects?search=&category=&status=&mine=1&page=&limit=
const listProjects = asyncHandler(async (req, res) => {
  const { search = '', category = '', status = '', mine } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (mine) filter.$or = [{ owner: req.user._id }, { 'members.user': req.user._id }];
  // Challenge workspaces are private team boards, not public projects.
  else filter.challenge = null;
  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$and = [{ $or: [{ title: rx }, { description: rx }, { skillsNeeded: rx }, { rolesNeeded: rx }] }];
  }
  const total = await Project.countDocuments(filter);
  const projects = await populate(
    Project.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
  );
  res.json({
    success: true, count: projects.length, total, page,
    pages: Math.max(1, Math.ceil(total / limit)), limit, projects,
  });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await populate(Project.findById(req.params.id));
  if (!project) throw new ApiError(404, 'Project not found');
  res.json({ success: true, project });
});

const loadProject = async (id) => {
  const project = await Project.findById(id);
  if (!project) throw new ApiError(404, 'Project not found');
  return project;
};
const assertOwner = (project, userId) => {
  if (String(project.owner) !== String(userId)) {
    throw new ApiError(403, 'Only the project owner can do that');
  }
};
const assertMember = (project, userId) => {
  if (!project.isMember(userId)) throw new ApiError(403, 'Only project members can do that');
};

// PATCH /api/projects/:id — owner edits details / status.
const updateProject = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  assertOwner(project, req.user._id);
  const allowed = ['title', 'description', 'category', 'skillsNeeded', 'rolesNeeded', 'maxTeamSize', 'status'];
  for (const field of allowed) {
    if (req.body[field] !== undefined) project[field] = req.body[field];
  }
  if (req.body.status === 'completed' && !project.completedAt) {
    project.completedAt = new Date();
    await Promise.all(project.members
      .filter((m) => String(m.user) !== String(req.user._id))
      .map((m) => notify({
        user: m.user, actor: req.user._id, type: 'project_completed',
        title: `“${project.title}” is complete`,
        body: 'Add it to your portfolio as proof of your skills.', link: `/projects/${project._id}`,
      })));
  }
  await project.save();
  res.json({ success: true, project: await populate(Project.findById(project._id)) });
});

// POST /api/projects/:id/apply { role, message }
const applyToProject = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  if (project.challenge) throw new ApiError(403, 'Apply through the challenge page instead');
  if (project.status !== 'open') throw new ApiError(409, 'This project is not accepting applications');
  if (project.isMember(req.user._id)) throw new ApiError(409, 'You are already on this team');
  if (project.members.length >= project.maxTeamSize) throw new ApiError(409, 'This team is already full');
  const pending = project.applications.some(
    (a) => String(a.user) === String(req.user._id) && a.status === 'pending'
  );
  if (pending) throw new ApiError(409, 'You already have a pending application for this project');
  project.applications.push({ user: req.user._id, role: req.body.role || 'Contributor', message: req.body.message || '' });
  await project.save();
  await notify({
    user: project.owner, actor: req.user._id, type: 'project_application',
    title: `${req.user.name} applied to “${project.title}”`,
    body: `Role: ${req.body.role || 'Contributor'}`, link: `/projects/${project._id}`,
  });
  res.status(201).json({ success: true, project: await populate(Project.findById(project._id)) });
});

// PATCH /api/projects/:id/applications/:applicationId { status: accepted|rejected }
const decideApplication = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  assertOwner(project, req.user._id);
  const application = project.applications.id(req.params.applicationId);
  if (!application) throw new ApiError(404, 'Application not found');
  if (application.status !== 'pending') throw new ApiError(409, `Application is already ${application.status}`);
  const { status } = req.body;
  if (status === 'accepted') {
    if (project.members.length >= project.maxTeamSize) throw new ApiError(409, 'This team is already full');
    project.members.push({ user: application.user, role: application.role });
    if (project.status === 'open' && project.members.length > 1) project.status = 'in-progress';
  }
  application.status = status;
  await project.save();
  await notify({
    user: application.user, actor: req.user._id,
    type: status === 'accepted' ? 'project_accepted' : 'project_rejected',
    title: status === 'accepted'
      ? `You joined “${project.title}” as ${application.role}`
      : `Your application to “${project.title}” was declined`,
    body: status === 'accepted' ? 'Check the project board for your first tasks.' : 'Browse other open projects.',
    link: `/projects/${project._id}`,
  });
  res.json({ success: true, project: await populate(Project.findById(project._id)) });
});

// POST /api/projects/:id/tasks { title, description, assignee }
const createTask = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  assertMember(project, req.user._id);
  const { title, description, assignee } = req.body;
  if (assignee && !project.isMember(assignee)) {
    throw new ApiError(400, 'Tasks can only be assigned to team members');
  }
  project.tasks.push({ title, description: description || '', assignee: assignee || null, createdBy: req.user._id });
  await project.save();
  if (assignee) {
    await notify({
      user: assignee, actor: req.user._id, type: 'project_task_assigned',
      title: `New task in “${project.title}”`, body: title, link: `/projects/${project._id}`,
    });
  }
  res.status(201).json({ success: true, project: await populate(Project.findById(project._id)) });
});

// PATCH /api/projects/:id/tasks/:taskId { status, assignee, title, description }
const updateTask = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  assertMember(project, req.user._id);
  const task = project.tasks.id(req.params.taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  const isOwner = String(project.owner) === String(req.user._id);
  const isAssignee = task.assignee && String(task.assignee) === String(req.user._id);
  const isCreator = String(task.createdBy) === String(req.user._id);
  if (!isOwner && !isAssignee && !isCreator) {
    throw new ApiError(403, 'Only the owner, creator or assignee can update this task');
  }
  if (req.body.assignee !== undefined) {
    if (req.body.assignee && !project.isMember(req.body.assignee)) {
      throw new ApiError(400, 'Tasks can only be assigned to team members');
    }
    task.assignee = req.body.assignee || null;
  }
  for (const field of ['title', 'description', 'status']) {
    if (req.body[field] !== undefined) task[field] = req.body[field];
  }
  await project.save();
  res.json({ success: true, project: await populate(Project.findById(project._id)) });
});

module.exports = {
  createProject, listProjects, getProject, updateProject,
  applyToProject, decideApplication, createTask, updateTask,
};
