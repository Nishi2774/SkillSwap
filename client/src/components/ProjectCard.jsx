import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import StatusBadge from './StatusBadge';

export default function ProjectCard({ project }) {
  const done = project.tasks?.filter((t) => t.status === 'done').length || 0;
  const total = project.tasks?.length || 0;
  return (
    <article className="card project-card">
      <div className="row-between align-center">
        <span className="pill">{project.category}</span>
        <StatusBadge status={project.status} />
      </div>
      <h3><Link to={`/projects/${project._id}`}>{project.title}</Link></h3>
      <p className="muted clamp-3">{project.description}</p>
      {project.skillsNeeded?.length > 0 && (
        <div className="skill-tags">
          {project.skillsNeeded.map((s) => <span className="skill-tag offer" key={s}>{s}</span>)}
        </div>
      )}
      {project.rolesNeeded?.length > 0 && (
        <p className="small"><strong>Roles needed:</strong> {project.rolesNeeded.join(', ')}</p>
      )}
      <div className="meta-row">
        <span>👥 {project.members?.length || 0}/{project.maxTeamSize} on team</span>
        {total > 0 && <span>✓ {done}/{total} tasks done</span>}
      </div>
      <div className="row-gap align-center">
        <Avatar user={project.owner} size={30} />
        <span className="small muted">Led by {project.owner?.name}</span>
      </div>
      <Link className="btn btn-ghost btn-block" to={`/projects/${project._id}`}>View project</Link>
    </article>
  );
}
