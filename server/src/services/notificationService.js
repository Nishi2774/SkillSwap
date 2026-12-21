const Notification = require('../models/Notification');
const { emitToUser } = require('../realtime');
// Creates a persisted notification and pushes it in real time if the user is online.
const notify = async ({user, actor=null, type, title, body='', link='/dashboard'}) => {
  if (String(user) === String(actor)) return null;
  const notification = await Notification.create({user, actor, type, title, body, link});
  const populated = await Notification.findById(notification._id).populate('actor','name avatarUrl');
  emitToUser(user, 'notification:new', populated);
  return populated;
};
module.exports = { notify };
